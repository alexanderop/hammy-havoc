import type { MapLook } from '../../mapLook'
import { sunspire } from '../../basin'

export const look: MapLook = {
  scenery: (scene, { radius, depth }, blocks) => sunspire(scene, blocks, radius, depth),
  grade: {
    sun: 0xffe3b6,
    sky: 0xc7e9ff,
    ground: 0xf3b682,
    light: [1.05, 0.94],
    balance: [1.06, 1.02, 0.98],
    split: [0.16, 0.13],
    contrast: 0.18,
    vibrance: 0.06,
    haze: { color: 0xf0c9a2, amount: 0.22, start: 60, end: 320 },
    contact: { strength: 0.15, tint: [1, 0.94, 0.88] },
  },
  air: { tint: '#ffd391', wind: 2.9, count: 220, height: 6, size: 1 },
  footing: 'grass',
  debris: 'sand',
  center: 'Midfield',
  far: 520,
  hint: '← Crownwing mech · Left of base · {pilot}',
}
