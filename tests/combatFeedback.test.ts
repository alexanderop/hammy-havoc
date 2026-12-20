import { describe, expect, it } from 'vitest'
import * as T from 'three'
import { GroundMarks, groundMarkLife, groundMarkLimit } from '../src/groundMarks'
import { impactProfiles, muzzleProfile, type SurfaceKind } from '../src/impactProfiles'
import { SparkPool } from '../src/sparkPool'
import { hitClear, rechargeClear, shieldVeil } from '../src/shieldVeil'

describe('impact particles', () => {
  it('reuses a fixed set of sparks under sustained fire', () => {
    const pool = new SparkPool(16)
    const owned = new Set(pool.items)
    const at = new T.Vector3()
    for (let frame = 0; frame < 300; frame++) {
      for (let i = 0; i < 9; i++) pool.spawn(at, 0.1 + (i % 3) * 0.05, 0.02, i % 2 === 0)
      pool.advance(1 / 60, 16, 0.93)
      expect(pool.count).toBeLessThanOrEqual(16)
    }
    expect(owned.has(pool.spawn(at, 1, 1, false) ?? pool.items[0])).toBe(true)
    expect(new Set(pool.items)).toEqual(owned)
  })

  it('drops expired and sunken sparks without skipping the one moved into their slot', () => {
    const pool = new SparkPool(3)
    const at = new T.Vector3(0, 1, 0)
    pool.spawn(at, 0.01, 0.02, false)
    pool.spawn(at, 1, 0.02, false)
    pool.spawn(at, 0.01, 0.02, false)
    pool.advance(0.02, 0, 1)
    expect(pool.count).toBe(1)
    expect(pool.items[0].life).toBe(1)
    pool.items[0].v.set(0, -200, 0)
    pool.advance(0.02, 0, 1)
    expect(pool.count).toBe(0)
  })
})

describe('ground impact marks', () => {
  const marks = () => {
    const scene = new T.Scene()
    return { scene, marks: new GroundMarks(scene, [], () => new T.Texture()) }
  }

  it('keeps one bounded draw for any amount of fire and expires old marks', () => {
    const { scene, marks: m } = marks()
    for (let i = 0; i < groundMarkLimit * 4; i++)
      m.stamp({ x: i * 0.1, y: 0, z: 0 }, impactProfiles.sand.mark, 0.2)
    expect(scene.children).toHaveLength(1)
    const mesh = scene.children[0]
    expect(mesh).toBeInstanceOf(T.InstancedMesh)
    if (!(mesh instanceof T.InstancedMesh)) return
    expect(mesh.count).toBe(groundMarkLimit)
    expect(m.active).toBe(groundMarkLimit)
    for (let t = 0; t < groundMarkLife + 0.5; t += 1 / 30) m.advance(1 / 30)
    expect(m.active).toBe(0)
    const matrix = new T.Matrix4()
    mesh.getMatrixAt(0, matrix)
    for (const axis of [0, 1, 2])
      expect(new T.Vector3().setFromMatrixColumn(matrix, axis).length()).toBe(0)
    m.dispose()
    expect(scene.children).toHaveLength(0)
  })

  it('is ready for the shader warm-up before the first hit', () => {
    const { scene, marks: m } = marks()
    // The arena compiles everything in the scene once. A batch or colour
    // attribute added at the first hit would link a new program mid-combat.
    const [mesh] = scene.children
    if (!(mesh instanceof T.InstancedMesh)) throw new TypeError('missing marks')
    expect(mesh.instanceColor).not.toBeNull()
    expect(mesh.count).toBe(0)
    m.stamp({ x: 0, y: 0, z: 0 }, impactProfiles.sand.mark, 0.2)
    expect(scene.children).toEqual([mesh])
    m.dispose()
  })

  it('lays marks flat on the floor', () => {
    const { scene, marks: m } = marks()
    m.stamp({ x: 2, y: 0.05, z: -1 }, impactProfiles.stone.mark, 0.2)
    const mesh = scene.children[0]
    if (!(mesh instanceof T.InstancedMesh)) throw new TypeError('missing marks')
    const matrix = new T.Matrix4()
    mesh.getMatrixAt(0, matrix)
    const normal = new T.Vector3(0, 0, 1).transformDirection(matrix)
    expect(normal.y).toBeCloseTo(1)
    expect(new T.Vector3().setFromMatrixPosition(matrix).y).toBeLessThan(0.05)
  })
})

describe('surface feedback', () => {
  const kinds: readonly SurfaceKind[] = ['metal', 'wood', 'glass', 'stone', 'sand']

  it('covers every surface the impact classifier returns', () => {
    expect(new Set(Object.keys(impactProfiles))).toEqual(new Set(kinds))
  })

  it('gives every surface its own colour, chips, scuff and sound', () => {
    for (const key of ['tint', 'chip', 'mark', 'pitch'] as const)
      expect(new Set(kinds.map((k) => impactProfiles[k][key])).size).toBe(kinds.length)
  })

  it('throws sparks off metal and dust off sand', () => {
    const { metal, sand, wood } = impactProfiles
    expect(metal.sparks).toBe(Math.max(...kinds.map((k) => impactProfiles[k].sparks)))
    expect(sand.dustSize).toBe(Math.max(...kinds.map((k) => impactProfiles[k].dustSize)))
    expect(metal.dust).toBe(0)
    expect(wood.stretch).toBeGreaterThan(sand.stretch)
  })

  it('marks heavy weapons with smoke and keeps light ones clean', () => {
    expect(muzzleProfile('sniper').smoke).toBeGreaterThan(0)
    expect(muzzleProfile('rocket').smoke).toBeGreaterThan(muzzleProfile('sniper').smoke)
    expect(muzzleProfile('pulse')).toEqual({ flare: 1, life: 1, smoke: 0, ring: false })
  })
})

describe('shield visor', () => {
  it('keeps a wider clear zone around the reticle during recharge than for a hit', () => {
    expect(rechargeClear).toBeGreaterThan(hitClear)
    expect(shieldVeil(1, false, 0).clear).toBe(hitClear)
    for (const percent of [0, 30, 70, 100])
      expect(shieldVeil(0, true, percent).clear).toBe(rechargeClear)
  })

  it('fades recharge as the shield fills and sweeps edge to edge', () => {
    const start = shieldVeil(0, true, 0)
    const end = shieldVeil(0, true, 100)
    expect(start.opacity).toBeLessThan(0.48)
    expect(end.opacity).toBeLessThan(start.opacity)
    expect(start.front).toBe(60)
    expect(end.front).toBe(-60)
    expect(shieldVeil(0, true, 140).front).toBe(-60)
  })

  it('leaves hit flashes at their existing strength', () => {
    expect(shieldVeil(0, false, 50).opacity).toBe(0)
    expect(shieldVeil(1, false, 50).opacity).toBeCloseTo(0.46)
    expect(shieldVeil(1, false, 50).front).toBeUndefined()
  })
})
