import type { MapLook } from '../../mapLook'
import { court } from '../../courtyard'
import { splashClub } from './scenery'

export const look: MapLook = {
  scenery: court((scene, blocks, radius, depth, sky) => {
    // The pool mirrors the sky as well as the resort.
    sky.traverse((o) => o.layers.enable(1))
    const pool = splashClub(scene, blocks, radius, depth)
    return {
      ...pool,
      update: (time, camera, renderer, reflect, state) =>
        pool.update(time, camera, renderer, reflect, state.players),
    }
  }),
  grade: {
    sun: 0xfff3d9,
    sky: 0xe6faff,
    ground: 0x94d8ed,
    light: [1, 1],
    balance: [1.01, 1.04, 1.06],
    split: [0.18, 0.115],
    contrast: 0.12,
    vibrance: 0.12,
    haze: { color: 0xc8efff, amount: 0.1, start: 30, end: 90 },
    contact: { strength: 0.145, tint: [0.98, 0.96, 0.92] },
  },
  air: { tint: '#d7faff', wind: 0.72, count: 95, height: 6, size: 0.58 },
  footing: 'stone',
  debris: 'stone',
  walls: 'stone',
  center: 'Splash pool',
  cascades: 72,
  splashes: true,
  hint: 'Run onto the gold springboards to cross the pool',
}
