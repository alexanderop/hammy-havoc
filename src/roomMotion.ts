import { clamp, pt, type Pilot, type State } from './arena'
import { simulationHz } from './performance'

const interval = 2000 / simulationHz
// One packet of travel plus half a packet of slack for uneven delivery.
const delay = interval * 1.5
type Frame = { at: number; pilot: Pilot }

function continuous(a: Pilot, b: Pilot) {
  return (
    !a.dead &&
    !b.dead &&
    a.ride < 0 &&
    b.ride < 0 &&
    a.name === b.name &&
    a.bot === b.bot &&
    a.skin === b.skin &&
    b.warp <= a.warp &&
    (b.p.x - a.p.x) ** 2 + (b.p.y - a.p.y) ** 2 + (b.p.z - a.p.z) ** 2 <= 4
  )
}

// Hermite tangents follow velocity through corners. Limit them to the
// segment so braking at cover cannot carry a pilot through the wall.
function travel(a: number, b: number, u: number, v: number, seconds: number, t: number) {
  const d = b - a
  if (!d) return a
  const start = clamp((u * seconds) / d, 0, 2)
  const end = clamp((v * seconds) / d, 0, 2)
  return a + d * t * (t * (3 - 2 * t) + (1 - t) * ((1 - t) * start - t * end))
}

function pose(latest: Pilot, from: Frame, to: Frame, at: number): Pilot {
  const a = from.pilot,
    b = to.pilot
  const duration = to.at - from.at
  const t = clamp((at - from.at) / duration, 0, 1)
  const turn = b.yaw - a.yaw
  const p = pt(),
    v = pt()
  for (const axis of ['x', 'y', 'z'] as const) {
    p[axis] = travel(a.p[axis], b.p[axis], a.v[axis], b.v[axis], duration / 1000, t)
    v[axis] = a.v[axis] + (b.v[axis] - a.v[axis]) * t
  }
  // Preserve the impact speed until the boots actually touch down.
  if (!b.v.y && a.v.y < 0 && t < 1) v.y = a.v.y
  const result = {
    ...latest,
    p,
    v,
    yaw: a.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * t,
    pitch: a.pitch + (b.pitch - a.pitch) * t,
    sprint: b.sprint,
    jet: b.jet,
    dash: b.dash,
  }
  // Start on the buffered timeline, so entering the pose cannot rewind
  // once the first two dancing samples arrive. Interrupt immediately.
  if (latest.dance)
    result.dance =
      a.dance <= b.dance && b.dance <= latest.dance ? a.dance + (b.dance - a.dance) * t : 0
  // Countdown animations may tick between packets, but never blend across
  // a new action, cancellation or equipment change.
  if (
    a.slot === b.slot &&
    b.slot === latest.slot &&
    a.slots[a.slot].kind === latest.slots[latest.slot].kind
  ) {
    for (const key of ['reload', 'meleeTime', 'throwTime', 'cool', 'swapTime'] as const) {
      if (latest[key] > 0 && latest[key] <= b[key] && b[key] <= a[key])
        result[key] = a[key] + (b[key] - a[key]) * t
    }
  }
  const backup = 1 - latest.slot
  if (
    latest.dual &&
    a.dual &&
    b.dual &&
    a.slot === latest.slot &&
    b.slot === latest.slot &&
    a.slots[backup].kind === latest.slots[backup].kind &&
    b.slots[backup].kind === latest.slots[backup].kind
  ) {
    result.offhand = { ...latest.offhand }
    for (const key of ['reload', 'cool'] as const) {
      const start = a.offhand[key],
        end = b.offhand[key],
        current = latest.offhand[key]
      if (current > 0 && current <= end && end <= start)
        result.offhand[key] = start + (end - start) * t
    }
  }
  if (
    latest.grapple &&
    a.grapple &&
    b.grapple &&
    a.grapple.age <= b.grapple.age &&
    b.grapple.age <= latest.grapple.age
  ) {
    const age = Math.max(
      latest.grapple.released,
      a.grapple.age + (b.grapple.age - a.grapple.age) * t,
    )
    result.grapple = { ...latest.grapple, age }
  }
  if (latest.nova && a.nova && b.nova && a.nova.age <= b.nova.age && b.nova.age <= latest.nova.age)
    result.nova = { ...latest.nova, age: a.nova.age + (b.nova.age - a.nova.age) * t }
  return result
}

export class RoomMotion {
  private tracks: Frame[][] = []
  private received = 0
  private clock = 0
  private offset = Number.NaN
  private played = -Infinity

  capture(before: State, after: State, localId: number, now: number) {
    // The countdown advances with simulation time, even when a broadcast
    // is skipped. Restart at overtime, after a long stall or on a new match.
    const delta = (before.time - after.time) * 1000
    const first = !Number.isFinite(this.offset)
    const reset = first || delta <= 0 || delta > 120 || now - this.received > 200
    this.received = now
    this.clock += reset ? interval : delta
    const offset = now - this.clock
    // Slew through ordinary jitter. A burst queued during scene loading
    // must not leave the playback clock seconds behind the new snapshots.
    const error = offset - this.offset
    this.offset =
      reset || Math.abs(error) > delay ? offset : this.offset + clamp(error * 0.08, -1, 1)

    for (const pilot of after.players) {
      if (pilot.id === localId) continue
      const old = before.players[pilot.id]
      const frames = (this.tracks[pilot.id] ??= [])
      const connected = old && continuous(old, pilot)
      if (reset || !connected) frames.length = 0
      if (pilot.ride >= 0 || pilot.dead) continue
      if (first && connected && delta > 0 && delta <= 120)
        frames.push({ at: this.clock - delta, pilot: old })
      frames.push({ at: this.clock, pilot })
      if (frames.length > 4) frames.shift()
    }
  }

  localAlpha(now: number) {
    return clamp((now - this.received) / interval, 0, 1)
  }

  sample(pilot: Pilot, now: number) {
    const frames = this.tracks[pilot.id]
    if (!frames || frames.length === 0) return undefined
    // A late packet may move the clock estimate back, but must never
    // replay movement the observer has already seen.
    const at = Math.max(this.played, now - this.offset - delay)
    this.played = Math.min(at, this.clock)
    for (let i = 1; i < frames.length; i++) {
      if (at < frames[i].at) return pose(pilot, frames[i - 1], frames[i], at)
    }
    // Once the stream runs dry, hold the last known location and let the
    // stride settle instead of continuing to run in place.
    if (at - this.clock > interval && !pilot.v.y && !pilot.jet)
      return { ...pilot, v: pt(), sprint: false, dash: 0 }
    return pilot
  }
}
