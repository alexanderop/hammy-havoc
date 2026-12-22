import type { MapLook } from '../../mapLook'
import { courtyard } from '../../courtyard'

export const look: MapLook = {
  scenery: courtyard({ kit: 2 }),
  grade: {
    sun: 0xbbe8ff,
    sky: 0xc9d9ff,
    ground: 0xac85f2,
    light: [0.98, 1.04],
    balance: [0.99, 1, 1.08],
    split: [0.12, -0.04],
    contrast: 0.2,
    vibrance: 0.2,
    haze: { color: 0x4a4da8, amount: 0.14, start: 24, end: 105 },
    contact: { strength: 0.16, tint: [0.96, 1, 0.92] },
  },
  // Still night air with glowing pollen and loose petals.
  climate: {
    heading: 0.3,
    speed: 1.1,
    motes: [
      {
        kind: 'glow',
        count: 60,
        colors: ['#9ffcff', '#ff7bd8'],
        size: 0.09,
        band: [0.3, 4.5],
        lift: 0.08,
        carry: 0.5,
      },
      {
        kind: 'petal',
        count: 44,
        colors: ['#ff8ade', '#ffcefc'],
        size: 0.1,
        band: [0.4, 6],
        lift: -0.25,
        carry: 0.8,
      },
    ],
  },
  air: { tint: '#d7faff', wind: 0.72, count: 95, height: 6, size: 0.58 },
  footing: 'metal',
  debris: 'metal',
  center: 'Central yard',
  glare: 1.1,
  openCourt: true,
}
