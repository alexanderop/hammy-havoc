import * as T from 'three'
import { describe, expect, it } from 'vitest'
import {
  AmbientClock,
  cloudField,
  curbPosts,
  gust,
  pennantMounts,
  tuftSpots,
  Wind,
} from '../src/ambient'
import { mapLook, mapLooks } from '../src/mapLook'
import { breeze, livingWorld } from '../src/ambientView'
import { isMesh } from '../src/mesh'
import { compileArena } from '../src/maps/compiler'
import { arenas, layouts } from '../src/maps/registry'

const biome = (map: Parameters<typeof mapLook>[0]) => mapLook(map).climate
const biomes = [...mapLooks].flatMap(([name, { climate }]) =>
  climate ? [[name, climate] as const] : [],
)

describe('wind', () => {
  it('lulls and gusts smoothly within 0..1', () => {
    let low = 1,
      high = 0,
      jump = 0
    for (let t = 0; t < 180; t += 0.05) {
      const g = gust(t)
      low = Math.min(low, g)
      high = Math.max(high, g)
      jump = Math.max(jump, Math.abs(g - gust(t + 0.05)))
    }
    expect(low).toBeGreaterThanOrEqual(0)
    expect(high).toBeLessThanOrEqual(1)
    // Perceptible: real lulls and real gusts within three minutes.
    expect(low).toBeLessThan(0.15)
    expect(high).toBeGreaterThan(0.85)
    expect(jump).toBeLessThan(0.05)
  })

  it('drifts continuously while the gust changes speed', () => {
    const desert = biome({ look: 'ember' })!
    const wind = new Wind(desert)
    let previous = { x: wind.travelX, z: wind.travelZ }
    for (let frame = 0; frame <= 60 * 30; frame++) {
      wind.advance(frame / 60, true)
      const step = Math.hypot(wind.travelX - previous.x, wind.travelZ - previous.z)
      expect(step).toBeLessThan((desert.speed * 1.36) / 60 + 1e-9)
      previous = { x: wind.travelX, z: wind.travelZ }
    }
    expect(Math.hypot(wind.travelX, wind.travelZ)).toBeGreaterThan(30)
  })
})

describe('ambient clock', () => {
  it('does not jump after a pause or a hidden tab', () => {
    const clock = new AmbientClock()
    clock.advance(10, true)
    clock.advance(10.5, true)
    expect(clock.time).toBeCloseTo(0.1)
    // The match stops drawing while paused, then resumes 40 s later.
    clock.advance(50.5, true)
    expect(clock.time).toBeCloseTo(0.2)
    clock.advance(50.516, true)
    expect(clock.time).toBeCloseTo(0.216)
  })

  it('freezes under reduced motion', () => {
    const clock = new AmbientClock()
    for (let t = 0; t < 5; t += 1 / 60) clock.advance(t, false)
    expect(clock.time).toBe(0)
  })
})

it('tiles cloud shade without a seam', () => {
  const size = 64
  const field = cloudField(size, 9127)
  expect(Math.min(...field)).toBe(0)
  expect(Math.max(...field)).toBe(255)
  let seam = 0,
    inner = 0
  for (let y = 0; y < size; y++) {
    seam = Math.max(seam, Math.abs(field[y * size] - field[y * size + size - 1]))
    seam = Math.max(seam, Math.abs(field[y] - field[(size - 1) * size + y]))
    for (let x = 1; x < size; x++)
      inner = Math.max(inner, Math.abs(field[y * size + x] - field[y * size + x - 1]))
  }
  expect(seam).toBeLessThanOrEqual(inner)
})

describe('biomes', () => {
  const living = arenas.filter((a) => biome(a))
  it('cover every arena outside the maps with their own environments', () => {
    const own = arenas.filter((a) => !biome(a)).map((a) => a.look)
    expect(new Set(own)).toEqual(new Set(['sunspire', 'tidebreak', 'splash']))
    expect(own).toHaveLength(3)
    expect(living.length).toBeGreaterThanOrEqual(9)
  })

  it.each(biomes)('%s stays inside the mobile and visibility budget', (_, b) => {
    const motes = b.motes.reduce((sum, layer) => sum + layer.count, 0)
    expect(motes).toBeLessThanOrEqual(180)
    for (const layer of b.motes) expect(layer.size).toBeLessThanOrEqual(0.8)
    // Shade must never take more than about a quarter of the light off a pilot's floor.
    if (b.shade) {
      const tint = new T.Color(b.shade.tint)
      for (const channel of [tint.r, tint.g, tint.b])
        expect(1 - b.shade.strength * (1 - channel)).toBeGreaterThan(0.74)
    }
  })

  it.each(living.map((a) => [a.name, a] as const))(
    '%s keeps grass out of walls and inside the court',
    (_, definition) => {
      const radius = definition.radius(4),
        depth = definition.depth(radius)
      const blocks = definition.terrain(radius)
      for (const spot of tuftSpots(blocks, radius, depth, 300, 7)) {
        expect(Math.abs(spot.x)).toBeLessThan(radius)
        expect(Math.abs(spot.z)).toBeLessThan(depth)
        for (const b of blocks)
          if ((b.bottom ?? 0) <= 0.05 && b.h > 0.2)
            expect(
              Math.abs(spot.x - b.x) < b.w / 2 + 0.1 && Math.abs(spot.z - b.z) < b.d / 2 + 0.1,
            ).toBe(false)
      }
    },
  )
})

describe('living world', () => {
  function build(name: string) {
    const definition = arenas.find((a) => a.name === name)!
    const climate = biome(definition)!
    const scene = new T.Scene()
    const radius = definition.radius(4),
      depth = definition.depth(radius)
    const wind = breeze()
    const living = livingWorld(scene, climate, wind, definition.terrain(radius), radius, depth)
    return { scene, living, wind, climate }
  }

  it('hides drifting motes under reduced motion but keeps the scenery', () => {
    const { living, wind } = build('Canopy')
    living.update(0, false)
    living.update(1, false)
    expect(wind.clock.value).toBe(0)
    const motes = living.group.children.filter((o) => o.name === 'ambient-motes')
    expect(motes.length).toBeGreaterThan(0)
    expect(motes.every((o) => !o.visible)).toBe(true)
    expect(living.group.getObjectByName('ambient-grass')?.visible).toBe(true)
    living.update(1.016, true)
    expect(motes.every((o) => o.visible)).toBe(true)
    expect(wind.clock.value).toBeCloseTo(0.016)
  })

  it('thins particles on lean profiles and restores them', () => {
    const { living, climate } = build('Canopy')
    const counts = () =>
      living.group.children.flatMap((o) =>
        o instanceof T.InstancedMesh && o.name === 'ambient-motes' ? [o.count] : [],
      )
    const full = climate.motes.map((l) => l.count)
    expect(counts()).toEqual(full)
    living.setQuality({ decoration: false, ultra: false })
    expect(counts()).toEqual(full.map((n) => Math.round(n * 0.4)))
    living.setQuality({ decoration: true, ultra: true })
    expect(counts()).toEqual(full.map((n) => Math.round(n * 1.25)))
  })

  it('streams pennants downwind', () => {
    const { living, wind } = build('Skyfall Isles')
    living.update(0, true)
    for (let t = 0; t < 20; t += 1 / 30) living.update(t, true)
    const flags = living.group.children.find(
      (o): o is T.InstancedMesh =>
        o instanceof T.InstancedMesh &&
        o.material instanceof T.MeshLambertMaterial &&
        o.geometry instanceof T.PlaneGeometry,
    )!
    const matrix = new T.Matrix4()
    flags.getMatrixAt(0, matrix)
    const along = new T.Vector3(1, 0, 0).transformDirection(matrix)
    const heading = wind.heading.value
    expect(along.x * heading.x + along.z * heading.y).toBeGreaterThan(0.9)
  })

  // Overdrive hid them behind its stands and Skyfall's floated past the island edge.
  it.each(arenas.flatMap((a, map) => (biome(a)?.pennants ? [[a.name, map] as const] : [])))(
    '%s plants every pennant on perimeter scenery',
    (_, map) => {
      const { blocks, radius, depth } = compileArena([...layouts()].find((l) => l.map === map)!)
      const rims = blocks.filter((b) => b.kind === 'rim')
      const { segments, step, top } = curbPosts(radius)
      for (const { x, z, base } of pennantMounts(blocks, radius, depth)) {
        expect(Math.max(Math.abs(x) - radius, Math.abs(z) - depth)).toBeGreaterThanOrEqual(0)
        if (rims.length > 0) {
          const wall = rims.find(
            (b) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2,
          )
          expect(wall?.h).toBe(base)
        } else {
          // On the curb at the island edge, centred on a post.
          expect(base).toBe(top)
          const along = Math.abs(x) === radius ? z : x
          expect(Math.max(Math.abs(x), Math.abs(z))).toBe(radius)
          const post = along / step
          expect(Math.abs(post - Math.round(post))).toBeLessThan(1e-9)
          expect(Math.abs(Math.round(post))).toBeLessThanOrEqual(segments)
        }
      }
    },
  )

  it('releases every GPU resource on leave', () => {
    const { scene, living } = build('Ember Canyon')
    const released = new Set<unknown>()
    const owned = new Set<unknown>()
    living.group.traverse((o) => {
      if (isMesh(o)) owned.add(o.geometry).add(o.material)
    })
    for (const resource of owned)
      if (resource instanceof T.EventDispatcher)
        resource.addEventListener('dispose', () => released.add(resource))
    living.dispose()
    expect(scene.getObjectByName('ambient')).toBeUndefined()
    expect(released.size).toBe(owned.size)
  })
})
