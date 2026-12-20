import type { Scene } from 'three'
import { Shapes } from '../../shapes'
import { Kit, kitPalette } from '../../propKit'
import type { Block } from '../../arena'

const vent = '#1a222b'
// Painted steel, graphite structure and a rubber deck on the launch boards.
const surfaces = {
  ...kitPalette,
  '#243348': 'paint',
  '#e78a36': 'paint',
  '#47667a': 'graphite',
  '#bc5829': 'paint',
  '#113039': 'rubber',
  '#2d4254': 'graphite',
  '#597181': 'brushed',
  '#719099': 'brushed',
  '#293948': 'graphite',
  [vent]: 'rubber',
} as const

// Both cantilevers share two batches, including the underside seen from the beach.
export function catwalks(scene: Scene, blocks: Block[]) {
  const metal = new Kit(),
    strips = new Shapes()
  for (const { x, z, w, d, h, bottom, kind } of blocks) {
    const side = Math.sign(x)
    if (kind === 'tower') {
      metal.box(x, h / 2, z, w, h, d, '#243348', 0.065)
      metal.box(x, h - 0.42, z, w + 0.03, 0.82, d + 0.03, '#e78a36', 0.06)
      metal.box(x, 0.29, z, w + 0.1, 0.58, d + 0.1, '#47667a', 0.05)
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          metal.bevel(
            x + sx * (w / 2),
            (0.6 + h - 0.85) / 2,
            z + sz * (d / 2),
            0.07,
            h - 1.45,
            0.07,
            '#677788',
          )
      for (const sign of [-1, 1]) {
        metal.bevel(x, 2.38, z + (sign * d) / 2, w * 0.67, 3.54, 0.08, '#bc5829', 0.02)
        // Louvred service hatch with bolted corners.
        for (let j = 0; j < 5; j++)
          metal.box(x, 3.3 + j * 0.13, z + sign * (d / 2 + 0.045), w * 0.46, 0.05, 0.02, vent)
        for (const k of [-1, 1])
          for (const y of [0.75, 4]) {
            const bolt = metal.cylinder(
              x + k * w * 0.26,
              y,
              z + sign * (d / 2 + 0.045),
              0.02,
              0.02,
              '#9aa7ad',
              0.02,
              6,
            )
            bolt.rotation.x = Math.PI / 2
          }
        strips.box(x, h - 0.27, z + sign * (d / 2 + 0.02), w * 0.66, 0.11, 0.025, '#acffff')
        strips.box(x + (sign * w) / 2, 2.45, z, 0.025, 2.95, 0.085, '#62eeff')
      }
    }
    if (kind === 'board') {
      metal.box(x, h / 2, z, w, h, d, '#243348', 0.06)
      metal.box(x, h, z, w - 0.18, 0.025, d - 0.2, '#113039')
      // Hazard-painted ends, bolted corners and a rubber kick strip at the foot.
      for (const end of [-1, 1]) metal.hazard(x, h + 0.016, z + end * (d / 2 - 0.2), w - 0.4, 0.16)
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          metal.bolts(x + sx * (w / 2 - 0.2), h + 0.012, z + sz * (d / 2 - 0.2), 0, 1, 0.04)
      metal.bevel(x, 0.06, z, w + 0.02, 0.12, d + 0.02, vent, 0.03)
      for (const sign of [-1, 1]) {
        strips.box(x + sign * (w / 2 - 0.08), h + 0.02, z, 0.08, 0.04, d - 0.15, '#68fffa')
        for (let row = 0; row < 3; row++) {
          strips.box(
            x + sign * 0.25,
            h + 0.6 + row * 0.32,
            z - side * (0.6 + row * 0.16),
            0.6,
            0.078,
            0.055,
            row === 2 ? '#fff269' : '#62eeff',
          ).rotation.z = -sign * 0.49
        }
        for (let j = -1; j <= 1; j++) {
          strips.box(
            x + 0.5 * sign,
            h + 0.035,
            z + side * j * 0.65,
            1.27,
            0.04,
            0.22,
            '#fff269',
          ).rotation.y = -0.52 * sign * side
        }
      }
    }
    if (kind !== 'bridge' || !bottom) continue
    metal.box(x, (bottom + h) / 2, z, w, h - bottom, d, '#2d4254', 0.06)
    for (let i = 0; i < 12; i++) {
      const at = z + ((i - 5.5) * d) / 12
      metal.box(x, h, at, w - 0.4, 0.04, d / 12 - 0.025, i % 3 ? '#597181' : '#719099')
      metal.box(x, bottom, at, w - 0.46, 0.07, 0.12, '#293948')
      for (const sign of [-1, 1]) {
        metal.box(x + sign * 1.36, h + 0.023, at, 0.08, 0.01, 0.78, '#ffe99a')
        metal.box(
          x + sign * (w / 2 - 0.09),
          h - 0.15,
          at,
          0.2,
          0.37,
          d / 12 - 0.046,
          i % 4 === 0 ? '#fac264' : '#d36227',
        )
        strips.box(x + sign * (w / 2 - 0.25), h + 0.025, at, 0.07, 0.02, 0.75, '#80faff')
        if (i % 3 === 0) strips.box(x + sign * 1.25, bottom - 0.04, at, 0.14, 0.04, 0.68, '#85efff')
      }
    }
  }
  metal.kit(scene, surfaces, { reach: 0.6, depth: 0.55 })
  strips.lights(scene)
}
