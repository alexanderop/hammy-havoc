import { square, squareKit, supplies } from '../square.ts'
import { squareRadius, type ArenaDefinition } from '../definition.ts'
// Positive inside the tidal pool. Keep in sync with the surf shader.
export function inlet(x: number, z: number, radius: number) {
  const edge = radius - 10 + 1.8 * Math.sin(x * 0.4) + 1.2 * Math.sin(x * 0.83 + 0.9)
  const sides = radius * 0.76 - Math.abs(x) + 2.5 * Math.sin(z * 0.23) + Math.sin(z * 0.71)
  return Math.min(edge - z, sides, radius * 0.79 + z + 2.7 * Math.sin(x * 0.32))
}

export const tidebreak: ArenaDefinition = {
  ...square,
  modes: [...square.modes, 7],
  version: 5,
  id: 'tidebreak-cove',
  name: 'Tidebreak Cove',
  look: 'tidebreak',
  accent: '#80eeff',
  preview: 'map3.webp',
  backdrop: 'tide-relay.webp',
  pickups(pad, radius) {
    for (const sign of [-1, 1]) {
      pad('arc', -18 * sign, 5 * sign)
      pad('thorn', 6 * sign, -2 * sign)
    }
    supplies('meteor', 15, -0.7, true)(pad, radius)
    for (const sign of [-1, 1]) pad('striker', 4 * sign, 16 * sign)
  },
  water: inlet,
  terrain(radius) {
    const { pair, finish } = squareKit(radius)

    // The inlet is ankle deep. Keep clear lines across the central tidal pool.
    pair(-13.8, 13.2, 4.7, 4.3, 4.8, 'rock')
    pair(-10.2, 9.3, 4.2, 3.8, 1.24, 'rock')
    pair(6.5, 12.7, 3.6, 3.3, 1.1, 'rock', 'wood')
    // Screen the offset duel spawns from each other at standing height.
    pair(9.7, 14, 3.5, 3.5, radius === squareRadius(2) ? 2.8 : 1.74, 'rock')
    pair(17, 7.3, 3.3, 4.6, 2.25, 'rock', 'masonry')
    pair(15, -0.7, 4.6, 4.3, 1.18, 'rock')
    pair(-6, 4.8, 3.2, 3.5, 0.84, 'rock')
    pair(-5.3, 16.75, 4.1, 4.35, 5.6, 'rock')

    const blocks = finish(5.2, true)
    for (const sign of [-1, 1]) {
      const x = 11 * sign
      blocks.push(
        {
          kind: 'board',
          x,
          z: 7.8 * sign,
          w: 3,
          d: 2.6,
          h: 0.16,
          launch: { x: 0, y: 18, z: -12 * sign },
        },
        { kind: 'tower', x: 12.42 * sign, z: 1.55 * sign, w: 0.86, d: 1.35, h: 5.4 },
        { kind: 'tower', x: 12.42 * sign, z: -6 * sign, w: 0.86, d: 1.35, h: 5.4 },
        { kind: 'bridge', x, z: -2.8 * sign, w: 3.8, d: 12, bottom: 4.15, h: 4.6 },
      )
    }
    return blocks
  },
}
