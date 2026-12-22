import { square, squareKit, supplies } from '../square.ts'
import { type ArenaDefinition } from '../definition.ts'
const stock = supplies('aurora', 7, 7)
export const neon: ArenaDefinition = {
  ...square,
  version: 4,
  pickups(pad, radius) {
    stock(pad, radius)
    for (const sign of [-1, 1]) pad('pulse', 4 * sign, -4 * sign)
  },
  id: 'neon-heights',
  name: 'Neon Heights',
  look: 'neon',
  accent: '#38faff',
  preview: 'map2.webp',
  backdrop: 'map2.webp',

  terrain(radius) {
    const { pair, stairs, finish } = squareKit(radius)

    pair(-4.4, 12, 7, 4, 2.75)
    pair(-4.4, 15.5, 4, 3, 1.22)
    pair(14, 0, 5, 10, 4.2)
    pair(10, 0, 3, 6, 1.75, undefined, 'glass')
    pair(7, 7, 4, 4, 1.6)
    pair(-8, 8, 4, 4, 5)
    pair(15, 15, 4, 4, 6, undefined, 'conduit')
    pair(-16, 14, 6, 5, 2, undefined, 'reactor')
    stairs(-4.4, 17, 1.22, 3.3)
    stairs(7, 9, 1.6, 3.2)

    return finish(6)
  },
}
