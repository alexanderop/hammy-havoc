import type { Terrain } from '../../basinLayout.ts'
import type { Block } from '../../arena.ts'
import type { ArenaDefinition } from '../definition.ts'

export const pool = { x: 8.5, z: 13, laneDepth: 1.04, wellDepth: 1.46, boardZ: 5.6 }
const depth = (radius: number) => radius + 6

// A compact, pedestrian-only court. Preserve the lane lengths and the
// springboard approaches while growing the perimeter locker galleries.
export const splash: ArenaDefinition = {
  version: 4,
  modes: [0, 1, 5, 4, 2],
  id: 'splash-club',
  name: 'Splash Club',
  look: 'splash',
  preview: 'splash-club.webp',
  backdrop: 'splash-club.webp',
  accent: '#ff9943',
  features: { onFoot: true },
  radius: (players) => 18 + players,
  depth,
  water: (x, z) => Math.min(pool.x - Math.abs(x), pool.z - Math.abs(z)),
  flagInset: 4.5,
  starts(r, d) {
    const x = r - 3,
      z = d - 3
    return [
      [0, z],
      [x, 0],
      [-x, -z],
      [-x, 0],
      [x, z],
      [-x, z],
      [x, -z],
      [-7, -z],
    ].map(([x, z]) => ({ x, y: 0, z }))
  },
  terrain(r) {
    const blocks: Terrain = []
    blocks.basin = pool
    const d = depth(r)
    for (const sign of [-1, 1]) {
      function place(
        x: number,
        z: number,
        w: number,
        length: number,
        h: number,
        kind?: Block['kind'],
      ) {
        const part: Block = { x: x * sign, z: z * sign, w, d: length, h, ...(kind && { kind }) }
        blocks.push(part)
        return part
      }
      place(0, d + 0.25, r * 2 + 1, 0.5, 7.5, 'rim')
      place(r + 0.25, 0, 0.5, d * 2, 7.5, 'rim')
      blocks.push({
        x: 0,
        z: (d - 8.5) * sign,
        w: 12,
        d: 2.6,
        h: 7.15,
        bottom: 4.15,
        kind: 'canopy',
      })
      // Locker alcoves at each end. The middle doors open straight onto the pool.
      for (const side of [-1, 1]) {
        place(10.5 * side, d - 3.2, 1.8, 6.4, 4.6, 'locker')
        place(8.7 * side, d - 8.5, 8, 2, 4.15, 'locker')
        place(((r + 13) / 2) * side, d - 11.6, r - 13, 1.8, 3.8, 'locker')
      }
      place(r - 5.8, 0, 2.4, 8.5, 4.1, 'locker')
      place(11, 5.6, 4, 4, 3.36, 'tower')
      for (let i = 1; i < 14; i++) place(11, 7.6 + (13.5 - i) * 0.52, 3.3, 0.52, i * 0.24, 'step')
      blocks.push({
        x: 7 * sign,
        z: 5.6 * sign,
        w: 4,
        d: 2.1,
        h: 3.36,
        bottom: 3.09,
        kind: 'board',
        launch: { x: -25 * sign, y: 15, z: 0 },
      })
      place(10.5, -7.1, 2.4, 5.4, 1.15, 'bench').breakable = 'conduit'
      if (r >= 22) place(15.8, 10.8, 3.2, 4, 2.95, 'locker').breakable = 'glass'
      if (r >= 24) place(16, -12.1, 3.5, 5.5, 1.15, 'bench')
    }
    return blocks
  },
  pickups(place, r) {
    place('sword', 0, 0)
    for (const s of [-1, 1]) {
      place('dragon', 10.5 * s, -2.4 * s)
      place('shotgun', -5 * s, 15 * s)
      place('bloom', 11 * s, 5.6 * s, 3.36)
      place('flux', 3 * s, 8 * s)
      place('refill', (r - 2) * s, 6 * s)
      place('sniper', 6.5 * s, (depth(r) - 5) * s)
      if (r >= 22) place('rocket', -13.6 * s, 14 * s)
      if (r >= 24) place('refill', 15 * s, (depth(r) - 4) * s)
    }
  },
}
