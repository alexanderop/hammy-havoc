import { countdown } from './sim/time.ts'
import { aim, clamp, type Input } from './arena.ts'
import type { Vehicle } from './vehicles.ts'

export const crownHeight = 9.4
export const launchTime = 0.21
export const strikeTime = 0.54
export const contactTime = 0.19
export const diveRadius = 16
export const sweepRadius = 12

export function crownState() {
  return {
    clearance: 0,
    windup: 0,
    diving: false,
    landed: 0,
    wings: 0,
    stride: 0,
    swing: 0,
    combo: 0,
    chain: 0,
    contact: false,
    impact: false,
  }
}

// Space always buys a full leap. Holding it past the apex trades heat for
// glide time. A dive spends the remaining altitude in one committed descent.
export function driveCrown(
  v: Vehicle,
  i: Input | undefined,
  floor: number,
  roof: number,
  dt: number,
) {
  const m = v.mech!
  m.contact = m.impact = false
  m.landed = countdown(m.landed, dt)
  m.chain = countdown(m.chain, dt)
  const air = v.p.y > floor + 0.08 || v.v.y > 0
  if (i) {
    const turn = i.yaw - v.yaw
    const delta = Math.atan2(Math.sin(turn), Math.cos(turn))
    v.yaw += clamp(delta, -dt * 5, dt * 5)
    v.steer += (clamp(delta * 2 + i.right * 0.6, -1, 1) - v.steer) * (1 - Math.exp(-7 * dt))
    if (!air && !m.windup && !m.landed && !v.locked && (i.jump || i.fly)) m.windup = launchTime
    if (air && v.p.y > floor + 2 && i.melee) m.diving = true
    if (!m.swing && (i.fire || i.fireTap) && !m.diving) {
      m.combo = m.chain ? (m.combo % 3) + 1 : 1
      m.chain = 1.12
      m.swing = strikeTime
    }
  } else {
    m.windup = m.swing = m.chain = 0
    m.diving = false
  }
  if (m.diving) m.swing = 0
  const contact = strikeTime - contactTime
  m.contact = m.swing > contact && m.swing - dt <= contact
  m.swing = countdown(m.swing, dt)
  const glide = !!i?.fly && air && !v.locked && !m.diving
  const move = Math.hypot(i?.forward ?? 0, i?.right ?? 0)
  v.boost = !!i?.dash && !!move && !v.locked && !m.diving
  if (glide || v.boost) v.heat = Math.min(1, v.heat + dt * (glide && v.boost ? 0.56 : 0.42))
  if (v.heat >= 1) v.locked = true
  const speed = m.diving ? 6 : m.windup ? 3 : air ? (v.boost ? 54 : 31) : v.boost ? 28 : 13
  const forward = aim(i?.yaw ?? v.yaw, 0)
  const scale = speed / Math.max(1, move)
  const x = (i?.forward ?? 0) * scale,
    z = (i?.right ?? 0) * scale
  const response = 1 - Math.exp(-dt * (m.diving ? 15 : air ? 5 : 8))
  v.v.x += (x * forward.x - z * forward.z - v.v.x) * response
  v.v.z += (x * forward.z + z * forward.x - v.v.z) * response

  if (m.windup) {
    m.windup = countdown(m.windup, dt)
    if (!m.windup) v.v.y = 36
  }
  v.v.y = m.diving ? -64 : Math.max(glide ? -3.2 : -48, v.v.y - 32 * dt)
  v.p.y = Math.min(roof, v.p.y + v.v.y * dt)
  if (v.p.y >= roof) v.v.y = Math.min(0, v.v.y)
  if (v.p.y <= floor) {
    if (v.v.y < -2.5) m.landed = 0.38
    m.impact = m.diving
    m.diving = false
    v.p.y = floor
    v.v.y = 0
    m.stride += Math.hypot(v.v.x, v.v.z) * dt * 0.65
  }
  m.clearance = v.p.y - floor
  const spread = m.diving ? 0.14 : m.clearance > 0.1 ? 1 : v.boost ? 0.38 : 0
  m.wings += (spread - m.wings) * (1 - Math.exp(-dt * 9))
}
