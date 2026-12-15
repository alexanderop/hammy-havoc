import { breakDuration, charging, flashDuration, shieldPercent } from './vitals'
import { animateRanger } from './rangerMotion'
import { rushing } from './starfall'
import { clamp, type Pilot } from './arena'
import { gear } from './equipment'
import type { hamster } from './hamster'

const approach = (a: number, b: number, rate: number, dt: number) =>
  b + (a - b) * Math.exp(-rate * dt)
const unit = (x: number) => clamp(x, 0, 1)
const angle = (x: number) => Math.atan2(Math.sin(x), Math.cos(x))
const { sin, cos, PI } = Math

// On-foot camera movement uses the current simulation sample, independently of
// the hidden third-person rig. Neither sway nor a footfall changes aim.
export class DeckMotion {
  private lastHeight = NaN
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
    this.lastHeight = p.dead || p.ride >= 0 ? NaN : p.p.y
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
  yaw = NaN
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
  const { body, head, held, bubble, group } = rig
  const t = clock + p.id * 1.71
  const { phase, stride, air, landing, dash, bounce, forward, right, turn, flinch } = m
  const breath = sin(t * 3.03)
  const step = sin(phase),
    lift = sin(phase * 2 - 1.08)
  const impact = sin(PI * landing) * landing
  const hit = sin(flinch * PI)
  const dead = p.dead ? unit((2.7 - p.dead) / 0.42) : 0
  const active = p.slots[p.slot].kind
  const sword = active === 'sword'
  const melee = sin(PI * unit(Math.max(p.meleeTime - 0.44, sword ? p.cool - 0.5 : 0) / 0.38))
  const toss = sin(PI * unit((p.throwTime - 0.58) / 0.47))
  const reload = p.reload ? sin((p.reload * PI) / gear[active].reload) : 0
  const recoil = sword ? 0 : unit((p.cool - gear[active].delay + 0.135) / 0.135)
  const idle = 1 - m.speed
  const sway = idle * (0.032 * sin(t * 1.63) + 0.014 * sin(t * 3.81))
  const tilt = 0.066 * step * stride
  const size = 1 - dead * dead + sin(m.spawn * PI) * 0.086
  group.scale.setScalar(Math.max(0.001, size))
  group.rotation.set(-dead * 1.33, -m.yaw + dead * 3.4, dead * 0.56)
  group.position.y += 1.28 * sin(dead * PI)
  body.position.set(
    0.051 * stride * step + 0.019 * right,
    0.518 +
      breath * 0.017 +
      stride * (0.049 * lift + 0.031) -
      impact * 0.195 -
      0.085 * dash -
      0.032 * bounce,
    0,
  )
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
  const uniforms = bubble.material.uniforms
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
  bubble.scale.setScalar(1 + fracture * (1 - fracture) * 0.74)
  if (rig.armored) return animateRanger(rig, m, p, t, showcase, { melee, toss, reload, recoil })
  const { pack, feet, arms, jets, claws, feelers, ears, expression } = rig
  body.scale.set(
    1 + 0.061 * impact + 0.014 * breath,
    1 - 0.112 * impact + 0.021 * air - 0.013 * breath,
    1 + 0.067 * impact,
  )
  head.position.y = 1.568 + 0.013 * breath - 0.022 * stride * lift - bounce * 0.23
  head.rotation.set(
    p.pitch * 0.49 - body.rotation.x * 0.56 + 0.022 * sin(t * 2.2) + bounce * 0.25 + 0.073 * hit,
    -0.064 * stride * step - turn * 0.54 + idle * 0.108 * sin(t * 1.23) + 0.2 * melee,
    -body.rotation.z * 0.46 + 0.036 * sin(t * 1.94) + 0.04 * step * stride,
  )
  const blinkAt = (t + 1.93) % 4.21
  const blink = unit((0.092 - Math.min(Math.abs(blinkAt - 1.14), Math.abs(blinkAt - 3.78))) / 0.064)
  expression.material.uniforms.blink.value = 1 - 0.94 * Math.max(blink, hit)
  pack.rotation.x = 0.073 * lift * stride + 0.04 * breath + 0.34 * bounce
  pack.position.y = 0.778 + 0.013 * sin(t * 3.03 - 0.6) - 0.058 * impact
  feet.forEach((f, i) => {
    const k = i ? 1 : -1
    const swing = cos(phase) * k
    const rise = Math.max(0, swing) * stride * (1 - dash)
    const stroke = step * k * (1 - air) * (1 - 0.55 * Math.abs(right)) * 0.31
    const fold = air * (k > 0 ? 0.69 : 0.29) * (0.85 + 0.34 * Math.tanh(p.v.y / 5)) + dash * 0.28
    f.position.set(
      k * (0.345 + 0.033 * impact) + stroke * right,
      0.396 + 0.238 * rise + 0.025 * air + fold * 0.043,
      0.03 - stroke * forward + 0.15 * fold,
    )
    f.rotation.set(
      -0.68 * rise * forward - 0.65 * fold,
      k * -0.132,
      -0.46 * rise * right + k * 0.062 * air,
    )
    ears[i].rotation.set(
      0.045 * breath + 0.33 * bounce + stride * 0.081 * step * k,
      0,
      k * (0.045 * sin(t * 2.7 + i) + 0.35 * impact + 0.043 * hit),
    )
    if (feelers[i]) {
      feelers[i].rotation.set(
        0.09 * sin(t * 3 + i) + bounce * 1.47 + 0.36 * forward + 0.43 * dash + 0.21 * stride * lift,
        0.15 * k * breath,
        k * (0.091 * sin(t * 3.3 + i) + 0.12 * stride * step - 0.48 * bounce) -
          turn * 0.88 -
          0.29 * right,
      )
    }
    const claw = claws[i]
    if (claw) {
      claw.arm.rotation.z =
        k *
        (0.095 +
          sin(t * 2.71 + i) * 0.15 +
          step * k * stride * 0.27 +
          0.34 * air +
          0.31 * impact +
          0.38 * melee)
      claw.arm.rotation.y = k * (0.053 + 0.26 * stride * k * step + 0.1 * breath)
      claw.claw.rotation.z = k * (0.21 + 0.116 * sin(t * 3.87 + i) + 0.4 * bounce)
      claw.jaw.rotation.z =
        k * (0.18 + 0.23 * sin(t * 4.18 + i) + 0.14 * sin(t * 8.01) + 0.26 * recoil)
    }
    const jet = jets[i]
    jet.visible = m.ignition > 0.04
    jet.scale.y = m.ignition * (1.15 + 0.17 * sin(t * 47 + i) + dash * 0.35)
    jet.rotation.set(-0.42 * forward - dash * forward * 0.94, 0, -(0.53 + dash * 0.84) * right)
  })
  const sweep = melee * 0.97
  held.show(active, p.slots[p.slot].ammo, t, melee)
  held.group.rotation.set(
    p.pitch * 0.76 - (sword ? 0.57 : 0) - p.swapTime * 2.5 + 0.22 * recoil - 0.44 * reload,
    0.074 + sweep + 0.23 * reload,
    -sweep * 0.96 - 0.49 * reload,
  )
  held.group.position.set(
    0.539 - 0.74 * sweep - 0.081 * reload,
    0.774 + 0.04 * stride * step + 0.066 * recoil - 0.087 * reload,
    -0.718 + 0.126 * recoil - 0.29 * melee,
  )
  arms[1].rotation.set(p.pitch * 0.54 + 0.28 * recoil - 0.25 * reload, -0.09 + melee * 1.38, 0)
  arms[0].rotation.set(
    0.07 + stride * 0.45 * step + 1.12 * toss + 0.34 * reload,
    -0.24 - 0.19 * reload - 0.35 * melee,
    0.06,
  )
  if (showcase) {
    const wave = unit((1.45 - Math.abs(((t + 1) % 6) - 1.4)) * 1.6) * idle * (1 - air)
    arms[0].rotation.set(
      -0.93 + 1.6 * wave + 0.34 * stride * step + 0.15 * breath,
      0.48 + 0.62 * wave + 0.22 * air,
      0.26 + 0.36 * sin(t * 9) * wave,
    )
    arms[1].rotation.set(-0.89 - 0.34 * stride * step + 0.13 * breath, -0.49 - 0.22 * air, -0.25)
    head.rotation.z += 0.076 * sin(t * 2.5)
  }
}
