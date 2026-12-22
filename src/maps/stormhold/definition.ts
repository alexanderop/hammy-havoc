import type { Block } from '../../arena.ts'
import type { Terrain } from '../../basinLayout.ts'
import type { ArenaDefinition } from '../definition.ts'

const both = [-1, 1]
const radius = 26
const depth = 36

export const rampart = 4.32
export const deckThickness = 0.5
export const hall = { x: 11.2, z: 13.2, roof: 9.2, ceiling: 8, skylight: 4 }
export const blade = { x: 14.6, w: 5.6, d: 10, h: 46 }
/** Riser count and tread depth of the flights up to the ramparts. */
export const flight = { steps: 18, tread: 0.54, start: 10 }

export const stormhold: ArenaDefinition = {
  id: 'stormhold',
  name: 'Stormhold',
  version: 1,
  look: 'stormhold',
  badge: 'New',
  preview: 'stormhold.webp',
  backdrop: 'stormhold.webp',
  accent: '#58e6ff',
  modes: [0, 1, 5, 4, 2, 7],
  features: { onFoot: true },
  flagInset: 5,
  radius: () => radius,
  depth: () => depth,
  starts() {
    return [
      [0, 33.4],
      [20.5, 30],
      [-20.5, 30],
      [23.2, 4],
    ].flatMap(([x, z]) => both.map((s) => ({ x: x * s, y: 0, z: z * s })))
  },
  terrain() {
    const blocks: Terrain = []
    for (const s of both) {
      function place(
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
      // A parapet guards the cliff. The gate walls close off either end.
      place('rim', radius + 0.4, 0, 0.8, depth * 2, 1.25)
      place('rim', 0, depth + 0.75, radius * 2 + 1.6, 1.5, 11)

      // Beam hall: a wide gate at each end, and a bay on both flanks that is
      // open at ground level and again where the gallery passes through.
      for (const side of both) {
        place('base', 7.35 * side, 12.6, 7.7, 1.2, hall.ceiling)
        place('base', 10.6 * side, 10.7, 1.2, 2.6, hall.ceiling)
        place('station', 5.6 * side, 5, 1.5, 1.5, hall.ceiling)
      }
      place('base', 0, 12.6, 7, 1.2, hall.ceiling, 5.6)
      place('base', 10.6, 0, 1.2, 11.6, hall.ceiling)
      place('canopy', 0, (hall.skylight + hall.z) / 2, 22.4, hall.z - hall.skylight, hall.roof, 8)
      place('canopy', (hall.skylight + hall.x) / 2, 0, hall.x - hall.skylight, 8, hall.roof, 8)
      place('bridge', 0, 7.6, 38, 3.2, rampart, rampart - deckThickness)
      place('tower', blade.x, 0, blade.w, blade.d, blade.h)

      // The rampart roofs a colonnade that is open to the sea.
      place('walkway', 22.5, 0, 7, 20, rampart, rampart - deckThickness)
      place('lab', 19.4, 0, 0.8, 11, rampart - deckThickness)
      for (const z of [-9.4, -4.7, 0, 4.7, 9.4])
        place('station', 25.4, z, 1, 1, rampart - deckThickness)
      place('screen', 21.6, 0, 2.2, 3.4, rampart + 1.3, rampart)
      for (const end of both)
        for (let i = 1; i < flight.steps; i++)
          place(
            'step',
            21,
            end * (flight.start + (flight.steps - i - 0.5) * flight.tread),
            4,
            flight.tread,
            i * 0.24,
          )

      // Courtyard. The monolith keeps the two bases out of each other's sight.
      place('relay', 0, 22.6, 3.8, 1.5, 4.8)
      place('rock', -8.2, 19.4, 4.6, 2.2, 2.45)
      place('rock', 7.6, 17.4, 2.4, 2.4, 1.25)
      place('rock', 14.2, 24.6, 3.4, 4.4, 3.4)
      place('rock', -14.6, 24.2, 3, 3, 1.25)
      place('cargo', 9.2, 22.4, 2.2, 2.2, 2.45)
      place('cargo', -4.9, 26, 1.8, 1.8, 1.8).breakable = 'alloy'
      place('cargo', -15.2, 14.6, 3.2, 1.2, 2.45).breakable = 'masonry'

      // Flanking walls and a shallow porch leave the tower in view from the first start.
      for (const side of both) {
        place('base', 9.6 * side, 31.6, 1.2, 8.8, 5.2)
        place('station', 5.2 * side, 28.4, 1, 1, 5.2)
      }
      place('canopy', 0, 35.1, 20.4, 1.8, 6, 5.2)
    }
    return blocks
  },
  pickups(place) {
    place('sword', 0, 0)
    for (const s of both) {
      place('sniper', 22.8 * s, 7.6 * s, rampart)
      place('rocket', 0, 7.6 * s, rampart)
      place('shotgun', 22.6 * s, -4 * s)
      place('arc', -7.6 * s, 9.8 * s)
      place('flux', 14.4 * s, 9.6 * s)
      place('aurora', -8.4 * s, 23.6 * s)
      place('bloom', 14.4 * s, 18.4 * s)
      place('refill', -22.6 * s, 24 * s)
      place('pulse', 6.6 * s, 31.4 * s)
    }
  },
}
