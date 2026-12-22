import type { MapLook } from '../../mapLook'
import { cove } from '../../cove'
import { sunbeams } from '../../rendering/sunbeams'

export const look: MapLook = {
  scenery: (scene, { radius }, blocks) => cove(scene, blocks, radius),
  grade: {
    sun: 0xffe6bc,
    sky: 0xbfe9ff,
    ground: 0xcdd6bc,
    light: [1.03, 0.98],
    balance: [1.02, 1.06, 1.04],
    split: [0.14, 0.1],
    contrast: 0.14,
    vibrance: 0.18,
    haze: { color: 0xa9dcef, amount: 0.18, start: 30, end: 140 },
    contact: { strength: 0.14, tint: [1, 0.97, 0.92] },
  },
  air: { tint: '#d7faff', wind: 0.72, count: 220, height: 6, size: 1 },
  shafts: sunbeams,
  footing: 'sand',
  debris: 'sand',
  center: 'Tidal pool',
  place: ({ x, y, z }) =>
    Math.abs(Math.abs(x) - 11) < 3 && Math.abs(z) < 9 && y > 4
      ? (x < 0 ? 'West' : 'East') + ' catwalk'
      : undefined,
  coastal: true,
}
