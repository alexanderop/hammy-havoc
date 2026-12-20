import * as T from 'three'
import { describe, expect, it } from 'vitest'
import { gateScenery } from '../src/basin'
import { ridgeGates } from '../src/basinLayout'
import { wetline } from '../src/cove'
import { coverModel } from '../src/coverModel'
import { materials } from '../src/maps/cover'
import { catwalks } from '../src/maps/tidebreak/catwalk'
import { isMesh } from '../src/mesh'
import { padModel } from '../src/models'
import { chamferBox, Kit } from '../src/propKit'
import { dispose } from '../src/sculpt'

function meshes(root: T.Object3D) {
  const list: T.Mesh[] = []
  root.traverse((node) => {
    if (isMesh(node)) list.push(node)
  })
  return list
}
function bounds(mesh: T.Mesh) {
  mesh.geometry.computeBoundingBox()
  return mesh.geometry.boundingBox!
}

describe('prop kit', () => {
  it('merges housing, glowing trim and contact shading into one draw', () => {
    const parent = new T.Group(),
      kit = new Kit()
    kit.bevel(0, 0.5, 0, 1, 1, 1, '#808080')
    kit.glow(kit.box(0, 1.01, 0, 0.5, 0.02, 0.5, '#40ffd0'))
    const mesh = kit.kit(parent, {}, { reach: 0.5, depth: 0.5 })
    expect(parent.children).toEqual([mesh])
    const { position, color, glow } = mesh.geometry.attributes
    let foot = 1,
      top = 0,
      lit = 0
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i)
      if (y < 0.01) foot = Math.min(foot, color.getX(i))
      if (y > 0.9 && y < 1) top = Math.max(top, color.getX(i))
      if (glow.getY(i) > 0) lit++
    }
    expect(foot).toBeLessThan(top * 0.6)
    expect(lit).toBeGreaterThan(0)
    expect(lit).toBeLessThan(position.count / 2)
    dispose(parent)
  })

  it('cuts bevels as a closed, outward-facing chamfer in 44 triangles', () => {
    const geometry = chamferBox(0.3, 0.1, 0.2, 0.03)
    const { position, normal } = geometry.attributes
    expect(position.count).toBe(44 * 3)
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox!
    for (const [axis, size] of [0.3, 0.1, 0.2].entries()) {
      expect(max.getComponent(axis)).toBeCloseTo(size / 2)
      expect(min.getComponent(axis)).toBeCloseTo(-size / 2)
    }
    const a = new T.Vector3(),
      b = new T.Vector3(),
      c = new T.Vector3()
    // Every edge is walked once in each direction, so the surface has no gaps.
    const edges = new Map<string, number>()
    const key = (i: number) =>
      [position.getX(i), position.getY(i), position.getZ(i)].map((v) => v.toFixed(5)).join(',')
    for (let i = 0; i < position.count; i += 3) {
      a.fromBufferAttribute(position, i)
      b.fromBufferAttribute(position, i + 1).sub(a)
      c.fromBufferAttribute(position, i + 2).sub(a)
      const face = b.cross(c)
      if (face.lengthSq() > 0) expect(face.dot(a)).toBeGreaterThan(0)
      for (let j = 0; j < 3; j++) {
        const edge = key(i + j) + '>' + key(i + ((j + 1) % 3))
        edges.set(edge, (edges.get(edge) ?? 0) + 1)
      }
      for (let j = 0; j < 3; j++)
        expect(new T.Vector3().fromBufferAttribute(normal, i + j).length()).toBeCloseTo(1)
    }
    for (const [edge, count] of edges) {
      const [from, to] = edge.split('>')
      expect(count).toBe(1)
      expect(edges.get(to + '>' + from)).toBe(1)
    }
    geometry.dispose()
  })
})

describe('gameplay props keep their silhouettes and batches', () => {
  it('keeps the weapon pad within its plinth and under the pickup', () => {
    const { base, model, halo } = padModel({ kind: 'refill', p: { x: 3, y: 0, z: -2 }, wait: 0 })
    const parts = meshes(base).filter((m) => !model.getObjectById(m.id))
    // One kit draw plus the two painted rings the view animates.
    expect(parts).toHaveLength(3)
    expect(parts).toContain(halo)
    const box = bounds(parts.find((m) => m !== halo && m.geometry.attributes['glow'])!)
    expect(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z)).toBeLessThan(0.86)
    expect(box.max.y).toBeLessThan(0.18)
    dispose(base)
  })

  it.each(materials)('keeps %s cover inside its block and tints it while damaged', (material) => {
    const scene = new T.Scene()
    const block = { x: 0, z: 0, w: 2.4, d: 1.2, h: 1.8 }
    const show = coverModel(scene, {
      block,
      material,
      ...(material === 'masonry' && { rubble: { ...block, h: 0.85 } }),
    })
    const [intact, cracks, fallen] = meshes(scene)
    expect(meshes(scene)).toHaveLength(3)
    const box = bounds(intact)
    // Painted warning tags stand 5 cm proud of the collision box, as before.
    expect(box.max.x).toBeLessThan(block.w / 2 + 0.05)
    expect(box.max.z).toBeLessThan(block.d / 2 + 0.05)
    expect(box.max.y).toBeLessThan(block.h + 0.03)
    show(40)
    expect(intact.visible && cracks.visible && !fallen.visible).toBe(true)
    if (!isMesh(intact, T.MeshStandardMaterial)) throw new Error('Cover lost its PBR finish')
    expect(intact.material.color.getHex()).not.toBe(0xffffff)
    show(0)
    expect(!intact.visible && fallen.visible).toBe(true)
    dispose(scene)
  })

  it('draws each ridge gate pad as one finished plinth', () => {
    const scene = new T.Scene()
    const rotors = gateScenery(scene, ridgeGates(60).slice(0, 1))
    expect(rotors).toHaveLength(1)
    const [source, exit] = scene.children
    // Plinth, two rings, plus the rotor and beam on the source pad.
    expect(meshes(exit)).toHaveLength(3)
    expect(meshes(source)).toHaveLength(5)
    dispose(scene)
  })

  it('keeps Tidebreak towers and launch boards in two batches', () => {
    const scene = new T.Scene()
    catwalks(scene, [
      { kind: 'board', x: 11, z: 7.8, w: 3, d: 2.6, h: 0.5 },
      { kind: 'tower', x: 12.42, z: 1.55, w: 0.86, d: 1.35, h: 5.4 },
      { kind: 'bridge', x: 11, z: -2.8, w: 3.8, d: 12, bottom: 4.15, h: 4.6 },
    ])
    expect(scene.children).toHaveLength(2)
    dispose(scene)
  })
})

describe('Tidebreak shingle', () => {
  it('keeps small pebbles bright on dry sand and tall rocks wet at the waterline', () => {
    expect(wetline(0, 0.05)).toBeGreaterThan(0.88)
    expect(wetline(0, 6)).toBeCloseTo(0.49 + 0.51 * T.MathUtils.smoothstep(0, -0.22, 0.42))
    expect(wetline(1, 0.05)).toBe(1)
    expect(wetline(1, 6)).toBe(1)
  })
})
