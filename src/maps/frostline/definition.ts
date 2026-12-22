import type { Block } from '../../arena.ts'
import type { Terrain } from '../../basinLayout.ts'
import type { ArenaDefinition } from '../definition.ts'

const deck = 4.32
const perch = 2 * deck
const roof = deck - 0.56

export const frostline: ArenaDefinition = {
  id: 'frostline',
  name: 'Frostline',
  version: 3,
  look: 'frostline',
  badge: 'New',
  preview: 'frostline.webp',
  backdrop: 'frostline.webp',
  accent: '#6beaff',
  modes: [0, 1, 5, 4, 2, 7],
  features: { onFoot: true },
  radius: () => 24,
  depth: () => 28,
  flagInset: 5,
  starts() {
    return [
      [0, deck, 20],
      [19, 0, -1],
      [5, 0, 23],
      [-5.1, 0, 14],
    ].flatMap(([x, y, z]) => [1, -1].map((s) => ({ x: x * s, y, z: z * s })))
  },
  terrain() {
    const blocks: Terrain = [{ kind: 'hull', x: 0, z: 0, w: 12, d: 12, h: 0, bottom: -11 }]
    blocks.suspended = true
    for (const s of [-1, 1]) {
      function add(
        kind: NonNullable<Block['kind']>,
        x: number,
        z: number,
        w: number,
        d: number,
        h: number,
        bottom?: number,
      ) {
        const part: Block = {
          kind,
          x: x * s,
          z: z * s,
          w,
          d,
          h,
          ...(bottom !== undefined && { bottom }),
        }
        blocks.push(part)
        return part
      }
      function floor(x: number, z: number, w: number, d: number) {
        add('hull', x, z, w, d, 0, -11)
      }

      // Each end has an enclosed low route, a thin exposed upper crossing
      // and an outside stair that turns onto the far side of the complex.
      floor(0, 23, 16, 10)
      floor(-5.1, 12, 4.6, 12)
      floor(14.5, 20, 13, 4)
      floor(17.5, 12, 7, 12)
      floor(18, 0, 8, 12)
      floor(10, -3, 8, 3.8)

      // The maintenance hall sits beside the top bridge. Slit windows face the ravine.
      add('lab', -7, 12, 0.8, 12, roof)
      add('lab', -3.2, 12, 0.8, 12, 1.14)
      add('lab', -3.2, 12, 0.8, 12, roof, 2.52)
      for (const z of [6.45, 8.35, 12, 17.55]) add('lab', -3.2, z, 0.8, 0.9, 2.52, 1.14)
      add('hatch', -5.1, 12, 4.6, 12, deck, roof)
      add('base', 2, 18.4, 7.2, 0.8, roof)
      add('base', -7.6, 23, 0.8, 10, deck)
      add('base', 0, 27.6, 14.4, 0.8, 6)
      add('base', 7.6, 25, 0.8, 6, 5.8)
      add('screen', 2, 21, 0.85, 5.4, roof)
      add('walkway', 0, 20, 14.4, 4, deck, roof)
      add('station', 5.9, 19, 2.6, 2, 10.6)
      const lift = add('board', -5.35, 25.5, 2.7, 1.9, 0.2)
      lift.gravityLift = true
      lift.launch = { x: 0, y: 18, z: -5.9 * s }
      add('screen', -3.35, 18.55, 2.7, 1.1, deck + 3.45, deck)
      add('bridge', 0, 12, 2.9, 12, deck, roof)

      // Two offset ground exits lead out from under the centre.
      add('lab', 5.6, 2.55, 0.8, 6.9, roof)
      add('lab', 1.8, 5.6, 6.8, 0.8, roof)
      add('bridge', 0, 4.1, 12, 3.8, deck, roof)
      add('bridge', 4.9, 0, 2.2, 4.4, deck, roof)
      add('screen', -4.85, 4.65, 1.95, 2.2, deck + 1.15, deck)
      add('bridge', 10, 1, 8, 3.3, deck, roof)

      // A doorway leads into the switchback. The narrow end projects over open sky.
      add('walkway', 18, 0, 8, 12, deck, roof)
      add('station', 21.35, 0, 1.3, 12, 14.5)
      add('tower', 19.85, -4.5, 1.7, 3, perch)
      add('base', 16, 5.55, 4, 0.9, roof)
      add('base', 18, -5.55, 8, 0.9, roof)
      add('lab', 14.45, 2.5, 0.9, 7, roof)
      add('lab', 14.45, -3, 0.9, 6, perch - 0.6, deck)
      add('lab', 14.45, 4.7, 0.9, 2.6, perch - 0.6, deck)
      add('canopy', 17.35, 0, 6.7, 12, perch, perch - 0.6)
      add('walkway', 17.5, -18.34, 7, 6.32, perch, perch - 0.72)
      add('tower', 19.85, -18.8, 1.9, 4.6, 16.3, perch)
      add('screen', 14, -15.58, 4, 0.8, perch + 1.15, perch)
      for (let i = 1; i < 18; i++) {
        const rise = i * 0.24
        add('step', 16.6, 6 + (17.5 - i) * 0.54, 3.6, 0.54, rise)
        add('step', 16.6, -6 - (i - 0.5) * 0.54, 3.6, 0.54, deck + rise, deck + rise - 0.48)
        add('step', -7.2 - (i - 0.5) * 0.4, 20, 0.4, 3.6, deck + rise, deck + rise - 0.48)
      }
    }
    blocks.push(
      { kind: 'bridge', x: -1.6, z: 0, w: 4.4, d: 4.4, h: deck, bottom: roof },
      { kind: 'screen', x: -0.4, z: -1, w: 1.9, d: 2.4, h: deck + 3.25, bottom: deck },
    )
    return blocks
  },
  pickups(place) {
    place('sword', 0, 0, 0)
    for (const s of [-1, 1]) {
      place('arc', -5.1 * s, 15 * s, 0)
      place('thorn', 3 * s, 4 * s, deck)
      place('sniper', 16.4 * s, -18 * s, perch)
      place('shotgun', -5.1 * s, 10 * s, 0)
      place('flux', 17 * s, 1 * s, deck)
      place('refill', 18 * s, -3 * s, 0)
      place('aurora', 10 * s, 20 * s, 0)
      place('pulse', 4.8 * s, 0, deck)
    }
  },
}
