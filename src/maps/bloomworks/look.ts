import type { MapLook } from '../../mapLook'
import { court } from '../../courtyard'
import { bloomworksScenery } from './scenery'

export const look: MapLook = {
  scenery: court(bloomworksScenery, { spread: 2 }),
  grade: {
    sun: 0xffe2ab,
    sky: 0xfff9ec,
    ground: 0xe6b4a1,
    light: [1.03, 0.98],
    balance: [1.07, 1.04, 0.97],
    split: [0.08, 0.14],
    contrast: 0.12,
    vibrance: 0.16,
    haze: { color: 0xffe6c8, amount: 0.15, start: 40, end: 240 },
    contact: { strength: 0.14, tint: [0.9, 0.96, 1] },
  },
  // A working garden with petals and pollen on a warm breeze.
  climate: {
    heading: 1.1,
    speed: 1.9,
    motes: [
      {
        kind: 'petal',
        count: 100,
        colors: ['#ffd1e6', '#fff6f0', '#ffb347'],
        size: 0.11,
        band: [0.3, 7],
        lift: -0.3,
        carry: 0.9,
      },
      {
        kind: 'fluff',
        count: 50,
        colors: ['#fff39c'],
        size: 0.045,
        band: [0.3, 3.5],
        lift: 0.04,
        carry: 1,
      },
    ],
    shade: { tint: '#7184a8', strength: 0.24, cell: 32, drift: 0.8 },
    pennants: ['#ffcc33', '#ff6f61'],
  },
  air: { tint: '#fff39c', wind: 0.72, count: 260, height: 12, size: 1 },
  footing: 'grass',
  debris: 'stone',
  center: 'Wheelworks',
  far: 360,
}
