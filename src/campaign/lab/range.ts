import { pt } from '../../arena'
import type { ArenaDefinition } from '../../maps/definition'

export const edge = 40
/** Bare ground for posing. The crew arrives after it has been built. */
export const stage: ArenaDefinition = {
  id: 'alien-lab',
  name: 'Alien Lab',
  version: 1,
  preview: 'map1.webp',
  backdrop: 'map1.webp',
  look: 'ember',
  accent: '#ffc850',
  modes: [0],
  flagInset: 6,
  features: { onFoot: true },
  roster: 2,
  radius: () => edge,
  depth: (radius) => radius,
  // The renderer needs something to batch. A ridge also closes off the view.
  terrain: () => [
    { x: 0, z: -edge + 1, w: 2 * edge - 4, d: 1.6, h: 3, kind: 'rock' },
    { x: -edge + 4, z: -edge + 5, w: 3, d: 3, h: 1.6 },
  ],
  pickups() {
    /* Nothing to collect. */
  },
  starts: () => [pt(0, 0, edge - 2), pt()],
}
