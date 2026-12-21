import { countdown } from '../sim/time.ts'
import { gliding, grappleStep } from '../sim/grapple.ts'
import { novaTravel } from '../novaMotion.ts'
import { around } from '../spatial.ts'
import { rangerFit } from '../rangerFit.ts'
import { jetCeiling, jetThrust, jump, ledgeGrace, refuel } from '../jetpack.ts'
import { floorHeight, type Terrain } from '../basinLayout.ts'
import {
  add,
  duck,
  aim,
  clamp,
  len,
  pt,
  rushing,
  type Block,
  type Input,
  type Pilot,
  type State,
} from '../arena.ts'

// Both the authoritative tick and the local replay use the same movement rules.
// Only the supplied pilot changes. Other actors and terrain are read-only here.
export function movePilot(p: Pilot, i: Input, dt: number, state: State, blocks: Terrain) {
  p.yaw = i.yaw
  p.pitch = i.pitch
  const motion = add(add(pt(), aim(i.yaw, 0), i.forward), aim(i.yaw + Math.PI / 2, 0), i.right)
  const floor = floorHeight(blocks, p.p.x, p.p.z)
  const player = !p.bot
  const trapped =
    p.crouched &&
    around(blocks, p.p, 0.52).some(
      (b) =>
        b.bottom &&
        p.p.y < b.bottom &&
        p.p.y + rangerFit.height > b.bottom &&
        Math.abs(p.p.x - b.x) < b.w / 2 + 0.52 &&
        Math.abs(p.p.z - b.z) < b.d / 2 + 0.52,
    )
  if (
    i.crouch &&
    !p.crouched &&
    (p.sprint || rushing(p)) &&
    !p.v.y &&
    Math.hypot(p.v.x, p.v.z) > 10 &&
    !p.kit
  ) {
    p.slideTime = 0.56
    const boost = Math.max(1, 16 / Math.hypot(p.v.x, p.v.z))
    p.v.x *= boost
    p.v.z *= boost
  }
  p.crouched = i.crouch || trapped
  p.slideTime = p.crouched && !i.jump ? countdown(p.slideTime, dt) : 0
  const clearance = rangerFit.height - (p.crouched ? duck : 0)
  const magnitude = len(motion)
  let support = floor
  if (player && i.jump) {
    for (const b of around(blocks, p.p, 0.519)) {
      if (
        b.h <= p.p.y &&
        Math.abs(p.p.x - b.x) < b.w / 2 + 0.519 &&
        Math.abs(p.p.z - b.z) < b.d / 2 + 0.519
      )
        support = Math.max(support, b.h)
    }
  }
  const thrust = player ? jump(p, i, dt, support) : i.fly && !p.jetLocked
  const canDash = !p.kit || p.kit.role === 'Damage'
  // Check before gravity adds downward velocity even to grounded pilots.
  const airborne = p.v.y !== 0 || p.jet || (!p.kit && i.fly && !p.jetLocked)
  if (canDash && i.dash && p.dash <= 0 && (!player || !p.dashHeld)) {
    p.dash = 2.2
    const d = len(motion) > 0.05 ? motion : aim(p.yaw, 0)
    // An alien throws its own weight sideways. Only a pilot has thrusters.
    const burst = p.alien ? 15 : 32
    p.v.x = (d.x * burst) / len(d)
    p.v.z = (d.z * burst) / len(d)
  }
  p.dashHeld = i.dash
  p.sprint =
    !p.crouched &&
    player &&
    !p.kit &&
    (i.dash || i.sprint) &&
    i.forward > 0.35 &&
    !rushing(p) &&
    !i.fire &&
    !i.zoom &&
    !p.reload &&
    !(p.dual && (i.altFire || p.offhand.reload))
  const roleSpeed =
    p.kit?.role === 'Tank' ? (p.kit.active ? 0.62 : 0.8) : p.kit?.role === 'Support' ? 1.15 : 1
  const speed =
    ((p.crouched ? 0.5 : 1) *
      roleSpeed *
      (p.alien?.pace ?? 1) *
      (p.kit?.boost ? (p.kit.amplified ? 1.52 : 1.22) : 1) *
      ((p.kit ? 6.8 : p.bot ? 5.8 : p.sprint ? 11.6 : 8.7) * ((state.rules?.speed ?? 100) / 100))) /
    Math.max(1, magnitude)
  jetThrust(p, !p.kit && thrust, dt, state.rules?.lowGravity || state.valley?.event === 'gravity')
  const { radius, depth } = state
  const pos = p.p
  const stepHeight =
    !p.jet && p.v.y <= 0 ? (p.crouched && airborne && p.v.y > -6 ? duck : 0.245) : 0
  // Aliens build up and shed speed, so a body has weight before it is animated.
  let accel = p.alien ? 7 : 13
  if (player) {
    // Ground reversals bite quickly. Coasting in air carries the takeoff
    // velocity, with enough steering to correct a jump before landing.
    const neutral = magnitude < 0.05
    const reverse = p.v.x * motion.x + p.v.z * motion.z < 0
    if (airborne) accel = neutral ? (Math.hypot(p.v.x, p.v.z) > 12 ? 6 : 1.15) : reverse ? 10 : 7
    else if (rushing(p)) accel = reverse ? 26 : 9
    else accel = reverse ? 32 : neutral ? 30 : 22
  }
  if (p.slideTime) accel = 1.8
  grappleStep(p, i, dt, state, blocks, motion)
  if (gliding(p)) {
    const braking = p.v.x * motion.x + p.v.z * motion.z < -1
    if (!p.grapple?.released) accel = 0
    else if (!braking) accel = airborne ? 0.55 : 5
  }
  const swing = p.nova
  const opponent = swing?.opponent === undefined ? undefined : state.players[swing.opponent]
  const advance = swing && (swing.x || swing.z) ? novaTravel(swing, dt, pos, opponent?.p) : 0
  for (const a of ['x', 'z'] as const) {
    const padX = a === 'x' ? 0.52 : 0.519,
      padZ = a === 'z' ? 0.52 : 0.519
    if (p.dash < 2.04) p.v[a] += (motion[a] * speed - p.v[a]) * Math.min(1, dt * accel)
    const extent = a === 'x' ? radius : depth
    const step = swing && advance ? swing[a] * advance : p.v[a] * dt
    pos[a] = clamp(pos[a] + step, -extent + 0.55, extent - 0.55)
    let obstacles = around(blocks, pos, 0.52)
    for (let n = 0; n < obstacles.length; n++) {
      const b = obstacles[n]
      if (Math.abs(pos.x - b.x) >= b.w / 2 + padX || Math.abs(pos.z - b.z) >= b.d / 2 + padZ)
        continue
      const limit = (a === 'x' ? b.w : b.d) / 2 + 0.52
      if ((!b.bottom || pos.y + clearance > b.bottom + 1e-6) && pos.y + stepHeight < b.h) {
        pos[a] = b[a] + Math.sign(pos[a] - b[a] || 1) * limit
        p.v[a] = 0
        // A correction can cross a cell. The touched block is on the new
        // footprint too, so resume directly after it in authoring order.
        const next = around(blocks, pos, 0.52)
        if (next !== obstacles) {
          n = next.indexOf(b)
          obstacles = next
        }
      }
    }
  }
  let ground = floorHeight(blocks, pos.x, pos.z)
  if ((floor > 0 || blocks.basin) && pos.y === floor && p.v.y <= 0 && !p.jet && ground < floor)
    pos.y = ground
  // Preserve the fall when a pilot ejects above jetpack height.
  let ceiling = Math.max(jetCeiling, pos.y)
  p.liftBypass = countdown(p.liftBypass, dt)
  let board: Block | undefined
  for (const b of around(blocks, pos, 0.519)) {
    if (Math.abs(pos.x - b.x) >= b.w / 2 + 0.519 || Math.abs(pos.z - b.z) >= b.d / 2 + 0.519)
      continue
    if (b.bottom && pos.y < b.bottom) ceiling = Math.min(ceiling, b.bottom - clearance)
    else {
      ground = Math.max(ground, b.h)
      if (b.launch && Math.abs(pos.x - b.x) <= b.w / 2 && Math.abs(pos.z - b.z) <= b.d / 2)
        board = b
    }
  }
  pos.y = clamp(pos.y + p.v.y * dt, ground, ceiling)
  if (pos.y === ground || pos.y === ceiling) p.v.y = 0
  const lift = board?.gravityLift
  if (
    lift &&
    board &&
    pos.y > ground &&
    pos.y < board.h + 5.5 &&
    p.grapple &&
    !p.grapple.released &&
    p.grapple.at.y < pos.y
  ) {
    p.liftBypass = 0.8
    p.v.y = Math.min(-10, p.v.y)
  }
  if (
    board?.launch &&
    !p.liftBypass &&
    !p.warp &&
    ((pos.y === ground && ground === board.h) ||
      (lift && pos.y > board.h && pos.y < board.h + 5.5 && p.v.y <= 0))
  ) {
    const launch = board.launch
    // Keep a controllable part of the approach velocity on open jump pads.
    const carry = launch.y >= 10 ? 0.42 : 0
    p.v = {
      x: launch.x + carry * clamp(p.v.x, -8, 8),
      y: launch.y,
      z: launch.z + carry * clamp(p.v.z, -8, 8),
    }
    p.jumpGrace = p.jumpBuffer = 0
    p.warp = 0.55
    p.dash = 2.26
  } else if (pos.y === ground) {
    if (player) p.jumpGrace = ledgeGrace
    refuel(p, thrust, dt)
  }
}
