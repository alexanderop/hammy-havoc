import * as T from 'three'
import { type Block } from './arena'
import { sandstone } from './basinCliffs'
import { Shapes } from './shapes'
import { randomSequence } from './surface'

// Cross-section around the roof, starting at the shaded soffit. Close pairs
// of rows form narrow rust-coloured seams between harder projecting ledges.
// Each station gives normalized depth, height, and ambient shading.
const lip = [
  [0.69, 0.01, 0.46],
  [0.82, 0.044, 0.55],
  [0.929, 0.127, 0.62],
  [0.964, 0.212, 0.89],
  [0.923, 0.269, 0.61],
  [0.906, 0.305, 0.52],
  [0.985, 0.335, 0.86],
  [1.009, 0.423, 1.04],
  [0.966, 0.584, 0.91],
  [0.925, 0.639, 0.68],
  [0.939, 0.682, 0.55],
  [1.011, 0.715, 0.86],
  [1, 0.841, 1.02],
  [0.968, 0.934, 0.96],
  [0.881, 0.994, 1.05],
  [0.79, 1, 1.04],
]
const profile = [
  ...Array.from({ length: 11 }, (_, i) => [(i - 5) * 0.117, 0, 0.37]),
  ...lip,
  ...Array.from({ length: 11 }, (_, i) => [(5 - i) * 0.134, 1, 1]),
  ...lip
    .slice()
    .reverse()
    .map(([z, y, shade]) => [-z, y, shade]),
]

export function basinTunnels(scene: T.Scene, blocks: Block[]): void {
  const arches = blocks.filter((b) => b.kind === 'arch')
  if (arches.length === 0) return
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const lamps = new Shapes(),
    fixtures = new Shapes(),
    random = randomSequence(926)
  const { sin, cos, abs } = Math
  for (const b of arches) {
    const floor = b.bottom!
    // Pin the center to the playable heights. Ends tuck into the buttresses
    // and sag below the ceiling only where the supporting rock takes over.
    const half = b.w / 2 + 2.25
    const columns = Math.ceil(half * 4)
    const start = positions.length / 3,
      stride = profile.length
    for (let i = 0; i <= columns; i++) {
      const row = positions.length / 3,
        u = (i / columns) * 2 - 1
      const x = b.x + half * u
      const haunch = T.MathUtils.smoothstep(abs(u), 0.57, 1)
      const fault = 0.14 * sin(x * 0.93) + 0.12 * sin(2.48 * x) + 0.07 * cos(4.01 * x + b.z)
      const tilt = 0.25 * sin(x * 0.65) - 0.13 * cos(x * 2.35)
      for (let j = 0; j < stride; j++) {
        const [v, t, shade] = profile[j]
        const rim = Math.pow(abs(v), 4)
        const surface = 4 * t * (1 - t)
        const relief =
          0.34 * cos(1.38 * x + 3 * v) + 0.19 * sin(2.83 * x - t * 3 + v) + 0.16 * (random() - 0.5)
        const z = b.z + (v * b.d) / 2 + rim * relief + 0.4 * haunch * sin(6 * t + u)
        const rough = 0.065 * cos(x * 3.1 + z * 0.91) + 0.046 * sin(x * 1.52 - z * 3.72)
        const y =
          floor +
          t * (b.h - floor) +
          rough * (1 - 0.62 * t) +
          fault * (0.15 + 0.68 * rim) +
          surface * (tilt + 0.12 * cos(3.35 * z + 0.89 * x)) -
          haunch * (1 - t) * (1.26 + 0.37 * cos(z))
        positions.push(x + 0.119 * sin(z * 0.58 + 2 * t) + 0.06 * (random() - 0.5), y, z)
        const light =
          shade * (0.94 + 0.08 * cos(x * 1.8 + z * 0.46) + random() * 0.106) * (1 - haunch * 0.29)
        colors.push(light, light, light)
        if (i === columns) continue
        const a = row + j,
          c = row + ((j + 1) % stride)
        indices.push(a, a + stride, c, c, a + stride, c + stride)
      }
    }
    for (const i of [0, columns]) {
      const row = start + i * stride
      const x = b.x + (i === 0 ? -half : half)
      const center = positions.length / 3
      positions.push(x, floor + (b.h - floor) * 0.36, b.z)
      colors.push(0.63, 0.63, 0.63)
      for (let j = 0; j < stride; j++) {
        const a = row + j,
          c = row + ((j + 1) % stride)
        if (i === 0) indices.push(center, a, c)
        else indices.push(center, c, a)
      }
    }
    // Small recessed guide lights mark both entrances and the middle of
    // the passage without creating additional dynamic light sources.
    for (const k of [-1, 1])
      for (const i of [-1, 0, 1]) {
        const x = b.x + k * b.w * 0.163,
          z = b.z + i * b.d * 0.33
        fixtures.box(x, floor + 0.015, z, 0.29, 0.45, 1.43, '#242630', 0.039)
        fixtures.box(x, floor - 0.195, z, 0.232, 0.057, 1.29, '#77695b', 0.017)
        lamps.box(x, floor - 0.228, z, 0.117, 0.037, 1.17, '#ffdea2')
        if (i) lamps.box(x, floor - 0.149, z + i * 0.72, 0.165, 0.074, 0.025, '#ffbd5b')
      }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const roof = new T.Mesh(g, sandstone())
  roof.castShadow = roof.receiveShadow = true
  scene.add(roof)
  fixtures.finish(scene, true)
  lamps.lights(scene)
}
