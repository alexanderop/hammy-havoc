import type { MapLook } from '../../mapLook'
import { court } from '../../courtyard'
import { heavenScenery } from './scenery'

export const look: MapLook = {
  scenery: court(heavenScenery),
  grade: {
    sun: 0xffe4bd,
    sky: 0xf4deff,
    ground: 0xd7b7ef,
    light: [1.02, 1.03],
    balance: [1.07, 1, 1.04],
    split: [0.12, 0.12],
    contrast: 0.1,
    vibrance: 0.1,
    haze: { color: 0xf2dcff, amount: 0.2, start: 24, end: 120 },
    contact: { strength: 0.12, tint: [0.97, 1, 0.94] },
  },
  // Barely moving air and bedding fluff.
  climate: {
    heading: 0,
    speed: 0.3,
    motes: [
      {
        kind: 'fluff',
        count: 54,
        colors: ['#fff3dc', '#ffe0b8'],
        size: 0.07,
        band: [0.3, 5],
        lift: -0.03,
        carry: 1,
      },
    ],
  },
  air: { tint: '#d7faff', wind: 0.72, count: 95, height: 6, size: 0.58 },
  footing: 'metal',
  debris: 'stone',
  center: 'Tube crossing',
  hint: 'Take the stairs to the express tube or cut underneath',
}
