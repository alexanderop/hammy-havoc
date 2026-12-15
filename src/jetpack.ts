import type { Pilot } from './arena.ts'

export const thrustSeconds = 1.5
export const refillSeconds = 2
export const jetCeiling = 13

export function jetThrust(p: Pilot, held: boolean, dt: number, lowGravity = false) {
  // Wraiths have their own vertical movement in the squad simulation.
  if (p.species === 'wraith') {
    p.jet = true
    return
  }
  if (p.jetLocked && p.fuel === 100 && !held) p.jetLocked = false
  p.jet = held && !p.jetLocked && p.fuel > 0 && p.p.y <= jetCeiling
  if (!p.jet) {
    p.v.y = Math.max(-24, p.v.y - (lowGravity ? 10 : 26) * dt)
    return
  }

  // A tap gives an immediate hop. Airborne bursts have to arrest the fall first.
  p.v.y = p.v.y === 0 ? 8 : Math.min(9, p.v.y + 47 * dt)
  p.fuel -= (100 * dt) / thrustSeconds
  if (p.fuel < 1e-8) {
    p.fuel = 0
    p.jet = false
    p.jetLocked = true
  }
}

// Only ground contact counts. A zero vertical speed can also mean a ceiling hit.
export function refuel(p: Pilot, held: boolean, dt: number) {
  if (p.jet || p.fuel === 100) return
  p.fuel += (100 * dt) / refillSeconds
  if (p.fuel >= 100 - 1e-8) {
    p.fuel = 100
    p.jetLocked = held
  }
}
