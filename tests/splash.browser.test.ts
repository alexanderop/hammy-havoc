import * as T from 'three'
import { expect, it } from 'vitest'
import { floorHeight } from '../src/basinLayout'
import { splash } from '../src/maps/splash/definition'
import { splashClub } from '../src/maps/splash/scenery'

it('shows only one surface at the top of each locker and perimeter wall from above', () => {
  const scene = new T.Scene()
  const radius = splash.radius(4)
  const blocks = splash.terrain(radius)
  splashClub(scene, blocks, radius, splash.depth(radius))
  scene.updateMatrixWorld()

  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 1.001)
  for (const [x, z] of [
    [0.031, 0.02],
    [5.01, 5.61],
    [0.12, 12.72],
  ]) {
    ray.ray.origin.set(x, -0.06, z)
    ray.far = 2
    const hits = ray.intersectObjects(scene.children)
    expect(hits[0].point.y).toBeCloseTo(floorHeight(blocks, x, z), 1)
  }
  ray.far = 1.001
  for (const { kind, x, z, h } of blocks) {
    if (kind !== 'locker' && kind !== 'rim') continue
    // Stay off the diagonal shared by the two triangles of each rectangular face.
    ray.ray.origin.set(x + 0.1, h + 1, z)
    const hits = ray.intersectObjects(scene.children)
    expect(hits, `${kind} at ${x}, ${z}`).toHaveLength(1)
    expect(hits[0].point.y).toBeCloseTo(h)
  }
})
