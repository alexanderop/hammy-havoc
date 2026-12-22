import { square, squareKit, supplies } from '../square.ts'
import { type ArenaDefinition } from '../definition.ts'
const stock = supplies('aurora', 6, 3)
export const skyfall: ArenaDefinition = {
  ...square,
  modes: [...square.modes, 7],
  version: 5,
  pickups(pad, radius) {
    stock(pad, radius)
    for (const sign of [-1, 1]) pad('pistol', 6 * sign, -2 * sign)
  },
  id: 'skyfall-isles',
  name: 'Skyfall Isles',
  look: 'skyfall',
  accent: '#ffa331',
  preview: 'map0.webp',
  backdrop: 'isles.webp',

  terrain(radius) {
    const { pair, stairs, finish } = squareKit(radius)

    pair(-9.5, 7.5, 8, 4, 3.4)
    pair(-11.5, 12, 6, 5, 1.65)
    pair(9, 11, 5, 8, 2.8)
    pair(13, 11, 3, 5, 1.2)
    pair(16.5, -2, 6, 7, 5.7)
    pair(15.5, -7, 4, 3, 2.65, undefined, 'glass')
    pair(-4.1, 16.5, 6, 2.8, 1.35)
    pair(1, 8, 3, 2, 1.2, undefined, 'alloy')
    stairs(-11.5, 14.5, 1.65, 3.8)
    stairs(8.65, 15, 2.8, 3)

    return finish(5.4)
  },
}
