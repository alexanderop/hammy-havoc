import type { Pilot, Point, State } from './arena'
import type { Vehicle } from './vehicles'

// The simulation mutates coordinates in place. Save the last tick's poses,
// keeping object identity so newly spawned actors never inherit an old pose.
type Moving = {
  nova?: Pilot['nova']
  airframe?: Vehicle['airframe']
  p: Point
  yaw?: number
  ride?: number
  dead?: number
  wait?: number
}
type Pose = Point & {
  swingAge: number | undefined
  airframe?: Vehicle['airframe']
  yaw: number
  ride: number | undefined
  inactive: boolean
}

export class RenderMotion {
  private previous = new WeakMap<Moving, Pose>()

  private remember(item: Moving, key = item) {
    let pose = this.previous.get(key)
    if (!pose) {
      pose = { x: 0, y: 0, z: 0, yaw: 0, ride: undefined, swingAge: undefined, inactive: false }
      this.previous.set(key, pose)
    }
    if (item.airframe) pose.airframe = { ...item.airframe }
    pose.swingAge = item.nova?.age
    pose.x = item.p.x
    pose.y = item.p.y
    pose.z = item.p.z
    pose.yaw = item.yaw ?? 0
    pose.ride = item.ride
    pose.inactive = !!(item.dead || item.wait)
  }

  // Room updates replace objects at 30 Hz. Pair the local pilot and aircraft
  // with the preceding snapshot. Seat changes are excluded in blend().
  captureRoom(before: State, after: State, localId?: number) {
    after.vehicles.forEach((v, index) => {
      if (v.airframe && before.vehicles[index]?.airframe) this.remember(before.vehicles[index], v)
    })
    for (const pilot of after.players) {
      const old = before.players[pilot.id]
      if (
        old &&
        (pilot.nova ||
          (pilot.id === localId && pilot.ride < 0) ||
          after.vehicles[pilot.ride]?.airframe)
      )
        this.remember(old, pilot)
    }
  }

  capture(state: State) {
    if (state.chomp) this.remember(state.chomp)
    for (const player of state.players) this.remember(player)
    for (const vehicle of state.vehicles) this.remember(vehicle)
    for (const orb of state.orbs) this.remember(orb)
    if (state.campaign) for (const bolt of state.campaign.bolts) this.remember(bolt)
  }

  private blend<T extends Moving>(item: T, alpha: number): T {
    const from = this.previous.get(item)
    if (!from || from.inactive || item.dead || item.wait || item.ride !== from.ride) return item
    const dx = item.p.x - from.x,
      dy = item.p.y - from.y,
      dz = item.p.z - from.z
    // Teleports and checkpoint resets should appear immediately.
    const distance = dx * dx + dy * dy + dz * dz
    if (distance > 4 || (!item.airframe && !item.nova && !distance && (item.yaw ?? 0) === from.yaw))
      return item
    const p = { x: from.x + dx * alpha, y: from.y + dy * alpha, z: from.z + dz * alpha }
    if (item.yaw === undefined) return { ...item, p }
    const turn = item.yaw - from.yaw
    const yaw = from.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * alpha
    if (item.nova && from.swingAge !== undefined && from.swingAge <= item.nova.age) {
      // Keep the hand and blade on the same timeline as the approaching body.
      const age = from.swingAge + (item.nova.age - from.swingAge) * alpha
      return { ...item, p, yaw, nova: { ...item.nova, age } }
    }
    if (item.airframe && from.airframe) {
      const airframe = { ...item.airframe }
      for (const field of ['turn', 'pitch', 'bank', 'boost', 'clearance'] as const) {
        airframe[field] = from.airframe[field] + (airframe[field] - from.airframe[field]) * alpha
      }
      if (airframe.rollCooldown < from.airframe.rollCooldown) {
        airframe.rollCooldown =
          from.airframe.rollCooldown + (airframe.rollCooldown - from.airframe.rollCooldown) * alpha
      }
      return { ...item, p, yaw, airframe }
    }
    return { ...item, p, yaw }
  }

  sample(state: State, alpha: number): State {
    const campaign = state.campaign
    return {
      ...state,
      ...(state.chomp && { chomp: this.blend(state.chomp, alpha) }),
      players: state.players.map((p) => this.blend(p, alpha)),
      vehicles: state.vehicles.map((v) => this.blend(v, alpha)),
      orbs: state.orbs.map((o) => this.blend(o, alpha)),
      ...(campaign && {
        campaign: {
          ...campaign,
          bolts: campaign.bolts.map((b) => this.blend(b, alpha)),
        },
      }),
    }
  }
}
