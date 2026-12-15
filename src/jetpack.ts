import type { Input, Pilot } from './arena.ts'

export const thrustSeconds = 1.5
export const refillSeconds = 2
export const jetCeiling = 13
export const ledgeGrace = 0.095
const bufferSeconds = 0.12

// A press is sent separately from held thrust so a short tap survives
// a slow render frame or a room update. Only real ground renews grace.
export function jump(p: Pilot, input: Input, dt: number, floor: number) {
  p.jumpTime = Math.max(0, p.jumpTime - dt)
  if (input.jump) {
    // Buffer only within reach of a landing. A mid-air tap still gives
    // immediate thrust even when the pilot is already falling.
    const distance = p.p.y - floor
    const nearLanding = distance <= Math.max(0, -p.v.y) * bufferSeconds + 0.18
    p.jumpBuffer = p.jumpGrace || nearLanding ? bufferSeconds : 0
    p.jumpTime = 0
  }
  if (p.p.y <= floor && p.v.y === 0) p.jumpGrace = ledgeGrace
  if (p.jumpBuffer > 0 && p.jumpGrace > 0 && p.v.y <= 0) {
    p.v.y = 10.1
    p.jumpTime = 0.17
    p.jumpGrace = p.jumpBuffer = 0
  } else {
    p.jumpGrace = Math.max(0, p.jumpGrace - dt)
    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt)
  }
  // An early tap during the last few frames of a fall queues the next hop.
  // Holding through the buffer (or pressing again on ascent) ignites the pack.
  return input.fly && !p.jumpTime && !(p.jumpBuffer && p.v.y < 0)
}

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

  // Airborne bursts have to arrest the fall first.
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
