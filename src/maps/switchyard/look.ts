import type { MapLook } from '../../mapLook'
import { courtyard } from '../../courtyard'
import { switchyardScenery } from './scenery'

export const look: MapLook = {
  scenery: courtyard({ kit: 2, cover: switchyardScenery }),
  grade: {
    sun: 0xffcf98,
    sky: 0xbadeff,
    ground: 0x9588bd,
    light: [1.04, 0.95],
    balance: [1.03, 1, 1.06],
    split: [0.18, 0.12],
    contrast: 0.24,
    vibrance: 0.06,
    haze: { color: 0x5f6493, amount: 0.12, start: 24, end: 105 },
    contact: { strength: 0.19, tint: [1, 0.96, 0.88] },
  },
  // Soot and furnace sparks over the rails.
  climate: {
    heading: 1.9,
    speed: 2.6,
    motes: [
      {
        kind: 'glow',
        count: 50,
        colors: ['#ffb057', '#ff6a2a'],
        size: 0.06,
        band: [0.3, 8],
        lift: 0.55,
        carry: 0.7,
      },
      {
        kind: 'streak',
        count: 64,
        colors: ['#8d91a8', '#6c6f84'],
        size: 0.4,
        band: [0.04, 0.5],
        lift: 0,
        carry: 1.1,
      },
    ],
    pennants: ['#ff8a1c', '#f4f4f4'],
  },
  air: { tint: '#d7faff', wind: 0.72, count: 95, height: 6, size: 0.58 },
  footing: 'metal',
  debris: 'metal',
  center: 'Central yard',
  glare: 1.1,
  openCourt: true,
}
