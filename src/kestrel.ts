import { clamp, type Input } from './arena.ts'
import type { Vehicle } from './vehicles.ts'

export const flightCeiling = 66
export const cruiseSpeed = 28
export const boostSpeed = 46

const rollDuration = 0.76
const rollCooldown = 2.4

export function rollProgress(cooldown: number) {
  return clamp((rollCooldown - cooldown) / rollDuration, 0, 1)
}

export function flightState() {
  return {
    turn: 0,
    bank: 0,
    pitch: 0,
    boost: 0,
    clearance: 0,
    rollCooldown: 0,
    rollSide: 1,
    rollYaw: 0,
    canRoll: false,
  }
}

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

// Ground commands skim the runway. Once flying, normal movement holds altitude.
// In boost the pilot can deliberately point into a climb or a dive.
function verticalCommand(i: Input | undefined, boost: boolean, y: number, clearance: number) {
  const open = clamp((clearance - 5) / 14, 0, 1)
  if (!i) return -6 - 9 * open
  if (i.descend) return -11 - 8 * open
  if (i.fly) return 13 + 10 * open
  if (boost && Math.abs(i.pitch) > 0.2) {
    const tilt = Math.sign(i.pitch) * Math.sin(Math.abs(i.pitch) - 0.2)
    return tilt * 27
  }
  if (Math.hypot(i.forward, i.right) > 0.1) return clamp((5 - y) * 3.5, 0, 10)
  return 0
}

// Translation follows the camera immediately. The fuselage has its own
// damped yaw so a quick look doesn't spin the aircraft on the spot.
export function flyKestrel(
  v: Vehicle,
  i: Input | undefined,
  floor: number,
  roof: number,
  dt: number,
) {
  if (dt <= 0) return
  const f = v.airframe!
  const yaw = i?.yaw ?? v.yaw
  const delta = yaw - v.yaw
  const error = Math.atan2(Math.sin(delta), Math.cos(delta))
  const turn = clamp(error * 6.8, -3.85, 3.85)
  f.turn += (turn - f.turn) * ease(19, dt)
  v.yaw += f.turn * dt
  f.boost += (Number(v.boost) - f.boost) * ease(v.boost ? 5.8 : 8, dt)
  const forward = i?.forward ?? 0,
    right = i?.right ?? 0
  const magnitude = Math.hypot(forward, right)
  const scale = 1 / Math.max(1, magnitude)
  // The pilot commits to a side at the start of the roll. Steering the
  // camera mid-roll can't reverse the impulse or spin the horizon.
  f.rollCooldown = Math.max(0, f.rollCooldown - dt)
  if (f.rollCooldown < 1e-8) f.rollCooldown = 0
  const clear = v.p.y - floor > 3.5 && roof - v.p.y > 2.5
  if (i?.swap && !f.rollCooldown && clear) {
    f.rollSide = right < -0.05 ? -1 : 1
    f.rollYaw = yaw
    f.rollCooldown = rollCooldown
  }
  f.canRoll = clear && !f.rollCooldown
  const progress = rollProgress(f.rollCooldown)
  const dodge = progress < 1 ? f.rollSide * 22 * Math.sin(progress * Math.PI) ** 2 : 0
  const thrust =
    forward * scale * (forward < 0 ? 19 : cruiseSpeed + (boostSpeed - cruiseSpeed) * f.boost)
  const strafe = right * scale * 23
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw)
  const dx = sin * thrust + cos * strafe + Math.cos(f.rollYaw) * dodge - v.v.x,
    dz = -cos * thrust + sin * strafe + Math.sin(f.rollYaw) * dodge - v.v.z
  // Short, predictable braking with enough momentum to carve through corners.
  const response = ease(magnitude < 0.03 ? 8.8 : 5.7, dt)
  const change = Math.min(response, (dt * 138) / Math.max(0.001, Math.hypot(dx, dz)))
  v.v.x += dx * change
  v.v.z += dz * change
  if (magnitude === 0 && Math.hypot(v.v.x, v.v.z) < 0.025) v.v.x = v.v.z = 0

  const clearance = Math.max(0, v.p.y - floor)
  const command = progress < 1 ? 0 : verticalCommand(i, v.boost, v.p.y, clearance)
  const gap = command > 0 ? roof - v.p.y : clearance
  const limit = Math.sqrt(2 * (command > 0 ? 70 : 48) * Math.max(0, gap))
  const target = clamp(command, -limit, limit)
  v.v.y += (target - v.v.y) * ease(!command ? 11 : 8, dt)
  if (!command && Math.abs(v.v.y) < 0.02) v.v.y = 0
  // Bleed off the remaining speed over the last metres, even after a dive.
  const remaining = v.v.y > 0 ? roof - v.p.y : clearance
  v.v.y =
    Math.sign(v.v.y) *
    Math.min(Math.abs(v.v.y), Math.sqrt(2 * (v.v.y > 0 ? 70 : 48) * Math.max(0, remaining)))
  v.p.y = clamp(v.p.y + v.v.y * dt, floor, roof)
  if (v.p.y === floor || v.p.y === roof) v.v.y = 0
  f.clearance = Math.max(0, v.p.y - floor)

  const air = clamp(f.clearance / 1.6, 0, 1)
  const surge = v.v.x * sin - v.v.z * cos
  const slip = v.v.x * cos + v.v.z * sin
  const lateral = ((dx * cos + dz * sin) * change) / dt
  const accel = ((dx * sin - dz * cos) * change) / dt
  // Positive yaw turns right. Roll right (negative Z) even while the old
  // velocity still points left. Pitch up briefly when slowing into a hover.
  const turnLoad = f.turn * clamp(surge / 22, -0.65, 1)
  const bank = clamp(
    -turnLoad * 0.155 - right * scale * 0.28 - slip * 0.0045 - lateral * 0.00125,
    -0.65,
    0.65,
  )
  const pitch = clamp(
    v.v.y * 0.014 - surge * 0.0036 - accel * 0.00135 + (i?.pitch ?? 0) * 0.14,
    -0.48,
    0.39,
  )
  f.bank += (bank * air - f.bank) * ease(8.7, dt)
  f.pitch += (pitch * air - f.pitch) * ease(8.2, dt)
}
