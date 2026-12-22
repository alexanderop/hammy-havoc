import type { MapLook } from '../../mapLook'
import { court } from '../../courtyard'
import { overdriveScenery } from './scenery'

export const look: MapLook = {
  scenery: court(overdriveScenery, { kit: 2, spread: 2 }),
  grade: {
    sun: 0xf3d7ff,
    sky: 0xdee7ff,
    ground: 0xbf7eef,
    light: [1, 1.02],
    balance: [1.06, 0.99, 1.08],
    split: [0.1, -0.06],
    contrast: 0.22,
    vibrance: 0.22,
    haze: { color: 0x7a5cc4, amount: 0.12, start: 40, end: 260 },
    contact: { strength: 0.15, tint: [0.94, 1, 0.92] },
  },
  // A stadium with confetti hanging over the track.
  climate: {
    heading: -0.4,
    speed: 1.8,
    motes: [
      {
        kind: 'confetti',
        count: 120,
        colors: ['#ff4fd8', '#3ff5ff', '#ffe34a', '#ffffff'],
        size: 0.09,
        band: [0.6, 9],
        lift: -0.45,
        carry: 0.8,
      },
    ],
    pennants: ['#bf7eef', '#3ff5ff'],
  },
  air: { tint: '#d7faff', wind: 0.72, count: 95, height: 6, size: 0.58 },
  footing: 'metal',
  debris: 'metal',
  center: 'Crossover',
  far: 360,
  glare: 1.1,
  liveTerrain: true,
  hint: 'Drive the figure eight · Hit the striped ramps to jump',
}
