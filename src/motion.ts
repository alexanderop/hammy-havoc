import { breakDuration, charging, flashDuration, shieldPercent } from './vitals'
import { animateRanger } from './rangerMotion'
import { rushing } from './starfall'
import { clamp, type Pilot } from './arena'
import { novaMotion } from './novaMotion'
import { bashMotion } from './gearMotion'
import { bash, gear } from './equipment'
import type { hamster } from './hamster'

const approach = (a: number, b: number, rate: number, dt: number) =>
  b + (a - b) * Math.exp(-rate * dt)
const unit = (x: number) => clamp(x, 0, 1)
const angle = (x: number) => Math.atan2(Math.sin(x), Math.cos(x))
const { sin, cos, PI } = Math

// On-foot camera movement uses the current simulation sample, independently of
// the hidden third-person rig. Neither sway nor a footfall changes aim.
export class DeckMotion {
  private lastHeight = Number.NaN
  private lastVertical = 0
  private stairs = 0
  private compression = 0
  phase = 0
  stride = 0
  sprint = 0
  takeoff = false
  lean = 0
  slide = 0
  lift = 0
  landing = 0
  impact = 0
  footstep = false
  offset = 0
  fovBoost = 0
  advance(p: Pilot, dt: number, yaw: number) {
    const grounded = !p.jet && p.v.y === 0
    const speed = p.dead || p.ride >= 0 ? 0 : Math.hypot(p.v.x, p.v.z)
    const fresh = !Number.isFinite(this.lastHeight) || !!p.dead || p.ride >= 0
    const change = fresh ? 0 : p.p.y - this.lastHeight
    const lateral = p.dead ? 0 : cos(yaw) * p.v.x + sin(yaw) * p.v.z
    const sliding = grounded && rushing(p) && speed > 10
    this.takeoff = !fresh && p.jumpTime > 0 && p.v.y > 0 && this.lastVertical <= 0
    this.sprint = approach(this.sprint, Number(p.sprint && grounded && speed > 8), 11, dt)
    this.fovBoost = p.zoom ? 0 : unit((speed - 8.7) / 21) * 9 + 3.2 * this.sprint + (p.jet ? 3 : 0)
    this.slide = approach(this.slide, Number(sliding), sliding ? 24 : 11, dt)
    this.lean = approach(this.lean, clamp(lateral / 8.7, -1, 1), 14, dt)
    this.lift = approach(this.lift, clamp(p.v.y / 12, -1, 1), 10, dt)

    // Smooth only stair risers, never trails of motion after a teleport.
    if (grounded && this.lastVertical === 0 && Math.abs(change) < 0.75)
      this.stairs = clamp(this.stairs - change, -0.32, 0.32)
    else this.stairs = 0
    this.stairs *= Math.exp(-dt * 23)
    this.landing = grounded && !fresh ? unit((-this.lastVertical - 3) / 13) : 0
    this.compression = Math.max(this.landing, this.compression * Math.exp(-dt * 12))
    this.impact = approach(this.impact, this.compression, 23, dt)
    this.lastHeight = p.dead || p.ride >= 0 ? Number.NaN : p.p.y
    this.lastVertical = p.v.y
    const run = grounded && !sliding ? unit(speed / 8.7) : 0
    this.stride = approach(this.stride, run, 19, dt)
    const next = this.phase + dt * run * (10.1 + 2.8 * this.sprint)
    this.footstep = Math.floor(next / PI) !== Math.floor(this.phase / PI) && !this.landing
    this.phase = next % (2 * PI)
    this.offset =
      this.stairs -
      0.13 * this.impact -
      0.061 * this.slide -
      cos(this.phase * 2) * (0.012 + 0.009 * this.sprint) * this.stride -
      0.032 * this.lift
  }
}

// Presentation state belongs to the rig. The match simulation remains authoritative.
export class Motion {
  phase = 0
  speed = 0
  stride = 0
  air = 0
  forward = 0
  right = 0
  lastY = 0
  yaw = Number.NaN
  turn = 0
  landing = 0
  dash = 0
  sprint = 0
  previousHitAge = 0
  flinch = 0
  bounce = 0
  velocity = 0
  ignition = 0
  twoHanded = 1
  previousDead = false
  spawn = 0
  advance(p: Pilot, dt: number, yaw: number) {
    const fresh = !Number.isFinite(this.yaw) || (this.previousDead && !p.dead)
    if (fresh) {
      this.yaw = yaw
      this.lastY = 0
      this.turn = this.bounce = this.velocity = 0
      this.spawn = this.previousDead ? 1 : 0
    }
    const item = p.slots[p.slot].kind
    const support = Number(item !== 'sword' && item !== 'pistol')
    this.twoHanded = fresh ? support : approach(this.twoHanded, support, 16, dt)
    this.previousDead = !!p.dead
    this.spawn = Math.max(0, this.spawn - dt * 3)
    const speed = Math.hypot(p.v.x, p.v.z)
    const running = unit(speed / 7)
    const inFlight = p.jet || p.v.y !== 0
    this.sprint = approach(this.sprint, Number(p.sprint && !inFlight && speed > 8), 11, dt)
    this.air = approach(this.air, Number(inFlight), 14, dt)
    this.speed = approach(this.speed, running, 11, dt)
    this.stride = this.speed * (1 - this.air)
    if (!inFlight) this.phase = (this.phase + Math.min(11.6, speed) * dt * 1.16) % (2 * PI)
    this.dash = approach(this.dash, Number(p.dash > 2.02), p.dash > 2.02 ? 29 : 12, dt)
    this.ignition = approach(this.ignition, Number(p.jet || p.dash > 2.02), 24, dt)
    this.forward = approach(
      this.forward,
      clamp((sin(yaw) * p.v.x - cos(yaw) * p.v.z) / 7, -1, 1),
      12,
      dt,
    )
    this.right = approach(
      this.right,
      clamp((cos(yaw) * p.v.x + sin(yaw) * p.v.z) / 7, -1, 1),
      12,
      dt,
    )
    this.yaw += angle(yaw - this.yaw) * (1 - Math.exp(-17 * dt))
    this.turn = approach(this.turn, clamp(angle(yaw - this.yaw), -0.6, 0.6), 13, dt)
    this.landing = Math.max(0, this.landing - dt * 3.35)
    if (!inFlight && this.lastY < -2) this.landing = unit(-this.lastY / 12)
    this.flinch = Math.max(0, this.flinch - dt * 5.2)
    if (!fresh && p.sinceHit < this.previousHitAge && p.sinceHit < flashDuration) this.flinch = 1
    this.previousHitAge = p.sinceHit
    // Secondary suspension responds to changes of vertical speed and settles
    // with fixed substeps so the spring remains stable on slow frames.
    this.velocity += clamp((p.v.y - this.lastY) * 0.27, -5, 5)
    this.lastY = p.v.y
    let left = Math.min(dt, 0.1)
    while (left > 0) {
      const h = Math.min(left, 1 / 120)
      this.velocity -= (this.bounce * 170 + this.velocity * 12) * h
      this.bounce += this.velocity * h
      left -= h
    }
  }
}

export function animate(
  rig: ReturnType<typeof hamster>,
  m: Motion,
  p: Pilot,
  dt: number,
  clock: number,
  yaw = p.yaw,
  showcase = false,
) {
  m.advance(p, dt, yaw)
  const { body, bubble, group } = rig
  const t = clock + p.id * 1.71
  const { phase, stride, air, landing, dash, forward, right, turn, flinch } = m
  const step = sin(phase)
  const impact = sin(PI * landing) * landing
  const hit = sin(flinch * PI)
  const dead = p.dead ? unit((2.7 - p.dead) / 0.42) : 0
  const active = p.slots[p.slot].kind
  const sword = active === 'sword'
  const punch = bashMotion(active, p.meleeTime)
  const nova = sword ? novaMotion(p.nova) : undefined
  const melee = punch.swing + (nova ? nova.cut - 0.45 * nova.coil : 0)
  const toss = sin(PI * unit((p.throwTime - 0.58) / 0.47))
  const reload = p.reload ? sin((p.reload * PI) / gear[active].reload) : 0
  const recoil =
    sword || p.meleeTime > bash.duration - bash.recover
      ? 0
      : unit((p.cool - gear[active].delay + 0.135) / 0.135)
  const idle = 1 - m.speed
  const sway = idle * (0.032 * sin(t * 1.63) + 0.014 * sin(t * 3.81))
  const tilt = 0.066 * step * stride
  const size = 1 - dead * dead + sin(m.spawn * PI) * 0.086
  group.scale.setScalar(Math.max(0.001, size))
  group.rotation.set(-dead * 1.33, -m.yaw + dead * 3.4, dead * 0.56)
  group.position.y += 1.28 * sin(dead * PI)
  body.position.x = 0.051 * stride * step + 0.019 * right
  body.rotation.set(
    -0.139 * forward -
      0.14 * dash -
      0.115 * m.sprint -
      0.12 * air * forward +
      0.116 * hit +
      0.055 * recoil -
      0.081 * impact,
    0.102 * step * stride - 0.27 * turn - 0.54 * melee + 0.29 * toss,
    tilt - 0.164 * right - 0.226 * turn + sway - 0.08 * hit,
  )
  const restoring = charging(p)
  const flare = p.shield > 0 ? unit(1 - p.sinceHit / flashDuration) : 0
  const fracture = p.broken / breakDuration
  bubble.visible = !p.dead && !!(p.immune || flare || fracture || restoring)
  const uniforms = rig.bubbleUniforms
  uniforms.tint.value.set(fracture ? '#ff8b38' : restoring ? '#49ffd8' : '#72faff')
  uniforms.strength.value = p.immune
    ? 0.41
    : restoring
      ? 0.33
      : fracture
        ? 0.96 * fracture
        : 0.86 * flare
  uniforms.fracture.value = fracture
  uniforms.sweep.value = restoring ? shieldPercent(p) / 100 : -1
  bubble.scale.set(0.87, 1.115, 0.87).multiplyScalar(1 + fracture * (1 - fracture) * 0.74)
  animateRanger(rig, m, p, t, showcase, { punch, nova, toss, reload, recoil })
}
