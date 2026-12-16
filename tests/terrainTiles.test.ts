import { it, expect } from 'vitest'
import * as T from 'three'
import { basinCliffs } from '../src/basinCliffs'
import { basinDepth, basinHeight, basinLayout } from '../src/basinLayout'
import { terrainTiles, tileDetail } from '../src/terrainTiles'

function ground(radius: number) {
  return terrainTiles(2 * (radius + 8), 2 * (basinDepth(radius) + 8), (x, z) =>
    basinHeight(x, z, radius),
  )
}

it('keeps positions, normals and road UVs identical on shared edges even at mixed detail', () => {
  const tiles = ground(116)
  const eye = new T.Vector3(0, 2, 145)
  const edges = new Map<string, number[]>()
  let shared = 0
  for (const { geometry, update } of tiles) {
    update(eye, 1)
    const p = geometry.getAttribute('position')
    const n = geometry.getAttribute('normal')
    const uv = geometry.getAttribute('uv')
    const { min, max } = geometry.boundingBox!
    const { start, count } = geometry.drawRange
    const used = new Set(geometry.index!.array.subarray(start, start + count))
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i)
      if (x !== min.x && x !== max.x && z !== min.z && z !== max.z) continue
      expect(used.has(i)).toBe(true)
      const key = x + ',' + z
      const attributes = [p.getY(i), n.getX(i), n.getY(i), n.getZ(i), uv.getX(i), uv.getY(i)]
      const previous = edges.get(key)
      if (previous) {
        expect(attributes).toEqual(previous)
        shared++
      } else edges.set(key, attributes)
    }
  }
  expect(shared).toBeGreaterThan(1000)
})

it('covers every tile once with upward triangles at both detail levels', () => {
  const { geometry, update } = ground(86)[0]
  const p = geometry.getAttribute('position')
  const { min, max } = geometry.boundingBox!
  const indices = geometry.index!.array
  const areas = []
  for (const eye of [min, new T.Vector3(20, 300, 0)]) {
    update(eye, 1)
    const { start, count } = geometry.drawRange
    let area = 0
    for (let i = start; i < start + count; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        c = indices[i + 2]
      const signed =
        (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) -
        (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a))
      if (!(signed > 0)) throw new Error('Invalid terrain triangle at ' + i)
      area += signed / 2
    }
    areas.push(area)
  }
  for (const area of areas) expect(area).toBeCloseTo((max.x - min.x) * (max.z - min.z), 6)
})

it('reduces visible ground geometry from midfield, restoring detail when zoomed', () => {
  const tiles = ground(116)
  const camera = new T.PerspectiveCamera(67, 1.6, 0.05, 520)
  camera.position.set(0, 2, 0)
  camera.lookAt(0, 0, -100)
  camera.updateMatrixWorld()
  const transform = new T.Matrix4().multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse,
  )
  const frustum = new T.Frustum().setFromProjectionMatrix(transform)
  let draws = 0,
    triangles = 0
  for (const { geometry, update } of tiles) {
    const near = geometry.drawRange.count
    update(camera.position, 1)
    if (frustum.intersectsSphere(geometry.boundingSphere!)) {
      draws++
      triangles += geometry.drawRange.count / 3
    }
    update(camera.position, 4)
    expect(geometry.drawRange).toEqual({ start: 0, count: near })
  }
  expect(draws).toBeGreaterThan(0)
  expect(draws).toBeLessThan(tiles.length)
  expect(tiles.length).toBeLessThanOrEqual(12)
  // Previous single ground mesh submitted all 286 × 359 grid squares.
  expect(triangles).toBeLessThan(286 * 359)
})

it('removes only the grass suffix of a distant plant batch, with hysteresis', () => {
  const geometry = new T.PlaneGeometry(1, 1, 2, 2)
  const update = tileDetail(geometry, 24, 0, 12)
  const eye = new T.Vector3(0, 0, 80)
  update(eye, 1)
  expect(geometry.drawRange).toEqual({ start: 0, count: 12 })
  eye.z = 65
  update(eye, 1)
  expect(geometry.drawRange.count).toBe(12)
  update(eye, 2)
  expect(geometry.drawRange.count).toBe(24)
  update(eye, 1)
  expect(geometry.drawRange.count).toBe(24)
})

it('culls distant gravel while preserving rock cover and restoring it on zoom', () => {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera()
  const material = new T.MeshPhongMaterial()
  const update = basinCliffs(scene, basinLayout(116), 116, material)
  const tiles = scene.children.filter((m): m is T.Mesh => m instanceof T.Mesh && m.castShadow)
  expect(tiles.length).toBeGreaterThan(1)
  const full = tiles.map((m) => m.geometry.index!.count)
  camera.position.set(0, 3, 145)
  update(camera)
  const visible = tiles.map((m) => m.geometry.drawRange.count)
  expect(visible.every((count) => count > 0)).toBe(true)
  expect(visible.some((count, i) => count === full[i])).toBe(true)
  expect(visible.reduce((a, b) => a + b)).toBeLessThan(full.reduce((a, b) => a + b) * 0.8)
  camera.zoom = 6
  update(camera)
  expect(tiles.map((m) => m.geometry.drawRange.count)).toEqual(full)
})
