import type { MapLook } from '../../mapLook'
import { stormAudio } from './audio'
import { stormholdScenery } from './scenery'

export const look: MapLook = {
  scenery: (scene, { radius, depth }, blocks) => stormholdScenery(scene, blocks, radius, depth),
  grade: {
    sun: 0xffa562,
    sky: 0xa9c4e6,
    ground: 0x5b5a63,
    light: [1, 1],
    balance: [0.96, 1, 1.05],
    split: [0.16, 0.04],
    contrast: 0.18,
    vibrance: 0.1,
    haze: { color: 0x46556a, amount: 0.12, start: 30, end: 160 },
    contact: { strength: 0.17, tint: [1, 0.95, 0.88] },
  },
  // Sea spray blown over the parapet.
  climate: {
    heading: 0.5,
    speed: 4.6,
    motes: [
      {
        kind: 'fluff',
        count: 60,
        colors: ['#b8cbe0', '#8fa9c6'],
        size: 0.05,
        band: [0.3, 6],
        lift: 0.2,
        carry: 1.2,
      },
    ],
  },
  air: { tint: '#d7faff', wind: 0.72, count: 95, height: 6, size: 0.58 },
  audio: stormAudio,
  footing: 'stone',
  debris: 'stone',
  deck: 'stone',
  walls: 'stone',
  metal: ['cargo', 'relay'],
  center: 'Beam hall',
  far: 360,
  nightfall: true,
  hint: 'Outer stairs reach the ramparts · The gallery overlooks the sword',
}
