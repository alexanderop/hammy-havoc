import type { MapLook } from '../../mapLook'
import { court } from '../../courtyard'
import { frostlineAudio } from './audio'
import { skyRays } from './rays'
import { frostlineScenery } from './scenery'

export const look: MapLook = {
  scenery: court(frostlineScenery, { frost: true }),
  grade: {
    sun: 0xffcfab,
    sky: 0xb6d5ff,
    ground: 0x7f7cb8,
    light: [1, 1],
    balance: [1.02, 1, 1.04],
    split: [0.23, 0.06],
    contrast: 0.14,
    vibrance: 0.04,
    haze: { color: 0xa59cc3, amount: 0.12, start: 20, end: 95 },
    contact: { strength: 0.16, tint: [1, 0.95, 0.86] },
  },
  // Spindrift sweeping past at chest height, no floor below.
  climate: {
    heading: 2.4,
    speed: 4.2,
    motes: [
      {
        kind: 'streak',
        count: 140,
        colors: ['#eef5ff', '#cfe0ff'],
        size: 0.8,
        band: [-1.6, 2.4],
        lift: -0.1,
        carry: 1.3,
        follow: true,
      },
    ],
  },
  air: { tint: '#d7faff', wind: 0.72, count: 1700, height: 25, size: 1, falling: true },
  shafts: skyRays,
  audio: frostlineAudio,
  footing: 'metal',
  debris: 'stone',
  center: 'Sword room',
  place: ({ x, y, z }) =>
    y < 4.2
      ? undefined
      : Math.abs(x) > 13
        ? (x < 0 ? 'West' : 'East') + ' tower'
        : (z < 0 ? 'North' : 'South') + ' bridge',
  hint: 'Blue lifts reach the upper bridges · Amber tunnels lead to the sword',
}
