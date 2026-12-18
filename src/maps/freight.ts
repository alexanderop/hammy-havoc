import { materials } from './cover.ts'
import * as v from 'valibot'
import type { ArenaDefinition } from './definition.ts'
import { square, squareKit, supplies } from './square.ts'

const range = (min: number, max: number) =>
  v.pipe(v.number(), v.finite(), v.minValue(min), v.maxValue(max))
export function canPlaceStairs(p: { z: number; d: number; h: number }) {
  return p.z > 0 && p.h <= 4 && p.z + p.d / 2 + (Math.ceil(p.h / 0.24) - 1) * 0.52 <= 29
}
const piece = v.pipe(
  v.strictObject({
    x: range(-24, 24),
    z: range(-24, 24),
    w: range(2, 12),
    d: range(2, 12),
    h: range(0.6, 9),
    breakable: v.exactOptional(v.picklist(materials)),
    stairs: v.exactOptional(range(2, 6)),
  }),
  v.check((p) => !p.stairs || (!p.breakable && p.stairs <= p.w && canPlaceStairs(p))),
)
const plan = v.strictObject({
  format: v.literal(1),
  ridge: range(2, 9),
  pieces: v.pipe(v.array(piece), v.maxLength(32)),
})
export type YardPlan = v.InferOutput<typeof plan>
export function readYard(value: unknown) {
  return v.parse(plan, value)
}

// A paired structure and its access stairs are authored as one unit. The
// ring of additional lanes still adapts automatically to the host's roster.
export function freightYard(
  id: string,
  name: string,
  version: number,
  data: YardPlan,
): ArenaDefinition {
  return {
    ...square,
    pickups: supplies('dragon', 3, 5),
    id,
    name,
    version,
    preview: 'switchyard.svg',
    backdrop: 'switchyard.svg',
    theme: 2,
    architecture: 'freight',
    accent: '#ffb445',
    terrain(radius) {
      const { pair, stairs, finish } = squareKit(radius)
      for (const p of data.pieces) {
        pair(p.x, p.z, p.w, p.d, p.h, undefined, p.breakable)
        if (p.stairs) stairs(p.x, p.z + p.d / 2, p.h, p.stairs)
      }
      return finish(data.ridge)
    },
  }
}
