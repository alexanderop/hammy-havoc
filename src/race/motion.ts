import { course } from './tracks/registry'
import { MathUtils } from 'three'
import { recoveryTime, roadSpeed, tick, type Driver, type Race } from './simulation'

// Fill the gap to the next tick (or at most two room updates). Only the
// renderer sees these poses. Places, item targeting and timers stay on the host.
export function raceMotion() {
  const poses: Driver[] = []
  return (state: Race, elapsed: number): Race => {
    poses.length = state.drivers.length
    const dt = MathUtils.clamp(elapsed, 0, 4 * tick)
    for (const p of state.drivers) {
      const q = (poses[p.id] ??= { ...p })
      Object.assign(q, p)
      if (state.time < 0 || p.finish) continue
      if (p.fall) {
        const age = Math.min(recoveryTime, recoveryTime - p.fall + dt)
        const drop = MathUtils.smoothstep(age, 0, 0.29)
        const lift = MathUtils.smoothstep(age, 0.29, 0.62)
        const align = MathUtils.smootherstep(age, 0.47, 1.12)
        const settle = MathUtils.smoothstep(age, 0.91, recoveryTime)
        q.x = (p.x + Math.sign(p.x) * 2.1 * drop) * (1 - align)
        q.air = (p.air * (1 - drop) - 1.74 * drop + 4.12 * lift) * (1 - settle)
        q.heading *= 1 - align
        q.steer *= 1 - align
        q.vy = 0
        continue
      }
      q.d += roadSpeed(p, course(state.track).bendAt(p.d)) * dt
      q.x += p.side * dt
      q.hop = Math.max(0, p.hop - dt)
      if (p.air && !p.comet) {
        const gravity = p.gliding && p.vy <= 0 ? 8 : 26
        q.air = Math.max(0, p.air + p.vy * dt - (gravity / 2) * dt * dt)
        q.vy -= gravity * dt
      }
    }
    return { ...state, drivers: poses }
  }
}

// Complete the turn above the road, even on a shallow glider descent.
export function trickPhase(p: Driver) {
  return p.trick ? MathUtils.smootherstep(5 - p.vy, 0, p.gliding ? 8.5 : 17) : 0
}
