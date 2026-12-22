import type { Block } from '../../arena.ts'
import type { ArenaDefinition } from '../definition.ts'

export const tube = { x: 11, height: 3.6, end: 8, span: 4, clearance: 4.2 }
export const axle = 7.24
const depth = (radius: number) => radius + 8

export const heaven: ArenaDefinition = {
  id: 'hamster-heaven',
  version: 2,
  name: 'Hamster Heaven',
  look: 'heaven',
  badge: 'New',
  preview: 'hamster-heaven.webp',
  backdrop: 'hamster-heaven.webp',
  modes: [0, 1, 5, 4, 2],
  features: { onFoot: true },
  radius: (players) => 20 + players,
  depth,
  accent: '#ffac28',
  flagInset: 4.8,
  starts(r, d) {
    const x = r - 3,
      z = d - 3
    return [
      [0, z],
      [0, -z],
      [r - 5, 0],
      [5 - r, 0],
      [x, z],
      [-x, -z],
      [-x, z],
      [x, -z],
    ].map(([x, z]) => ({ x, y: 0, z }))
  },
  terrain(r) {
    const d = depth(r)
    const blocks: Block[] = []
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
        const block: Block = {
          kind,
          x: x * sign,
          z: z * sign,
          w,
          d: length,
          h,
          ...(bottom && { bottom }),
        }
        blocks.push(block)
        return block
      }
      place('rim', 0, d + 0.25, 2 * r + 1, 0.5, 13)
      place('rim', r + 0.25, 0, 0.5, 2 * d, 13)
      // The hut straddles the return path. The arch frames the bowl
      // while leaving both shoulders open to a foot chase.
      place('base', -4.9, d - 9, 5, 3.6, 5.2)
      place('base', 4.9, d - 9, 5, 3.6, 5.2)
      place('canopy', 0, d - 9, 14.8, 3.6, 5.2, 3.9)
      for (const side of [-1, 1]) {
        place('pod', side * 14, d - 3.5, 2.4, 7, 3.8)
        place('pod', side * (r - 3.5), 14, 7, 3.8, 4.7)
      }
      // A clear one-way express on each side, with a walkable underpass.
      const { x, end, height, span, clearance } = tube
      for (const side of [-1, 1]) {
        place('tower', x, (end + 2.5) * side, 5.6, 5, height)
        place('screen', x + (span / 2 + 0.1) * side, 0, 0.2, end * 2, height + clearance, height)
      }
      place('hatch', x, 0, span + 0.4, end * 2, height + clearance + 0.2, height + clearance)
      const board = place('board', x, 0, span + 0.4, end * 2, height, height - 0.32)
      board.launch = { x: 0, y: 2.6, z: -32 * sign }
      for (let i = 1; i < 15; i++) place('step', x, end + 5 + (14.5 - i) * 0.52, 4, 0.52, i * 0.24)
      place('cargo', -1.6, 10, 3.6, 3.6, 2.75)
      place('cargo', 7.3, 1.3, 1.8, 4.4, 2.6)
      // Four gaps in the seed dish allow walk-in access to the zone.
      place('bench', 0, 5.9, 5, 1, 1.05).breakable = 'wood'
      place('bench', 5.9, 0, 1, 5, 1.05).breakable = 'glass'
      if (r >= 25) place('cargo', 15.7, -21, 4.2, 3.2, 2.75).breakable = 'alloy'
    }
    // Approximate the inside of the circular tread with walkable risers.
    // The slats spin around a fixed axis, so the rideable surface is stable.
    for (const side of [-1, 1]) {
      let edge = 0
      for (let i = 1; i <= 13; i++) {
        const h = i * 0.22
        const next = Math.sqrt(7.11 ** 2 - (axle - h) ** 2)
        const z = (side * (edge + next)) / 2,
          width = next - edge
        blocks.push({ kind: 'turbine', x: 2 - r, z, w: 4, d: width, h })
        edge = next
      }
      blocks.push({ kind: 'turbine', x: 2 - r, z: side * 6.57, w: 4, d: 2, h: 12.1 })
    }
    blocks.push(
      { kind: 'turbine', x: 2 - r, z: 0, w: 4, d: 11.2, h: 14.8, bottom: 13.2 },
      { kind: 'relay', x: r - 1.6, z: 0, w: 3.2, d: 4.8, h: 13 },
    )
    return blocks
  },
  pickups(place, r) {
    place('sword', 0, 0)
    for (const s of [-1, 1]) {
      place('meteor', 11 * s, 10.5 * s, tube.height)
      place('shotgun', -11 * s, 4 * s)
      place('sniper', -4 * s, (depth(r) - 9) * s, 5.2)
      place('flux', 3 * s, 12 * s)
      place('bloom', -14 * s, 18 * s)
      place('refill', (r - 5.8) * s, -8.8 * s)
      if (r >= 25) place('rocket', -16 * s, (depth(r) - 5) * s)
    }
  },
}
