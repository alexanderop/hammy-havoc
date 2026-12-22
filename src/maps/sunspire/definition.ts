import { basinDepth, basinLayout, ridgeGates } from '../../basinLayout.ts'
import { addSites } from '../../valleySites.ts'
import { edgeStarts, type ArenaDefinition } from '../definition.ts'
export const sunspire: ArenaDefinition = {
  id: 'sunspire-basin',
  name: 'Sunspire Basin',
  look: 'sunspire',
  accent: '#ffdb77',
  version: 6,
  preview: 'map4.webp',
  backdrop: 'map4.webp',
  modes: [0, 1, 5, 4, 2, 3],
  flagInset: 18,
  features: {
    valley: true,
    chomp: true,
    barriers: true,
    aircraft: true,
    mech: true,
    gates: ridgeGates,
  },
  radius: (players) => 76 + players * 5,
  depth: basinDepth,
  starts: edgeStarts,
  terrain(radius) {
    const blocks = basinLayout(radius)
    addSites(blocks, radius)
    return blocks
  },
  pickups(pad, radius, blocks) {
    for (const b of blocks) if (b.kind === 'bridge') pad('refill', b.x, b.z, b.h)
    pad('sword', 0, 0)
    for (const sign of [-1, 1]) {
      // A low road approach, the outside end of the bridge, and the island corner.
      pad('aurora', -6 * sign, basinDepth(radius) * 0.36 * sign)
      pad('meteor', radius * 0.46 * sign, basinDepth(radius) * 0.56 * sign)
      pad('striker', 4 * sign, (basinDepth(radius) - 12) * sign)
      pad('pulse', -6 * sign, 18 * sign)
      pad('pistol', 5 * sign, 26 * sign)
      pad('dragon', 6 * sign, 3.5 * sign)
      pad('flux', -14 * sign, (basinDepth(radius) - 33) * sign)
      pad('bloom', 18 * sign, (basinDepth(radius) - 21) * sign)
      pad('sniper', -9 * sign, (basinDepth(radius) - 18) * sign)
      pad('rocket', 3.1 * sign, (basinDepth(radius) - 26) * sign)
      pad('shotgun', 19 * sign, 4 * sign)
      pad('refill', radius * 0.53 * sign, (radius * 0.1 - 3) * sign)
      pad('rocket', radius * 0.78 * sign, -radius * 0.35 * sign)
    }
  },
}
