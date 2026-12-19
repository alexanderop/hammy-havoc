import type { Pilot, Point, State } from './arena'
import { RoomMotion } from './roomMotion'
import type { Vehicle } from './vehicles'

// The simulation mutates coordinates in place. Save the last tick's poses,
// keeping object identity so newly spawned actors never inherit an old pose.
type Moving = {
  age?: number
  throwTime?: number
  time?: number
  kind?: string
  attached?: number
  dance?: number
  grapple?: Pilot['grapple']
  nova?: Pilot['nova']
  mech?: Vehicle['mech']
  airframe?: Vehicle['airframe']
  p: Point
  yaw?: number
  ride?: number
  dead?: number
  wait?: number
}
type Pose = Point & {
  countdown: number
  attached: number | undefined
  dance: number
  hookAge?: number | undefined
  swingAge: number | undefined
  mech?: Vehicle['mech']
  airframe?: Vehicle['airframe']
  yaw: number
  ride: number | undefined
  inactive: boolean
}

export class RenderMotion {
  private room = new RoomMotion()
  private previous = new WeakMap<Moving, Pose>()

  private remember(item: Moving, key = item) {
    let pose = this.previous.get(key)
    if (!pose) {
      pose = {
        countdown: 0,
        attached: undefined,
        dance: 0,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        ride: undefined,
        swingAge: undefined,
        inactive: false,
      }
      this.previous.set(key, pose)
    }
    pose.countdown = item.age ?? item.throwTime ?? item.time ?? 0
    pose.attached = item.attached
    pose.dance = item.dance ?? 0
    if (item.mech) pose.mech = { ...item.mech }
    if (item.airframe) pose.airframe = { ...item.airframe }
    pose.hookAge = item.grapple?.age
    pose.swingAge = item.nova?.age
    pose.x = item.p.x
    pose.y = item.p.y
    pose.z = item.p.z
    pose.yaw = item.yaw ?? 0
    pose.ride = item.ride
    pose.inactive = !!(item.dead || item.wait)
  }

  // Keep the live camera and riders paired with the latest vehicle pose.
  captureRoom(before: State, after: State, localId = 0, now = performance.now()) {
    this.room.capture(before, after, localId, now)
    after.vehicles.forEach((v, index) => {
      const old = before.vehicles[index]
      if (old) this.remember(old, v)
    })
    for (const drop of after.drops ?? []) {
      const old = before.drops?.find((item) => item.id === drop.id)
      if (old && old.age <= drop.age) this.remember(old, drop)
    }
    for (const orb of after.orbs) {
      if (orb.kind !== 'pop' && orb.kind !== 'jelly') continue
      const old = before.orbs.find(
        (o) => o.id === orb.id && o.owner === orb.owner && o.kind === orb.kind,
      )
      if (old && old.time >= orb.time) this.remember(old, orb)
    }
    for (const pilot of after.players) {
      const old = before.players[pilot.id]
      if (
        old &&
        old.seat === pilot.seat &&
        old.bot === pilot.bot &&
        old.name === pilot.name &&
        pilot.warp <= old.warp
      )
        this.remember(old, pilot)
    }
  }

  sampleRoom(state: State, now: number): State {
    return this.sample(state, this.room.localAlpha(now), now)
  }

  capture(state: State) {
    if (state.chomp) this.remember(state.chomp)
    for (const player of state.players) this.remember(player)
    for (const vehicle of state.vehicles) this.remember(vehicle)
    for (const orb of state.orbs) this.remember(orb)
    for (const drop of state.drops ?? []) this.remember(drop)
  }

  private blend<T extends Moving>(item: T, alpha: number): T {
    const from = this.previous.get(item)
    if (!from || from.inactive || item.dead || item.wait || item.ride !== from.ride) return item
    const grenade = item.kind === 'pop' || item.kind === 'jelly'
    if (grenade && item.attached !== from.attached) return item
    const dx = item.p.x - from.x,
      dy = item.p.y - from.y,
      dz = item.p.z - from.z
    // Teleports and respawns should appear immediately.
    const distance = dx * dx + dy * dy + dz * dz
    if (
      distance > (item.mech || (item.ride !== undefined && item.ride >= 0) ? 25 : 4) ||
      (!item.mech &&
        !item.airframe &&
        !item.nova &&
        !item.dance &&
        !item.throwTime &&
        !item.grapple &&
        !distance &&
        (item.yaw ?? 0) === from.yaw)
    )
      return item
    const p = { x: from.x + dx * alpha, y: from.y + dy * alpha, z: from.z + dz * alpha }
    if (item.yaw === undefined) {
      if (item.age !== undefined)
        return { ...item, p, age: from.countdown + (item.age - from.countdown) * alpha }
      if (grenade && item.time !== undefined)
        return { ...item, p, time: from.countdown + (item.time - from.countdown) * alpha }
      return { ...item, p }
    }
    const turn = item.yaw - from.yaw
    const yaw = from.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * alpha
    if (item.grapple && from.hookAge !== undefined && from.hookAge <= item.grapple.age) {
      const age = Math.max(
        item.grapple.released,
        from.hookAge + (item.grapple.age - from.hookAge) * alpha,
      )
      return { ...item, p, yaw, grapple: { ...item.grapple, age } }
    }
    if (item.throwTime && item.throwTime <= from.countdown && !item.nova) {
      const throwTime = from.countdown + (item.throwTime - from.countdown) * alpha
      return { ...item, p, yaw, throwTime }
    }
    if (item.dance && from.dance && from.dance <= item.dance)
      return { ...item, p, yaw, dance: from.dance + (item.dance - from.dance) * alpha }
    if (item.nova && from.swingAge !== undefined && from.swingAge <= item.nova.age) {
      // Keep the hand and blade on the same timeline as the approaching body.
      const age = from.swingAge + (item.nova.age - from.swingAge) * alpha
      return { ...item, p, yaw, nova: { ...item.nova, age } }
    }
    if (item.mech && from.mech) {
      const mech = { ...item.mech }
      for (const key of ['wings', 'stride', 'clearance', 'landed', 'windup', 'swing'] as const) {
        if ((key === 'swing' || key === 'landed' || key === 'windup') && mech[key] > from.mech[key])
          continue
        mech[key] = from.mech[key] + (mech[key] - from.mech[key]) * alpha
      }
      return { ...item, p, yaw, mech }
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

  sample(state: State, alpha: number, roomTime?: number): State {
    return {
      ...state,
      ...(state.chomp && { chomp: this.blend(state.chomp, alpha) }),
      players: state.players.map((p) => {
        if (roomTime === undefined) return this.blend(p, alpha)
        return this.room.sample(p, roomTime) ?? this.blend(p, alpha)
      }),
      vehicles: state.vehicles.map((v) => this.blend(v, alpha)),
      orbs: state.orbs.map((o) => this.blend(o, alpha)),
      ...(state.drops?.length && { drops: state.drops.map((item) => this.blend(item, alpha)) }),
    }
  }
}
