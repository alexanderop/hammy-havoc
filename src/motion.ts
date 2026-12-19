import { throwMotion } from './grenadeMotion'
import { breakDuration, charging, flashDuration, shieldPercent } from './vitals'
import { Footwork } from './footwork'
import { animateRanger } from './rangerMotion'
import { clamp, duck, rushing, type Pilot } from './arena'
import { rangerFit } from './rangerFit'
import { novaMotion } from './novaMotion'
import { bashMotion, SwapMotion } from './gearMotion'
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
  private lastYaw = 0
  inertia = 0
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
    this.inertia = fresh
      ? 0
      : clamp((this.inertia + angle(yaw - this.lastYaw) * 2.1) * Math.exp(-dt * 12), -1, 1)
    this.lastYaw = yaw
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
    this.compression = Math.max(this.landing, this.compression * Math.exp(-dt * 10))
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
  victory = -1
  crouch = 0
  slide = 0
  get height() {
    return rangerFit.height - duck * this.crouch
  }
  danceWeight = 0
  danceAge = 0
  feet = new Footwork()
  swap = new SwapMotion()
  get phase() {
    return this.feet.phase
  }
  lead = 0
  ready = 0
  private alert = 0
  private driftX = 0
  private driftZ = 0
  push = 0
  bank = 0
  brake = 0
  private previousSpeed = 0
  private ride = -1
  private warp = 0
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
  dualDraw = 0
  fallHeight = 0
  fallX = 0
  fallZ = 0
  previousDead = false
  spawn = 0
  advance(p: Pilot, dt: number, yaw: number) {
    const fresh =
      !Number.isFinite(this.yaw) ||
      (this.previousDead && !p.dead) ||
      p.ride !== this.ride ||
      p.warp > this.warp
    this.ride = p.ride
    this.warp = p.warp
    const crouching = p.crouched && p.ride < 0
    const sliding = crouching && p.slideTime > 0
    this.crouch = fresh ? Number(crouching) : unit(this.crouch + dt * (crouching ? 10 : -8))
    this.slide = fresh ? Number(sliding) : unit(this.slide + dt * (sliding ? 10 : -8))
    if (fresh) {
      this.yaw = yaw
      this.driftX = p.v.x
      this.driftZ = p.v.z
      this.push = this.bank = this.ready = this.alert = 0
      this.lastY = 0
      this.danceWeight = 0
      this.feet = new Footwork()
      this.previousSpeed = this.brake = this.speed = this.air = this.sprint = 0
      this.dash = this.forward = this.right = this.landing = this.ignition = 0
      this.turn = this.bounce = this.velocity = 0
      this.spawn = this.previousDead ? 1 : 0
    }
    const activeHand =
      p.triggerDown || p.cool > 0 || (p.dual && (p.offhand.triggerDown || p.offhand.cool > 0))
    if (p.dance) {
      this.danceAge = p.dance
      this.danceWeight = Math.min(1, this.danceWeight + dt * 6)
    } else if (this.danceWeight) {
      this.danceWeight =
        p.dead || p.ride >= 0 || activeHand || p.zoom || p.meleeTime || p.throwTime
          ? 0
          : Math.max(0, this.danceWeight - dt * 9)
    }
    this.swap.advance(
      p.slots[p.slot],
      fresh || p.dead || p.ride >= 0 || p.dual ? 0 : p.swapTime,
      dt,
    )
    const item = (this.swap.outgoing ?? p.slots[p.slot]).kind
    const support = Number(!p.dual && item !== 'sword' && item !== 'pistol')
    this.twoHanded = fresh ? support : approach(this.twoHanded, support, 16, dt)
    if (!p.dual || p.dance || p.ride >= 0 || p.dead) this.dualDraw = 0
    else this.dualDraw = fresh || activeHand ? 1 : unit(this.dualDraw + dt * 5)
    if (this.previousDead && !p.dead) this.fallHeight = this.fallX = this.fallZ = 0
    this.previousDead = !!p.dead
    this.spawn = Math.max(0, this.spawn - dt * 3)
    const speed = Math.hypot(p.v.x, p.v.z)
    const running = unit(speed / 7)
    // The torso commits to starts and catches itself on stops and cuts.
    // Velocity relative to the recent average also measures curved turns.
    const ax = (p.v.x - this.driftX) / 6,
      az = (p.v.z - this.driftZ) / 6
    this.driftX = approach(this.driftX, p.v.x, 7, dt)
    this.driftZ = approach(this.driftZ, p.v.z, 7, dt)
    this.push = approach(this.push, clamp(sin(yaw) * ax - cos(yaw) * az, -1, 1), 17, dt)
    this.bank = approach(this.bank, clamp(cos(yaw) * ax + sin(yaw) * az, -1, 1), 17, dt)
    this.alert = activeHand || p.zoom || p.sinceHit < 0.6 ? 0.72 : Math.max(0, this.alert - dt)
    this.ready = approach(this.ready, Number(this.alert > 0 && !p.sprint), this.alert ? 24 : 5, dt)
    const inFlight = p.jet || p.v.y !== 0
    this.sprint = approach(this.sprint, Number(p.sprint && !inFlight && speed > 8), 11, dt)
    this.air = approach(this.air, Number(inFlight), inFlight ? 14 : 32, dt)
    this.speed = approach(this.speed, running, 11, dt)
    this.stride = this.speed * (1 - this.air)
    this.brake = Math.max(
      this.brake - dt * 5,
      inFlight ? 0 : unit((this.previousSpeed - speed) / Math.max(1, dt * 140)),
    )
    this.previousSpeed = speed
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
    this.lead = clamp(angle(yaw - this.yaw), -0.88, 0.88)
    this.turn = approach(this.turn, clamp(this.lead, -0.6, 0.6), 13, dt)
    this.feet.advance(this, p, speed, dt, fresh || p.ride >= 0)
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
  respawn = 2.7,
) {
  m.advance(p, dt, yaw)
  const { body, bubble, group } = rig
  const t = clock + p.id * 1.71
  const { air, landing, dash, forward, right, turn, flinch } = m
  const impact = sin(PI * landing) * landing
  const hit = sin(flinch * PI)
  const age = p.dead ? Math.max(0, respawn - p.dead) : 0
  const dead = unit(age / 0.55)
  const active = (m.swap.outgoing ?? p.slots[p.slot]).kind
  const sword = active === 'sword'
  const punch = bashMotion(active, p.meleeTime)
  const nova = sword ? novaMotion(p.nova) : undefined
  const melee = punch.swing + (nova ? nova.cut - 0.45 * nova.coil : 0)
  const toss = p.throwTime && !p.dead && p.ride < 0 ? throwMotion(p.throwTime) : undefined
  // Paired equipment follows separate wrist paths. A kick or reload on one
  // side should leave the opposite shoulder steady.
  const reload = !p.dual && p.reload ? sin((p.reload * PI) / gear[active].reload) : 0
  const recoil =
    p.dual || sword || p.meleeTime > bash.duration - bash.recover
      ? 0
      : unit((p.cool - gear[active].delay + 0.135) / 0.135)
  const idle = 1 - m.speed
  const sway = idle * (0.032 * sin(t * 1.63) + 0.014 * sin(t * 3.81))
  const { load, twist, jog, weight } = m.feet
  const rest = showcase || p.ride >= 0 ? 0 : (1 - weight) * (1 - air) * (1 - m.ready)
  const shift = rest * Math.tanh(1.7 * sin(t * 0.94 + 0.47 * sin(t * 1.73)))
  const tilt = 0.04 * load + 0.033 * shift
  const size = 1 - unit((age - 1.18) / 0.3) ** 2 + sin(m.spawn * PI) * 0.086
  group.scale.setScalar(Math.max(0.001, size))
  group.rotation.set(0, -m.yaw, 0)
  if (p.dead) {
    const roll = dead * dead * (3 - 2 * dead)
    const travel = 1 - (1 - dead) ** 2
    const direction = Math.atan2(m.fallX, m.fallZ)
    group.position.x += m.fallX * travel * 0.52
    group.position.z += m.fallZ * travel * 0.52
    // Continue the arc when a hit sends a pilot over the lip of a deck.
    const impactAt = 0.275 + Math.sqrt(0.275 ** 2 + m.fallHeight / 13)
    const grounded = age - impactAt
    const bounce = grounded > 0 && grounded < 0.14 ? 0.085 * sin(grounded * 22) : 0
    group.position.y += 0.42 * roll + Math.max(-m.fallHeight, 13 * age * (0.55 - age)) + bounce
    group.rotation.set(roll * 1.52, -m.yaw + angle(direction + m.yaw) * roll, 0.24 * roll, 'YXZ')
  }
  body.position.x = (0.092 - 0.05 * jog) * load + 0.068 * shift - 0.037 * m.bank
  body.position.z = 0.047 * weight + 0.045 * m.push
  body.rotation.set(
    -0.088 -
      0.146 * forward -
      0.058 * m.ready -
      0.135 * m.push -
      0.14 * dash -
      0.115 * m.sprint -
      0.12 * air * forward +
      0.116 * hit +
      0.055 * recoil -
      0.081 * impact,
    -0.67 * twist -
      0.048 * shift -
      0.8 * m.lead -
      0.54 * melee +
      (toss ? toss.lower * (0.77 - 1.06 * toss.drive) : 0),
    tilt - 0.121 * right - 0.232 * m.bank - 0.182 * turn + sway - 0.08 * hit,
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
  uniforms.pulse.value = Math.max(0, uniforms.pulse.value - dt * 3.25)
  uniforms.fracture.value = fracture
  uniforms.sweep.value = restoring ? shieldPercent(p) / 100 : -1
  bubble.scale.set(0.87, 1.115, 0.87).multiplyScalar(1 + fracture * (1 - fracture) * 0.74)
  bubble.position.y = m.height / 2
  bubble.scale.y *= m.height / rangerFit.height
  rig.steps?.(p, dt, showcase)
  animateRanger(rig, m, p, t, showcase, { punch, nova, toss, reload, recoil })
}
