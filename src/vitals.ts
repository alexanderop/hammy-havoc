import { countdown, snapSecond } from './sim/time.ts'
import type { Pilot } from './arena.ts'

export const maxShield = 90
export const shieldLimit = (p: Pilot) =>
  p.alien?.shield ?? (p.kit?.role === 'Tank' ? 190 : p.kit?.role === 'Support' ? 65 : maxShield)
export const maxHealth = 60
export const healthLimit = (p: Pilot) => p.alien?.life ?? maxHealth
export const shieldDelay = 5
export const lightHitDelay = 3
export const healthDelay = 10
export const shieldRate = 45
export const healthRate = 12
export const flashDuration = 0.32
export const zoomLock = 0.38
export const breakDuration = 0.65
const ready = healthDelay + maxHealth / healthRate

export const fullVitals = () => ({
  life: maxHealth,
  shield: maxShield,
  sinceHit: ready,
  recoverAfter: shieldDelay,
  broken: 0,
})

export const charging = (p: Pilot) =>
  !p.dead && p.shield < shieldLimit(p) && p.sinceHit >= p.recoverAfter
export const healing = (p: Pilot) => !p.dead && p.life < healthLimit(p) && p.sinceHit >= healthDelay
export const shieldPercent = (p: Pilot) =>
  shieldLimit(p) ? Math.min(100, (100 * p.shield) / shieldLimit(p)) : 0
export const healthPercent = (p: Pilot) => (100 * p.life) / healthLimit(p)

export function applyHit(p: Pilot, amount: number) {
  const absorbed = Math.min(amount, p.shield)
  p.shield -= absorbed
  p.life = Math.max(0, p.life - (amount - absorbed))
  p.sinceHit = 0
  p.dance = 0
  // Set the delay on impact. Crossing halfway during recharge cannot change it.
  p.recoverAfter =
    p.life === maxHealth && p.shield > shieldLimit(p) / 2 ? lightHitDelay : shieldDelay
  p.zoom = false
  const cracked = absorbed > 0 && !p.shield
  if (cracked) p.broken = breakDuration
  return cracked
}

// Advance everyone before any attacks. Then settle recovery after all attacks,
// so a hit on the first recharge tick cancels it regardless of player order.
export function advanceVitals(p: Pilot, dt: number) {
  if (p.dead) return
  if (p.shield > shieldLimit(p)) p.shield = Math.max(shieldLimit(p), p.shield - 4 * dt)
  p.broken = countdown(p.broken, dt)
  const elapsed = Math.min(ready, p.sinceHit + dt)
  p.sinceHit = snapSecond(elapsed)
}

// Keep fractional points during recovery, without floating-point residue
// turning a hit for the exact remaining health into a near miss.
function refill(current: number, max: number, rate: number, seconds: number) {
  const next = Math.min(max, current + rate * seconds)
  return Math.round(next * 1e8) / 1e8
}
export function recover(p: Pilot, dt: number) {
  if (!p.dead && p.kit?.healing) {
    if (p.life < maxHealth) p.life = refill(p.life, maxHealth, p.kit.amplified ? 48 : 16, dt)
    else p.shield = refill(p.shield, shieldLimit(p), p.kit.amplified ? 36 : 12, dt)
  }
  if (charging(p))
    p.shield = refill(
      p.shield,
      shieldLimit(p),
      shieldRate,
      Math.min(dt, p.sinceHit - p.recoverAfter),
    )
  if (healing(p))
    p.life = refill(p.life, healthLimit(p), healthRate, Math.min(dt, p.sinceHit - healthDelay))
}
