import type { MapLook } from '../../mapLook'
import { courtyard } from '../../courtyard'

export const look: MapLook = {
  scenery: courtyard({ kit: 1 }),
  grade: {
    sun: 0xffd294,
    sky: 0xffe6db,
    ground: 0xae809d,
    light: [1.06, 0.92],
    balance: [1.09, 1.01, 0.95],
    split: [0.2, 0.15],
    contrast: 0.22,
    vibrance: 0.08,
    haze: { color: 0xf2b88f, amount: 0.2, start: 22, end: 100 },
    contact: { strength: 0.17, tint: [0.95, 1, 0.94] },
  },
  // Hot crosswind lifting sand across the floor.
  climate: {
    heading: -0.9,
    speed: 3.6,
    motes: [
      {
        kind: 'streak',
        count: 120,
        colors: ['#ffd9a0', '#f2b67a'],
        size: 0.55,
        band: [0.04, 0.7],
        lift: 0,
        carry: 1.2,
      },
      {
        kind: 'fluff',
        count: 60,
        colors: ['#ffcf8a', '#e8a066'],
        size: 0.035,
        band: [0.1, 3],
        lift: 0.02,
        carry: 1,
      },
    ],
    shade: { tint: '#8a6276', strength: 0.22, cell: 36, drift: 0.8 },
    pennants: ['#ffbd44', '#c4452f'],
  },
  air: { tint: '#ffd391', wind: 2.9, count: 220, height: 6, size: 1 },
  footing: 'sand',
  debris: 'sand',
  center: 'Canyon floor',
  openCourt: true,
}
