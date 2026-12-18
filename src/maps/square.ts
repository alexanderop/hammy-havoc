import type { Heated } from '../equipment.ts'
import type { Block } from '../arena.ts'
import { edgeStarts, squareRadius, type Placement, type ArenaDefinition } from './definition.ts'

export function squareKit(radius: number) {
  const walls: Block[] = []
  function pair(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    kind?: Block['kind'],
    breakable?: Block['breakable'],
  ) {
    for (const s of [-1, 1])
      walls.push({
        x: x * s,
        z: z * s,
        w,
        d,
        h,
        ...(kind && { kind }),
        ...(breakable && { breakable }),
      })
  }
  // Stair treads participate in exactly the same collision and sight tests as cover.
  function stairs(x: number, edge: number, height: number, width: number) {
    const count = Math.ceil(height / 0.24)
    const depth = 0.52
    for (let i = 1; i < count; i++)
      pair(x, edge + (count - i - 0.5) * depth, width, depth, (height * i) / count, 'step')
  }
  function finish(ridge: number, rocky = false) {
    // Keep the central routes, stairs and jump heights intact. Extend the play
    // area with staggered approaches, then an outer lane for the corner starts.
    const rock = rocky ? 'rock' : undefined
    walls.push(
      { x: 0.75, z: -24, w: 7.5, d: 4, h: ridge, ...(rock && { kind: rock }) },
      { x: -24, z: 0.75, w: 4, d: 7.5, h: ridge, ...(rock && { kind: rock }) },
    )
    if (radius >= squareRadius(3)) {
      const flank = 10
      for (const sign of [-1, 1]) {
        pair(flank * sign, 25.6, 11, 4.8, ridge, rock)
        pair(25, flank * sign, 6, 11, ridge - 0.7, rock)
      }
    }
    if (radius >= squareRadius(4)) {
      for (const sign of [-1, 1]) {
        pair(8 * sign, radius - 7, 4.6, 5, 2.1, rock)
        pair(radius - 7, 8 * sign, 5, 4.6, 2.1, rock)
      }
    }
    if (radius >= squareRadius(5)) {
      const lane = radius - 3
      for (const sign of [-1, 1]) {
        pair(lane * 0.86 * sign, lane * 0.5, lane * 0.34, 5, ridge, rock)
        pair(lane * 0.5, lane * 0.86 * sign, 5, lane * 0.34, ridge, rock)
        pair(lane * 0.5 * sign, lane * 0.5, 7, 7, ridge - 1, rock)
      }
    }
    return walls
  }
  return { pair, stairs, finish }
}
export function supplies(kind: Heated, x: number, z: number, coastal = false) {
  return (pad: Placement, radius: number) => {
    pad('sword', 0, 0)
    for (const sign of [-1, 1]) {
      pad('shotgun', (coastal ? 10 : 2.4) * sign, (coastal ? 19 : 17.8) * sign)
      pad('flux', 2 * sign, 11 * sign)
      pad('bloom', -12 * sign, 20 * sign)
      pad('sniper', -10 * sign, 13 * sign)
      pad('rocket', 0, (radius === 36 ? 19 : radius - 13) * sign)
      pad('refill', 20 * sign, 3 * sign)
      if (radius >= squareRadius(3)) pad('shotgun', -13 * sign, (radius - 5) * sign)
      if (radius >= squareRadius(4)) pad('sniper', (radius - 10) * sign, -5 * sign)
      if (radius >= squareRadius(7)) {
        // Large arenas have enough space for pickups along the cross routes.
        pad('shotgun', 16 * sign, (radius - 19) * sign)
        pad('sniper', (radius - 19) * sign, -16 * sign)
      }
      if (radius >= squareRadius(5)) {
        const offset = radius - 10
        pad('refill', offset * sign, offset * sign)
        pad('refill', offset * sign, -offset * sign)
      }
    }
    pad(kind, x, z)
    pad(kind, -x, -z)
  }
}
export const square = {
  version: 2,
  modes: [0, 1, 5, 4, 2],
  radius: squareRadius,
  depth: (radius: number) => radius,
  starts: edgeStarts,
  features: {},
  flagInset: 5,
} satisfies Partial<ArenaDefinition>
