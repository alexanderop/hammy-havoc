import { readFile } from 'node:fs/promises'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { packs } from '../src/detail'
import { rangerGeometry } from '../src/rangerAssets'

for (const [key, pack] of Object.entries(packs)) {
  it(`loads both levels of every ${key} part on the same animation pivot`, async () => {
    const file = await readFile(new URL(`../src/assets/${key}.glb`, import.meta.url))
    const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, '')
    for (const name of pack.parts) {
      const meshes = [name, name + 'Far'].map((id) => {
        const part = scene.getObjectByName(id)
        expect(part, id).toBeDefined()
        const geo = rangerGeometry(part!)
        const { position, normal, color, surface, glow } = geo.attributes
        for (const attribute of [position, normal, color, surface, glow]) {
          expect(attribute.count, id).toBe(position.count)
          expect(attribute.array.every(Number.isFinite), id).toBe(true)
        }
        expect(
          geo.index!.array.every((index) => index < position.count),
          id,
        ).toBe(true)
        expect(geo.groups, id).toHaveLength(0)
        geo.computeBoundingBox()
        return geo
      })
      const [near, far] = meshes
      expect(far.index!.count, name).toBeGreaterThan(0)
      expect(far.index!.count, name).toBeLessThan(near.index!.count * 0.3)
      const bounds = near.boundingBox!
      const reduced = far.boundingBox!
      const span = bounds.getSize(new Vector3()).length()
      const delta = bounds.getCenter(new Vector3()).distanceTo(reduced.getCenter(new Vector3()))
      expect(delta, name).toBeLessThan(span * 0.1)
      expect(reduced.getSize(new Vector3()).length(), name).toBeGreaterThan(span * 0.75)
    }
  })
}
