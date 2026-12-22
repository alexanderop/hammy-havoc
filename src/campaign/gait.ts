import * as T from 'three'
import type { Point } from '../arena'
import type { Gait } from './stances'

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const unit = (n: number) => Math.min(1, Math.max(0, n))
const smooth = (n: number) => unit(n) ** 2 * (3 - 2 * unit(n))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

type Foot = {
  /** World position and heading. A planted foot never moves. */
  at: T.Vector3
  yaw: number
  from: T.Vector3
  fromYaw: number
  /** Seconds left in the air, or zero on the ground. */
  air: number
  span: number
  /** Progress of the current swing. */
  swing: number
  lift: number
  /** Settling steps ignore the stride clock. */
  settling: boolean
}
export type Footfall = { at: T.Vector3; weight: number }
type Body = {
  p: Point
  v: Point
  /** The way the knees and toes should point. */
  yaw: number
  /** Sideways and rearward rest position of each foot. */
  width: number
  split: number
  gait: Gait
}

const start = new T.Vector3()
const lead = new T.Vector3()
const slack = 0.17
const twistSlack = 0.5
const settle = 0.24
const jump = 3

// Feet are pinned to the ground and only move by stepping. Each one flies to
// where the body will be in the middle of its next stance, so starts, stops,
// turns and strafes all come out as real footsteps with no sliding.
export class Feet {
  /** Position in whole strides. The left foot lands at zero. */
  phase = 0
  /** How much of the walk is showing, from standing to striding. */
  active = 0
  readonly feet: Foot[]
  readonly landed: Footfall[] = []
  private before = new T.Vector3()
  constructor(body: Body) {
    this.feet = [0, 1].map(() => ({
      at: new T.Vector3(),
      yaw: body.yaw,
      from: new T.Vector3(),
      fromYaw: body.yaw,
      air: 0,
      span: 1,
      swing: 0,
      lift: 0,
      settling: false,
    }))
    this.plant(body)
  }

  private home(out: T.Vector3, body: Body, index: number) {
    const side = index ? 1 : -1
    const { yaw, width, split, p } = body
    // Standing still, the gun-side foot rests behind the other one.
    const back = side * split * (1 - this.active)
    return out.set(
      p.x + Math.cos(yaw) * side * width - Math.sin(yaw) * back,
      p.y,
      p.z + Math.sin(yaw) * side * width + Math.cos(yaw) * back,
    )
  }

  /** Put both feet straight under the body, for spawns, teleports and landings. */
  plant(body: Body) {
    for (const [index, foot] of this.feet.entries()) {
      this.home(foot.at, body, index)
      foot.yaw = body.yaw
      foot.air = foot.swing = foot.lift = 0
      foot.settling = false
    }
    this.before.set(body.p.x, body.p.y, body.p.z)
  }

  private launch(foot: Foot, span: number, settling: boolean) {
    foot.from.copy(foot.at)
    foot.fromYaw = foot.yaw
    foot.air = foot.span = Math.max(0.08, span)
    foot.settling = settling
  }

  private fly(foot: Foot, index: number, body: Body, stance: number, dt: number) {
    foot.air = Math.max(0, foot.air - dt)
    foot.swing = 1 - foot.air / foot.span
    // Aim ahead by the rest of the flight plus half of the coming stance.
    const ahead = foot.settling ? foot.air : foot.air + stance / 2
    this.home(start, body, index)
    lead.set(body.v.x * ahead, 0, body.v.z * ahead)
    start.add(lead)
    const u = smooth(foot.swing)
    foot.at.lerpVectors(foot.from, start, u)
    foot.yaw = foot.fromYaw + wrap(body.yaw - foot.fromYaw) * u
    const height = body.gait.lift * (foot.settling ? 0.55 : mix(0.6, 1, this.active))
    // Rise fast and come down late. A foot that hangs looks light.
    foot.lift = Math.sin(Math.PI * foot.swing ** 0.8) * height
    if (foot.air) return
    foot.lift = foot.swing = 0
    this.landed.push({
      at: foot.at.clone(),
      weight: foot.settling ? 0.3 : mix(0.5, 1, this.active),
    })
  }

  update(body: Body, dt: number) {
    this.landed.length = 0
    const { gait, p, v } = body
    if (Math.hypot(p.x - this.before.x, p.z - this.before.z) > jump) this.plant(body)
    this.before.set(p.x, p.y, p.z)
    const speed = Math.hypot(v.x, v.z)
    const moving = speed > 0.45
    this.active += (unit((speed - 0.2) / 1.1) - this.active) * (1 - Math.exp(-dt * 12))
    const length = gait.step + gait.reach * speed
    const period = moving ? (2 * length) / speed : 1
    const stance = gait.duty * period
    if (moving) this.phase = (this.phase + dt / period) % 1
    for (const [index, foot] of this.feet.entries()) {
      if (foot.air) {
        this.fly(foot, index, body, stance, dt)
        continue
      }
      foot.at.y = p.y
      const cycle = (this.phase + (gait.hop ? 0 : index * 0.5)) % 1
      if (moving) {
        // Lift on the clock, or early when a turn has left the foot behind.
        this.home(start, body, index)
        const behind = foot.at.distanceTo(start)
        if (cycle >= gait.duty || behind > length * gait.duty + 0.45)
          this.launch(foot, Math.max(1 - cycle, (1 - gait.duty) * 0.6) * period, false)
        continue
      }
      const other = this.feet[1 - index]
      if (other.air) continue
      const error = this.home(start, body, index).distanceTo(foot.at)
      const turned = Math.abs(wrap(body.yaw - foot.yaw))
      const rival = this.home(lead, body, 1 - index).distanceTo(other.at)
      // Step with whichever foot is further out of place.
      if ((error > slack && error >= rival) || turned > twistSlack) this.launch(foot, settle, true)
    }
  }
}
