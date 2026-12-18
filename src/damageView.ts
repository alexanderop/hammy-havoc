import type { Pilot, Shot } from './arena'
import { flashDuration } from './vitals'

export const arcDuration = 0.85

export class DamageView {
  impact = 0
  readonly incoming = new Map<number, { bearing: number; remaining: number }>()

  advance(pilot: Pilot, shots: readonly Shot[], dt: number) {
    if (pilot.dead) {
      this.impact = 0
      this.incoming.clear()
      return
    }

    // One continuous visor response for a burst. Hold through the gap between
    // automatic hits, even when several arrive in one simulation or room update.
    const hold = flashDuration / 2
    this.impact =
      pilot.sinceHit < hold
        ? Math.min(1, this.impact + Math.min(dt, 1 / 30) / 0.08)
        : Math.max(0, this.impact - dt / (flashDuration - hold))

    // Independent arcs keep crossfire from moving a single warning back and forth.
    for (const [id, arc] of this.incoming) {
      arc.remaining -= dt
      if (arc.remaining <= 0) this.incoming.delete(id)
    }
    for (const shot of shots) {
      if (shot.mend || shot.hit !== pilot.id || shot.id === pilot.id) continue
      const bearing = Math.atan2(shot.start.x - pilot.p.x, pilot.p.z - shot.start.z)
      this.incoming.set(shot.id, { bearing, remaining: arcDuration })
    }
  }
}
