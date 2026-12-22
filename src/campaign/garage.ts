import type { Block, Input, Pilot, State } from '../arena.ts'
import { clearSpot, crew, parked, rides, speedOf, type Vehicle } from '../vehicles.ts'

/** Leaving a buggy this far behind counts as losing it. */
const lost = 30
/** Seconds before a lost one turns up again, and before a stuck one is given up on. */
const patience = { lost: 7, stuck: 2.5 }
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z)

/**
 * Makes sure a mission never depends on where the player left the buggy. A lost, stuck or wrecked
 * one comes back at the parking spot closest to the player.
 */
export class Garage {
  private spots
  private alone: number[]
  private wedged: number[]
  constructor(
    private state: State,
    private blocks: Block[],
  ) {
    this.spots = state.vehicles.map(({ home, face }) => ({ home, face }))
    this.alone = state.vehicles.map(() => 0)
    this.wedged = state.vehicles.map(() => 0)
  }

  tick(inputs: readonly Input[], dt: number) {
    const [player] = this.state.players
    for (const [index, v] of this.state.vehicles.entries()) {
      if (v.wait) {
        // The usual respawn finds a wreck at its home, so move the home along.
        const spot = this.closest(v, index, player)
        if (spot) Object.assign(v, spot)
        this.alone[index] = this.wedged[index] = 0
        continue
      }
      const driver = crew(this.state, index, 'driver')
      if (driver) {
        this.alone[index] = 0
        const pushing = Math.abs(inputs[driver.id].forward) > 0.3
        this.wedged[index] = pushing && speedOf(v) < 0.6 ? this.wedged[index] + dt : 0
        if (this.wedged[index] <= patience.stuck) continue
        this.state.feed = 'Stuck? Get out and walk. The buggy will find you.'
        this.state.feedTime = 1
        continue
      }
      const stuck = this.wedged[index] > patience.stuck
      const away = apart(v.p, player.p)
      if (away < (stuck ? 7 : lost) || player.dead) this.alone[index] = 0
      else if ((this.alone[index] += dt) > patience.lost) this.recall(index)
    }
  }

  /** After a fall every empty buggy waits next to the checkpoint again. */
  regroup() {
    for (const [index, v] of this.state.vehicles.entries())
      if (!crew(this.state, index, 'driver') && !v.wait) this.recall(index)
  }

  private closest(v: Vehicle, index: number, player: Pilot) {
    const { radius } = rides[v.kind]
    return [...this.spots]
      .sort((a, b) => apart(a.home, player.p) - apart(b.home, player.p))
      .find(({ home }) => clearSpot(home, this.state, this.blocks, radius, index))
  }
  private recall(index: number) {
    const v = this.state.vehicles[index]
    const spot = this.closest(v, index, this.state.players[0])
    this.alone[index] = this.wedged[index] = 0
    if (spot) Object.assign(v, parked(v.kind, spot.home, spot.face))
  }
}
