import type { MapLook } from '../../mapLook'
import { court } from '../../courtyard'
import { sunbeams } from '../../rendering/sunbeams'
import { canopyScenery } from './scenery'

export const look: MapLook = {
  scenery: court(canopyScenery),
  grade: {
    sun: 0xffdf98,
    sky: 0xcbf7ff,
    ground: 0x8cbe9b,
    light: [1.06, 0.94],
    balance: [1.08, 1.06, 0.96],
    split: [0.14, 0.16],
    contrast: 0.2,
    vibrance: 0.1,
    haze: { color: 0xb8dfa8, amount: 0.17, start: 18, end: 90 },
    contact: { strength: 0.18, tint: [1, 0.93, 0.98] },
  },
  // Leaves spiralling from the crown, fireflies in the undergrowth.
  climate: {
    heading: 0.8,
    speed: 1.4,
    motes: [
      {
        kind: 'leaf',
        count: 84,
        colors: ['#5aa83a', '#9fd04a', '#d8b83a', '#c2763a'],
        size: 0.17,
        band: [0.3, 12],
        lift: -0.55,
        carry: 0.6,
      },
      {
        kind: 'glow',
        count: 36,
        colors: ['#fff7a0', '#c8ff7a'],
        size: 0.07,
        band: [0.3, 2.6],
        lift: 0.02,
        carry: 0.25,
      },
    ],
    // Leaf shadow rather than cloud: small cells, deeper green.
    shade: { tint: '#55806e', strength: 0.26, cell: 9, drift: 0.12 },
    grass: { base: '#3d6e2e', tips: ['#7fcf44', '#a8dc52', '#5fae3e'], count: 360, height: 0.42 },
  },
  air: { tint: '#fff39c', wind: 0.72, count: 260, height: 12, size: 1 },
  shafts: sunbeams,
  footing: 'grass',
  debris: 'stone',
  walls: 'stone',
  center: 'Forest floor',
  hint: 'Bounce on a mushroom to reach the high bridge',
}
