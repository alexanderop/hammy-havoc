import { clamp, type Pilot } from './arena'
import { rangerFit } from './rangerFit'
import type { Motion } from './motion'

const { PI, sin, cos, abs } = Math
const wrap = (angle: number) => Math.atan2(sin(angle), cos(angle))
function smooth(value: number) {
  const x = clamp(value, 0, 1)
  return x * x * (3 - 2 * x)
}

// A planted foot belongs to the floor, even if the player steers or looks
// around. The arc takes over again as the toes leave the ground.
class Plant {
  private locked = false
  private x = 0
  private z = 0
  private yaw = 0
  private dx = 0
  private dz = 0
  private turn = 0

  place(
    p: Pilot,
    heading: number,
    x: number,
    z: number,
    yaw: number,
    contact: boolean,
    release: number,
  ) {
    const c = cos(heading),
      s = sin(heading)
    if (contact && this.locked) {
      const dx = this.x - p.p.x,
        dz = this.z - p.p.z
      const shiftX = c * dx + s * dz - x,
        shiftZ = c * dz - s * dx - z
      // Only correct small discrepancies. A cut or a shove can leave the
      // old footprint out of reach, in which case the boot needs to release.
      if (
        Math.hypot(shiftX, shiftZ) < 0.16 &&
        abs(x + shiftX) < 0.775 &&
        (x + shiftX) * Math.sign(x) > 0.135
      ) {
        this.dx = shiftX
        this.dz = shiftZ
        this.turn = wrap(this.yaw + heading - yaw)
        return { x: x + this.dx, z: z + this.dz, yaw: yaw + this.turn }
      }
    }
    // Fade the last correction through toe-off so the first frame of the
    // swing connects to the actual print, even when changing direction.
    this.dx *= release
    this.dz *= release
    this.turn *= release
    x += this.dx
    z += this.dz
    yaw += this.turn
    this.locked = contact
    if (contact) {
      this.x = p.p.x + c * x - s * z
      this.z = p.p.z + s * x + c * z
      this.yaw = yaw - heading
    }
    return { x, z, yaw }
  }
}

export class Footwork {
  private left = 0
  private right = 0
  private pivot = 0
  private side = 0
  private start = 0
  private target = 0
  private release = 0
  private stopping = 1
  private moving = false
  private reach = 0
  private support = 0
  private last: { x: number; y: number; z: number; pitch: number; yaw: number }[] = []
  private plants = [new Plant(), new Plant()]
  private tempo = 1
  private initialized = false
  across = 0
  ahead = 0
  phase = 0
  jog = 0
  weight = 0
  gait = 0
  load = 0
  twist = 0

  advance(m: Motion, p: Pilot, speed: number, dt: number, reset: boolean) {
    if (!this.initialized) {
      // A stable lead foot and cadence per pilot keep a squad out of lockstep.
      this.phase = (p.id * 2.4) % (2 * PI)
      this.tempo = 1 + 0.038 * sin(4.1 * p.id)
      this.initialized = true
    }
    const { x, z } = p.v
    const run = Math.min(11.6, speed)
    // A lateral shuffle covers less distance between footfalls. Shorten the
    // step and quicken the cadence so the inside foot can clear the other.
    const sideSpeed = cos(m.yaw) * x + sin(m.yaw) * z
    const shuffle = abs(sideSpeed) / Math.max(speed, 1.25)
    const running = smooth((run - 2.65) / 3.4) * (1 - m.crouch)
    const rate =
      Math.min(run * 5, 3.68 + 1.17 * run, 6.35 + 0.59 * run) *
      this.tempo *
      (1 + 0.32 * m.crouch) *
      (1 + (0.27 + 0.2 * (1 - running)) * shuffle)
    if (!p.jet && !p.v.y && !p.slideTime) this.phase = (this.phase + rate * dt) % (2 * PI)
    if (speed >= 1.15 || reset || m.air > 0.05 || p.jet) {
      this.moving = speed >= 1.15 && !p.jet && m.air < 0.05
      // If the player immediately reverses, blend back into the new stride.
      this.stopping = reset || m.air > 0.05 ? 1 : Math.min(1, this.stopping + dt * 6.25)
    } else if (this.moving) {
      this.moving = false
      this.stopping = 0
    } else this.stopping = Math.min(1, this.stopping + dt * 3.9)
    const factor = 1 - Math.exp(-19 * dt)
    this.release = Math.exp(-32 * dt)
    const scale = Math.max(speed, 1.25)
    this.across += (sideSpeed / scale - this.across) * factor
    this.ahead += ((sin(m.yaw) * x - cos(m.yaw) * z) / scale - this.ahead) * factor
    this.jog += (running - this.jog) * factor
    this.weight += (smooth(run / 1.75) - this.weight) * (1 - Math.exp(-13 * dt))
    const lateral = abs(this.across)
    // Keep at least one boot down in a crouch. Limit how far the heel can
    // travel instead of letting a sprint or shove straighten the low leg.
    const reach = run / Math.max(rate, 4)
    const lowReach = Math.min(reach, 0.335 - 0.12 * lateral)
    this.reach += (reach + (lowReach - reach) * m.crouch - this.reach) * factor
    const support = Math.min(
      1.76 - this.jog * 0.7,
      (0.636 - 0.043 * this.jog - 0.201 * lateral) / Math.max(this.reach, 0.1),
    )
    this.support = support + (PI / 2 - support) * m.crouch
    this.gait = this.weight * (1 - m.air) * (1 - m.dash) * (1 - m.slide)
    this.load = cos(this.phase - 0.12) * this.gait
    this.twist = -sin(this.phase + 0.12) * this.ahead * (0.145 + 0.065 * this.jog) * this.gait
    if (reset || speed > 1 || m.air > 0.15) {
      this.left = this.right = m.yaw
      this.side = this.pivot = 0
      return
    }
    const l = wrap(m.yaw - this.left),
      r = wrap(m.yaw - this.right)
    if (!this.side && Math.max(abs(l), abs(r)) > 0.43) {
      this.side = abs(l) === abs(r) ? Math.sign(r) : abs(l) > abs(r) ? -1 : 1
      this.start = this.side < 0 ? this.left : this.right
      this.target = this.start + wrap(m.yaw - this.start)
    }
    if (this.side) {
      this.pivot = Math.min(1, this.pivot + dt * 7.5)
      const yaw = this.start + (this.target - this.start) * smooth(this.pivot)
      if (this.side < 0) this.left = yaw
      else this.right = yaw
      if (this.pivot === 1) this.side = this.pivot = 0
    }
  }

  boot(m: Motion, p: Pilot, k: number, impact: number, showcase: boolean) {
    const { air, dash, sprint, crouch, slide } = m
    const { jog, support, across, ahead, gait } = this
    const lateral = abs(across)
    const phase = wrap(this.phase + (k < 0 ? PI : 0))
    const stance = abs(phase) <= support
    const s = stance ? 0 : ((phase < 0 ? phase + 2 * PI : phase) - support) / (2 * (PI - support))
    // Push off behind the hip, fold the knee early, then unfold in front
    // before contact. Backpedalling reverses the heel and toe sequence.
    const forward = ahead >= 0
    const swing = stance || forward ? s : 1 - s
    const drive = (1 - lateral) * jog
    const recovery = sin(PI * swing) ** 2
    const reach = this.reach * support
    const travel = stance
      ? -phase * this.reach
      : reach * (2 * smooth((s - 0.14) / 0.76) - 1) -
        (forward ? 1 : -1) * (0.055 + 0.18 * drive) * sin(2 * PI * swing)
    // The leg folds farther behind on recovery than it extends in front.
    // Keep the landing foot under the weight of the moving torso.
    const sweep = travel - ahead * (0.036 + 0.02 * jog + 0.105 * drive * recovery - 0.16 * crouch)
    const toe = stance
      ? smooth(((forward ? phase : -phase) / support - 0.64) / 0.36)
      : 1 - smooth((swing - 0.16) / 0.52)
    const heel = stance
      ? smooth((-(forward ? phase : -phase) / support - 0.76) / 0.24)
      : smooth((swing - 0.63) / 0.28)
    const lead = k > 0
    // The front foot bears the weight while the rear boot rolls onto its toe.
    const kneel = lead ? crouch * smooth(1 - this.weight) * (1 - air) * (1 - dash) : 0
    const pitch =
      (heel * (0.225 - 0.12 * jog) - toe * (0.49 + 0.26 * jog) - recovery * (0.23 + 0.47 * jog)) *
        abs(ahead) *
        gait *
        (1 - 0.68 * crouch) -
      1.06 * kneel
    // Rotate around the heel or toe touching the floor, not the ankle.
    const edge = pitch > 0 ? 0.151 : -0.249
    const rollHeight = edge * sin(pitch) + rangerFit.ankle * (cos(pitch) - 1)
    const rollZ = edge * (1 - cos(pitch)) + rangerFit.ankle * sin(pitch)
    const clearance =
      (recovery * (0.086 + 0.147 * drive + 0.079 * lateral + 0.039 * sprint) +
        drive * sin(PI * swing) * (0.206 + 0.018 * cos(PI * swing))) *
      gait *
      (1 - 0.5 * crouch)
    const tuck = air * (0.78 + 0.22 * Math.tanh(m.lastY / 5)) * (1 - 0.6 * crouch)
    const offset = clamp(wrap(m.yaw - (lead ? this.right : this.left)), -0.75, 0.75)
    const pivot = this.side === k ? 0.13 * sin(this.pivot * PI) : 0
    const width =
      0.276 +
      0.024 * sin(p.id * 2.8) * (1 - gait) +
      0.089 * lateral +
      0.06 * crouch * gait +
      0.06 * impact -
      0.125 * abs(ahead) * gait * (1 - crouch)
    const x = k * Math.max(0.13 + 0.05 * lateral, width + k * sweep * across * gait)
    const z =
      0.72 * kneel +
      k * (0.145 * (1 - gait) + 0.155 * lateral * (1 - 0.65 * crouch)) -
      sweep * ahead * gait +
      (lead ? -0.38 : 0.43) * tuck +
      (lead ? -0.42 : 0.48) * dash
    const yaw = offset - k * (0.18 - 0.13 * gait) - 0.4 * across * (1 - 0.6 * crouch) + 0.18 * kneel
    const index = lead ? 1 : 0
    const plant = this.plants[index]
    const lock = stance && !showcase && gait > 0.95 && !p.v.y && !p.jet && p.ride < 0
    const ground = plant.place(
      p,
      m.yaw,
      x * cos(offset) + z * sin(offset),
      z * cos(offset) - x * sin(offset),
      yaw,
      lock,
      this.release,
    )
    const boot = {
      x: ground.x + sin(ground.yaw) * rollZ,
      z: ground.z + cos(ground.yaw) * rollZ,
      yaw: ground.yaw,
      y:
        rangerFit.ankle +
        rollHeight +
        0.065 * sin(PI * kneel) +
        clearance +
        (lead ? 0.48 : 0.255) * tuck +
        (lead ? 0.018 : 0.18) * dash +
        pivot,
      pitch: pitch - (lead ? 0.17 : 0.91) * tuck - (lead ? 0 : 0.64) * dash,
    }
    // Finish the airborne step first. The loaded leg then takes a short
    // adjustment step, instead of sliding both boots back to neutral.
    const from = this.last[index]
    if (this.stopping === 1 || !from || !this.last[1 - index]) this.last[index] = boot
    else {
      const first = from.y > this.last[1 - index].y || (from.y === this.last[1 - index].y && lead)
      const u = smooth(first ? this.stopping / 0.56 : (this.stopping - 0.51) / 0.49)
      const lift = Math.min(0.081, Math.hypot(boot.x - from.x, boot.z - from.z) * 0.36)
      boot.x = from.x + (boot.x - from.x) * u
      boot.z = from.z + (boot.z - from.z) * u
      boot.y = from.y + (boot.y - from.y) * u + lift * sin(PI * u)
      boot.pitch = from.pitch + (boot.pitch - from.pitch) * u
      boot.yaw = from.yaw + wrap(boot.yaw - from.yaw) * u
    }
    if (slide) {
      // Skim on the lead heel with the other leg pulled in beside it.
      boot.x += (k * 0.29 - boot.x) * slide
      boot.z += ((lead ? -1.11 : -0.58) - boot.z) * slide
      const heelPitch = lead ? 0.65 : 0
      const ankle = rangerFit.ankle * cos(heelPitch) + 0.151 * sin(heelPitch)
      boot.pitch += (heelPitch - boot.pitch) * slide
      boot.y += (ankle - boot.y) * slide
      boot.yaw += (-k * 0.18 - boot.yaw) * slide
    }
    return boot
  }
}
