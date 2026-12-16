import { tier, type Driver } from './simulation.ts'
import type { Cue } from '../soundscape.ts'

type Play = (cue: Cue, volume: number, pan?: number, pitch?: number, delay?: number) => void
type Beep = (frequency: number, duration: number, end: number, volume: number) => void

// Edge detection works for both fixed ticks and room snapshots. Keep a copy
// because the offline simulation mutates drivers in place.
export function raceFeedback(play: Play, beep: Beep) {
  let previous: Driver | undefined
  let countdown = 4
  return (p: Driver, time: number) => {
    const count = Math.max(0, Math.min(3, Math.ceil(-time)))
    if (count !== countdown) {
      countdown = count
      const note = count ? 480 : 960
      beep(note, count ? 0.18 : 0.52, note, 0.13)
    }
    const last = previous
    if (last) {
      if (p.flash !== last.flash)
        play(p.car === 'buggy' ? 'buggy' : 'skimmer', 0.28, p.flash * 0.26, 1.08)
      if (p.hits > last.hits) play('hit', 0.29)
      if (p.kos > last.kos) play('pop', 0.45)
      if (p.hit > last.hit) play('shield', 0.23)
      if (p.stun > last.stun) play('crack', 0.42)
      if (p.boost > last.boost) play('boost', 0.32, 0, p.trick ? 1.3 : 1)
      if (p.wave > last.wave) play('jelly', 0.47)
      if (p.bubble > last.bubble) play('flux', 0.36)
      if (p.fall > last.fall) beep(360, 0.8, 53, 0.13)
      if (p.vent > last.vent) beep(400, 0.32, 115, 0.062)
      if (p.notice === 'Rail hit' && p.show > last.show) play('impact', 0.26)
      if (p.power && !last.power) {
        play('bloom', 0.31)
        play('bloom', 0.24, 0, 1.5, 0.09)
      }
      if (tier(p) > tier(last)) beep(620, 0.14, 930 * tier(p), 0.067)
      if (p.lastLap > last.lastLap) {
        for (const [i, n] of [1, 1.25, 1.5, 2].entries()) play('bloom', 0.37, 0, n, i * 0.14)
      }
    }
    previous = { ...p }
  }
}
