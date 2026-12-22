import type { Block } from '../../arena.ts'
import type { ArenaDefinition } from '../definition.ts'

export const bend = 16
export const deckHeight = 5.4
export const span = 9
export const runway = 21
export const jumpX = 25
export const jumpLip = 10
export const jumpRun = 11
export const jumpHeight = 3.15

const depth = (radius: number) => radius + 8
export const circuit = (r: number) => ({ x: r - 10, z: depth(r) - 17 })

export const overdrive: ArenaDefinition = {
  id: 'overdrive',
  version: 2,
  name: 'Overdrive',
  look: 'overdrive',
  badge: 'New',
  preview: 'overdrive.webp',
  backdrop: 'overdrive.webp',
  modes: [0, 1, 5, 4, 2],
  features: {},
  accent: '#ff487c',
  radius: (players) => 54 + players,
  depth,
  flagInset: 5,
  starts(r, d) {
    return [
      [5.6, d - 5],
      [r - 10, -d + 11],
      [24, 29],
      [r - 20, d - 6],
    ].flatMap(([x, z]) => [1, -1].map((s) => ({ x: x * s, y: 0, z: z * s })))
  },
  terrain(r) {
    const d = depth(r)
    const blocks: Block[] = [
      { x: 0, z: 0, w: 2 * span, d: 14, h: deckHeight, bottom: 4.7, kind: 'track' },
    ]
    for (const s of [1, -1]) {
      function add(
        x: number,
        z: number,
        w: number,
        length: number,
        h: number,
        kind: Block['kind'] = 'bulk',
        bottom = 0,
      ) {
        const part: Block = { x: x * s, z: z * s, w, d: length, h, kind, ...(bottom && { bottom }) }
        blocks.push(part)
        return part
      }

      // Each change in elevation is walkable. Both cars and pilots can cross
      // the deck or turn down the full-length start straight underneath.
      for (let i = 0; i < 24; i++) {
        const step = runway / 24
        add(span + (i + 0.5) * step, 0, step, 14, (deckHeight * (24 - i)) / 24, 'track')
      }
      for (let i = 0; i < 14; i++) {
        const step = jumpRun / 14
        const part = add(
          -jumpX,
          jumpLip + (i + 0.5) * step,
          10,
          step,
          (jumpHeight * (14 - i)) / 14,
          'track',
        )
        if (!i) part.launch = { x: 0, y: 16, z: -28 * s }
      }

      add(r + 0.3, 0, 0.6, d * 2, 3.8, 'rim')
      add(0, d + 0.3, r * 2 + 1.2, 0.6, 3.8, 'rim')
      for (const side of [-1, 1]) add(9.4 * side, d - 4, 2.4, 8, 7.2, 'station')
      add(0, d - 3.8, 16.4, 1.4, 7.2, 'base', 4.9)
      add(6.1, d - 13.6, 2.6, 3, 3.4)
      // Split the infield garages into two islands with a narrow cut-through.
      add(15, 20, 6, 14, 5.5, 'station')
      add(19.5, 22, 3, 4, 3.2)
      add(25.25, 22, 8.5, 0.6, 3.2, 'shutter')
      add(32, 22, 5, 4, 3.2).breakable = 'alloy'
      add(31, 32, 6, 12, 5.5, 'station')
      add(17, 35, 8, 3, 3.2)
      // Open stunt park inside the opposite corner.
      add(-13, 15, 4, 10, 3.8).breakable = 'reactor'
      add(-15, d - 22, 9, 6, 4.2, 'station')
      add(-34, 29, 5, 14, 4.2)
      add(-r + 10, 11, 14, 5, 5.5, 'station')
      add(-r + 12, d - 21, 18, 4, 4.2)
      add(-29, d - 9, 6, 12, 3.8)
      add(21, d - 6, 9, 4, 4.2)
    }
    return blocks
  },
  pickups(place, r) {
    place('sword', 0, 0)
    place('rocket', 0, 0, deckHeight)
    for (const s of [-1, 1]) {
      place('meteor', -jumpX * s, 26 * s)
      place('flux', 8 * s, 18 * s)
      place('shotgun', 21 * s, 29 * s)
      place('bloom', -10 * s, 30 * s)
      place('refill', -41 * s, 18 * s)
      place('sniper', 36 * s, 15 * s)
      place('refill', 24 * s, 40 * s)
      place('pistol', -16 * s, (depth(r) - 9) * s)
    }
  },
}
