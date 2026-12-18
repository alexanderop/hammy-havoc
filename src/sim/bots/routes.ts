import type { Block, Pilot, Point, State } from '../../arena.ts'
import { GroundNavigation } from '../../navigation.ts'
import { terrainRevision } from '../../spatial.ts'

type Position = Pick<Point, 'x' | 'z'>
export const gap = (p: Position, q: Position) => Math.hypot(q.x - p.x, q.z - p.z)
export const toward = (p: Position, q: Position) => Math.atan2(q.x - p.x, p.z - q.z)
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export class Routes {
  private navigation: GroundNavigation
  private plans = new WeakMap<
    Pilot,
    { revision: number; remaining: number; via: Position | undefined; goal: Point }
  >()

  constructor(
    state: State,
    readonly blocks: Block[],
  ) {
    this.navigation = new GroundNavigation(state, blocks)
  }

  forget(p: Pilot) {
    this.plans.delete(p)
  }

  // Moving obstacles need local steering each tick, not a fresh path search.
  waypoint(p: Pilot, goal: Point, dt: number) {
    const plan = this.plans.get(p)
    const revision = terrainRevision(this.blocks)
    if (
      plan &&
      (plan.remaining -= dt) > 0 &&
      plan.revision === revision &&
      gap(plan.goal, goal) < 4 &&
      (!plan.via || gap(p.p, plan.via) >= 0.75)
    )
      return plan.via
    const path = this.navigation.route(p.p, goal)
    const via = path && path.length > 1 ? path[0] : undefined
    this.plans.set(p, { revision, remaining: 0.25, via, goal: { ...goal } })
    return via
  }

  vehicle(p: Pilot, goal: Point, radius: number) {
    return this.navigation.route(p.p, goal, radius)?.[0] ?? goal
  }
}
