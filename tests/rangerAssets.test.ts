import { isMesh } from '../src/mesh'
import { readFile } from 'node:fs/promises'
import { Box3, MeshStandardMaterial, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { rangerGeometry } from '../src/rangerAssets'

it('loads the Blender export with independent wrist pivots, suit paint and baked shading', async () => {
  const file = await readFile(new URL('../src/assets/ranger.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, '')
  for (const name of ['Pulse', 'Support', 'Grip']) {
    const part = scene.getObjectByName(name)!
    expect(part.position.toArray()).toEqual([0, 0, 0])
    const bounds = new Box3().setFromObject(part)
    expect(bounds.containsPoint(new Vector3())).toBe(true)
    const finishes = new Map<string, MeshStandardMaterial>()
    part.traverse((node) => {
      if (!isMesh(node)) return
      if (!(node.material instanceof MeshStandardMaterial))
        throw new TypeError('Expected a standard material')
      const { color, normal, position } = node.geometry.attributes
      expect(normal.count).toBe(position.count)
      expect(color.count).toBe(position.count)
      finishes.set(node.material.name, node.material)
    })
    const mesh = rangerGeometry(part, '#ff0000')
    expect(mesh.index).not.toBeNull()
    expect(mesh.groups).toHaveLength(0)
    const { surface, glow, color } = mesh.attributes
    expect(surface.count).toBe(color.count)
    expect(glow.array.some((value) => value > 1)).toBe(true)
    expect(finishes.get('Titanium')?.metalness).toBeGreaterThan(0.8)
    if (name !== 'Pulse') {
      expect(finishes.has('Suit paint')).toBe(true)
      const blue = rangerGeometry(part, '#0000ff').attributes['color']
      const changed = Array.from({ length: color.count }, (_, i) => i).find(
        (i) => color.getX(i) > blue.getX(i),
      )
      expect(changed).toBeDefined()
      expect(color.getX(changed!)).toEqual(blue.getZ(changed!))
      expect(finishes.get('Neoprene')?.roughness).toBeGreaterThan(0.8)
    }
  }
})
