import type { Pilot } from './arena'
import { charging, healing, maxHealth, shieldLimit, shieldRate } from './vitals'
import { announce, shieldSweep, sound, tone, voicePlaying } from './audio'

export const critical = (p: Pilot) => !p.shield && p.life <= maxHealth * 0.4

// Drive the local suit from authoritative vitals, including environmental
// damage and online updates that contain several impacts at once.
export class ShieldFeedback {
  private nextPulse = 0
  private nextVoice = 0
  private exposed = false
  private stopSweep: (() => void) | undefined

  reset() {
    this.stopSweep?.()
    this.stopSweep = undefined
    this.nextPulse = this.nextVoice = 0
    this.exposed = false
  }

  update(prev: Pilot, p: Pilot, now: number, busy: boolean) {
    if (p.dead || prev.dead) {
      this.reset()
      return
    }
    const charge = charging(p)
    const broken = prev.shield > 0 && !p.shield
    const injured = p.life < prev.life
    const full = prev.shield < shieldLimit(p) && p.shield === shieldLimit(p)
    if (!charge && this.stopSweep) {
      this.stopSweep()
      this.stopSweep = undefined
    }
    if (charge && !this.stopSweep) {
      const remaining = (shieldLimit(p) - p.shield) / shieldRate
      this.stopSweep = shieldSweep(p.shield / shieldLimit(p), remaining) ?? (() => {})
    }
    if (broken) {
      this.exposed = true
      this.nextPulse = now + 380
    }
    if (injured) sound('impact', 0.31, 0, 0.57)
    if (!p.shield && !charge && now >= this.nextPulse) {
      const danger = critical(p)
      tone(danger ? 146 : 390, 0.14, danger ? 64 : 370, 0.064, 'triangle')
      if (danger) sound('step', 0.29, 0, 0.57, 0.14)
      else tone(770, 0.084, 716, 0.024, 'sine')
      this.nextPulse = now + (danger ? 490 : 780)
    }
    if (full) {
      sound('latch', 0.19, 0, 1.72)
      tone(820, 0.24, 1340, 0.054)
      tone(1230, 0.31, 1580, 0.024)
    }
    if (!healing(prev) && healing(p)) tone(480, 0.37, 740, 0.04)
    // Let voice lines and awards finish. Never queue a warning to play later.
    const line = broken
      ? 'breach'
      : injured
        ? critical(p)
          ? 'critical'
          : 'hurt'
        : full && this.exposed
          ? 'safe'
          : undefined
    if (full) this.exposed = false
    if (line && !busy && now >= this.nextVoice && !voicePlaying()) {
      this.nextVoice = now + (line === 'breach' ? 1350 : 2400)
      void announce('pilot-' + line)
    }
  }
}
