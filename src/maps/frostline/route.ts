import { pt, type Input, type Pilot, type Point } from '../../arena.ts'
import { gap, toward, type Routes } from '../../sim/bots/routes.ts'

// Line up with the bridge before leaving its landing. The slot on the
// east side of the central screen drops into the lower navigation mesh.
function upperExit({ x, z }: Point) {
  const side = Math.sign(z)
  if (Math.abs(x) > 7.2) {
    const tower = Math.sign(x)
    if (Math.abs(x) > 14 && Math.abs(z - tower) > 1) return pt(16.6 * tower, 0, tower)
    return pt(4.5 * tower, 0, tower)
  }
  if (Math.abs(z) > 17 && Math.abs(x) > 1.1) return pt(0, 0, 20 * side)
  if (Math.abs(z) > 5) return pt(0, 0, 3.6 * side)
  if (x < 1.6 && Math.abs(z) < 2.9) return pt(-2.7, 0, 3.6 * (side || 1))
  if (x < 1.6) return pt(2.2, 0, 3.6 * side)
  return pt(2.2, 0, 0)
}

export function crossFrostline(p: Pilot, i: Input, goal: Point, routes: Routes, dt: number) {
  // Do not chase an airborne target straight across the void. Rejoin it
  // at the central drop, keeping aim independent from the travel direction.
  // Spread the eight possible slots around the sword so pilots facing
  // one another can still turn and shoot at close range.
  const angle = (p.id * 3 * Math.PI) / 4
  const groundGoal =
    goal.y > 1 || goal.y < 0 || Math.hypot(goal.x, goal.z) < 3
      ? pt(3 * Math.sin(angle), 0, 3 * Math.cos(angle))
      : goal
  const dest = p.p.y > 1 ? upperExit(p.p) : (routes.waypoint(p, groundGoal, dt) ?? groundGoal)
  const heading = toward(p.p, dest) - i.yaw
  const speed = Math.min(1, gap(p.p, dest) * 2)
  i.forward = Math.cos(heading) * speed
  i.right = Math.sin(heading) * speed
  // Sprint the length of a covered hall. Leave room to brake before a turn or drop.
  i.dash =
    !p.dash &&
    !p.p.y &&
    Math.abs(p.p.x) > 3.8 &&
    Math.abs(p.p.x) < 6.4 &&
    Math.abs(dest.x - p.p.x) < 1.1 &&
    gap(p.p, dest) > 9
  i.fly = p.p.y < 0
  return i
}
