import type { Block } from '../../arena.ts'
import type { ArenaDefinition } from '../definition.ts'

export const lookoutHeight = 5.28
const depth = (radius: number) => radius + 5

export const canopy: ArenaDefinition = {
  id: 'canopy',
  name: 'Canopy',
  version: 2,
  look: 'canopy',
  badge: 'New',
  preview: 'canopy.webp',
  backdrop: 'canopy.webp',
  modes: [0, 1, 5, 4, 2],
  features: { onFoot: true },
  flagInset: 5,
  accent: '#a5ef4d',
  radius: (players) => 22 + players,
  depth,
  starts(r, d) {
    return [
      [7.85, d - 3],
      [r - 3, 0],
      [r - 4, d - 4],
      [-r + 4, d - 4],
    ].flatMap(([x, z]) => [1, -1].map((s) => ({ x: x * s, y: 0, z: z * s })))
  },
  terrain(r) {
    const d = depth(r)
    const blocks: Block[] = [
      { x: 0, z: 0, w: 19, d: 4.4, h: lookoutHeight, bottom: 4.86, kind: 'bridge' },
    ]
    for (const sign of [-1, 1]) {
      function place(
        kind: NonNullable<Block['kind']>,
        x: number,
        z: number,
        w: number,
        length: number,
        h: number,
        bottom?: number,
      ) {
        const part: Block = {
          kind,
          x: sign * x,
          z: sign * z,
          w,
          d: length,
          h,
          ...(bottom && { bottom }),
        }
        blocks.push(part)
        return part
      }
      // The ground route passes beneath both galleries. Two flights of
      // 24 cm steps reach the bridge without spending any jetpack fuel.
      place('walkway', 13.5, 0, 8, 10, lookoutHeight, 4.76)
      place('tower', 15.8, 0, 3.4, 3.4, 25)
      place('canopy', 13.5, 0, 8, 9, 9.85, 9.2)
      place('walkway', 13, 12, 7, 5.6, 3.36, 2.88)
      place('tower', 15, 12, 2.9, 3.1, 24)
      place('canopy', 13, 12, 7, 5.6, 7.88, 7.3)
      for (let i = 1; i < 14; i++)
        place('step', 11.7, 14.8 + (13.5 - i) * 0.54, 3.8, 0.54, i * 0.24)
      for (let i = 1; i < 8; i++)
        place('step', 11.7, 5 + (7.5 - i) * 0.6, 3.8, 0.6, 3.36 + i * 0.24)
      blocks.push({
        x: 4.3 * sign,
        z: 9.2 * sign,
        w: 3.4,
        d: 3.4,
        h: 0.23,
        kind: 'board',
        launch: { x: 0, y: 20, z: -11 * sign },
      })
      // A broken aqueduct spills across the passage at the foot of the stairs on the opposite flank.
      place('rock', -9.5, 11, 3.2, 5.6, 5.7)
      place('rock', -16.5, 11, 3.2, 5.6, 5.7)
      place('arch', -13, 11, 10.2, 5.6, 6.6, 5.7)
      place('rock', -2.4, 16, 6, 3.5, 2.85)
      place('rock', 1.65, 5.9, 1.7, 1.7, 2.45)
      place('cargo', -18.5, 5, 3.2, 3.2, 2.45).breakable = 'wood'
      place('rock', 6.9, -4, 2.5, 3.2, 2.45).breakable = 'wood'
      for (const side of [-1, 1]) {
        place('rock', side * 10, d - 3.5, 2.9, 7, 3.8)
        place('rock', side * (r - 3.1), 16, 6.2, 3.5, 3.8)
      }
    }
    return blocks
  },
  pickups(place, r) {
    place('sword', 0, 0)
    for (const s of [1, -1]) {
      place('bloom', 11.8 * s, 0, lookoutHeight)
      place('flux', 11.8 * s, 12 * s, 3.36)
      place('shotgun', -13 * s, 11 * s)
      place('refill', (r - 3) * s, 7 * s)
      place('aurora', 4 * s, 17 * s)
      place('sniper', -14 * s, 21 * s)
    }
  },
}
