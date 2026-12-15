import { Group, MeshStandardMaterial } from 'three'
import { expect, it } from 'vitest'
import { Plating } from '../src/plating'
import { alloy, hardware, rubber, steel } from '../src/prop'
import { dispose } from '../src/sculpt'

it('keeps rubber, steel and polished alloy distinct in a single draw', () => {
  const parent = new Group()
  const parts = new Plating(1, hardware)
  parts.box(0, 0, 0, 1, 1, 1, rubber)
  parts.box(2, 0, 0, 1, 1, 1, steel)
  parts.box(4, 0, 0, 1, 1, 1, alloy)
  const mesh = parts.armor(parent)
  expect(parent.children).toHaveLength(1)
  expect(mesh.material).toBeInstanceOf(MeshStandardMaterial)
  expect(mesh.geometry.groups).toHaveLength(0)
  const { surface, position } = mesh.geometry.attributes
  expect(surface.count).toBe(position.count)
  for (let i = 0; i < position.count; i++) {
    const roughness = surface.getX(i)
    const metalness = surface.getY(i)
    const x = position.getX(i)
    if (x < 1) {
      expect(roughness).toBeGreaterThan(0.85)
      expect(metalness).toBe(0)
    } else {
      expect(metalness).toBeGreaterThan(0.8)
      if (x < 3) expect(roughness).toBeGreaterThan(0.2)
      else expect(roughness).toBeLessThan(0.2)
    }
  }
  dispose(parent)
})

it('lets the same colour represent different surfaces on different models', () => {
  const parent = new Group()
  const parts = new Plating(1)
  parts.ball(0, 0, 0, 1, 1, 1, steel)
  const cloth = parts.pbr(parent, {}, 'fabric')
  parts.ball(0, 0, 0, 1, 1, 1, steel)
  const trim = parts.pbr(parent, hardware)
  expect(cloth.geometry.attributes['surface'].getY(0)).toBe(0)
  expect(trim.geometry.attributes['surface'].getY(0)).toBeGreaterThan(0.8)
  dispose(parent)
})
