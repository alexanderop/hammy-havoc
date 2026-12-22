import type { Point, Shot } from '../arena.ts'
import type { Vehicle } from '../vehicles.ts'

/** Anything that explodes tears a body apart, and so does anything at arm's length. */
export const blasts: ReadonlySet<Shot['kind']> = new Set(['pop', 'jelly', 'rocket', 'meteor'])
export const finishers: ReadonlySet<Shot['kind']> = new Set(['melee', 'sword', 'shotgun'])
const middle = 0.4

/** Whether a shot goes through, or goes off next to, a body on the floor. */
export function crossesBody({ kind, start, end }: Shot, body: Point) {
  if (blasts.has(kind)) return Math.hypot(end.x - body.x, end.y - body.y, end.z - body.z) < 3
  if (kind === 'melee' || kind === 'sword')
    return Math.hypot(start.x - body.x, start.z - body.z) < 2.6
  const x = end.x - start.x,
    y = end.y - start.y,
    z = end.z - start.z
  const from = { x: body.x - start.x, y: body.y + middle - start.y, z: body.z - start.z }
  const length = x * x + y * y + z * z
  const along = length
    ? Math.min(1, Math.max(0, (from.x * x + from.y * y + from.z * z) / length))
    : 0
  return Math.hypot(from.x - x * along, from.y - y * along, from.z - z * along) < 0.9
}

/** Only the front of a moving vehicle hits people. Its sides push them away. */
export function bodyInWay({ p, v }: Vehicle, at: Point) {
  const speed = Math.hypot(v.x, v.z)
  return (at.x - p.x) * v.x + (at.z - p.z) * v.z > speed * 0.2
}
