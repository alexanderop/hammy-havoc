import * as T from 'three'

// Keep the number of draws modest in the existing arenas. Width and depth
// can grow independently without changing the sampling density.
export const tileSize = 84
export const detailRange = 62

// Both detail levels live in one index buffer. Changing range never uploads
// vertices, replaces geometry, or leaves hidden meshes outside scene disposal.
export function tileDetail(
  geometry: T.BufferGeometry,
  near: number,
  farStart: number,
  far: number,
) {
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  const bounds = geometry.boundingBox!
  geometry.setDrawRange(0, near)
  return (eye: T.Vector3, zoom: number) => {
    const distance = bounds.distanceToPoint(eye)
    const threshold = detailRange * zoom
    if (distance > threshold + 6) geometry.setDrawRange(farStart, far)
    else if (distance <= threshold) geometry.setDrawRange(0, near)
  }
}

function terrainIndices(cols: number, rows: number) {
  const indices: number[] = []
  const stride = cols + 1
  for (const step of [1, 2]) {
    for (let z = 0; z < rows; z += step) {
      for (let x = 0; x < cols; x += step) {
        const a = z * stride + x,
          b = a + stride * step,
          c = b + step,
          d = a + step
        // At coarse boundaries make a fan through every original edge sample.
        // Adjacent tiles can change detail independently without T-junctions.
        if (step === 2 && (!x || !z || x + step === cols || z + step === rows)) {
          const center = a + stride + 1
          if (x === 0) indices.push(a, a + stride, center, a + stride, b, center)
          else indices.push(a, b, center)
          if (z + step === rows) indices.push(b, b + 1, center, b + 1, c, center)
          else indices.push(b, c, center)
          if (x + step === cols) indices.push(c, d + stride, center, d + stride, d, center)
          else indices.push(c, d, center)
          if (z === 0) indices.push(d, a + 1, center, a + 1, a, center)
          else indices.push(d, a, center)
        } else indices.push(a, b, d, b, c, d)
      }
    }
  }
  return new T.Uint16BufferAttribute(indices, 1)
}

export function terrainTiles(
  width: number,
  depth: number,
  heightAt: (x: number, z: number) => number,
) {
  const across = Math.ceil(width / tileSize),
    down = Math.ceil(depth / tileSize)
  const cols = 2 * Math.ceil((width * 1.15) / (2 * across))
  const rows = 2 * Math.ceil((depth * 1.15) / (2 * down))
  const dx = width / (cols * across),
    dz = depth / (rows * down)
  const index = terrainIndices(cols, rows)
  const near = cols * rows * 6
  const tiles = []
  const normal = new T.Vector3()
  for (let iz = 0; iz < down; iz++) {
    for (let ix = 0; ix < across; ix++) {
      const geometry = new T.BufferGeometry()
      const vertices = (cols + 1) * (rows + 1)
      const positions = new T.BufferAttribute(new Float32Array(vertices * 3), 3)
      const normals = new T.BufferAttribute(new Float32Array(vertices * 3), 3)
      const uvs = new T.BufferAttribute(new Float32Array(vertices * 2), 2)
      // Sample an extra ring so the finite differences at a shared edge
      // use identical heights on both sides. UVs retain the square road atlas.
      const stride = cols + 3
      const heights = new Float32Array(stride * (rows + 3))
      for (let j = -1; j <= rows + 1; j++) {
        const z = (iz * rows + j) * dz - depth / 2
        for (let i = -1; i <= cols + 1; i++) {
          const x = (ix * cols + i) * dx - width / 2
          const k = (j + 1) * stride + i + 1
          const y = heightAt(x, z)
          heights[k] = y
          if (i < 0 || j < 0 || i > cols || j > rows) continue
          const v = j * (cols + 1) + i
          positions.setXYZ(v, x, y, z)
          uvs.setXY(v, 0.5 + x / depth, 0.5 - z / depth)
        }
      }
      for (let v = 0; v < vertices; v++) {
        const k = v + 2 * Math.floor(v / (cols + 1)) + stride + 1
        normal
          .set(
            (heights[k - 1] - heights[k + 1]) / (2 * dx),
            1,
            (heights[k - stride] - heights[k + stride]) / (2 * dz),
          )
          .normalize()
        normals.setXYZ(v, normal.x, normal.y, normal.z)
      }
      geometry.setAttribute('position', positions)
      geometry.setAttribute('normal', normals)
      geometry.setAttribute('uv', uvs)
      geometry.setIndex(index)
      tiles.push({ geometry, update: tileDetail(geometry, near, near, index.count - near) })
    }
  }
  return tiles
}
