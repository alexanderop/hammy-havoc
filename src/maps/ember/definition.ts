import { square, squareKit, supplies } from '../square.ts'
import { type ArenaDefinition } from '../definition.ts'
export const ember: ArenaDefinition = {
  ...square,
  version: 3,
  pickups: supplies('dragon', 5, 6),
  id: 'ember-canyon',
  name: 'Ember Canyon',
  look: 'ember',
  accent: '#ff8e31',
  preview: 'map1.webp',
  backdrop: 'map1.webp',

  terrain(radius) {
    const { pair, stairs, finish } = squareKit(radius)

    pair(9.5, 1, 5, 10, 5.8, 'rock')
    pair(13.5, 0.5, 3, 7, 3.4, 'rock')
    pair(9.5, 7.25, 4.5, 2.5, 2, 'rock')
    pair(-5.4, 11, 7, 3.6, 3)
    pair(16, 12, 4, 8, 3.8, undefined, 'masonry')
    pair(14, -11, 5, 4, 2)
    pair(3, 14, 3, 3, 1.7, 'rock', 'wood')
    stairs(9.5, 8.5, 2, 3.4)
    stairs(14, -9, 2, 3.2)

    return finish(6.6, true)
  },
}
