import type { MapLook } from '../../mapLook'
import { courtyard } from '../../courtyard'

export const look: MapLook = {
  scenery: courtyard({ kit: 0 }),
  grade: {
    sun: 0xfff0cf,
    sky: 0xcbeaff,
    ground: 0xa6a0d4,
    light: [1.04, 0.96],
    balance: [1.03, 1.05, 0.99],
    split: [0.1, 0.09],
    contrast: 0.16,
    vibrance: 0.14,
    haze: { color: 0xb9dcff, amount: 0.16, start: 26, end: 110 },
    contact: { strength: 0.15, tint: [1, 0.96, 0.9] },
  },
  // A breezy meadow with clouds crossing the court.
  climate: {
    heading: 0.62,
    speed: 2.3,
    motes: [
      {
        kind: 'leaf',
        count: 64,
        colors: ['#6fb52f', '#a7d43e', '#e2c94a'],
        size: 0.15,
        band: [0.4, 7],
        lift: -0.35,
        carry: 0.9,
      },
      {
        kind: 'fluff',
        count: 46,
        colors: ['#fffbe8', '#fff1b0'],
        size: 0.05,
        band: [0.3, 4],
        lift: 0.05,
        carry: 1,
      },
    ],
    shade: { tint: '#6f84b8', strength: 0.26, cell: 30, drift: 0.8 },
    pennants: ['#ff9323', '#fff3d6'],
  },
  air: { tint: '#d7faff', wind: 0.72, count: 95, height: 6, size: 0.58 },
  footing: 'grass',
  debris: 'stone',
  center: 'Island court',
  openCourt: true,
}
