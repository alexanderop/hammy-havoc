import { coinLimit, rollTime, tier, type Driver } from './simulation.ts'
import type { Cue } from '../soundscape.ts'

// Shared by the HUD and sound cues so both slow down as the draw settles.
export function roulette(remaining: number) {
  return Math.floor(9 * (1 - (remaining / rollTime) ** 1.4))
}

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
      if (p.coinKick > last.coinKick) {
        const pitch = 880 * 2 ** (p.coins / 12)
        beep(pitch, 0.095, pitch * 1.5, 0.063)
        if (p.coins === coinLimit && last.coins < coinLimit) play('bloom', 0.3, 0, 2, 0.085)
      }
      if (p.coins < last.coins) beep(790, 0.24, 210, 0.055)
      if (p.roll > last.roll) {
        play('crack', 0.21, 0, 1.65)
        if (p.doubleRoll) play('crack', 0.18, 0, 2, 0.075)
      }
      if (p.roll && roulette(p.roll) !== roulette(last.roll)) {
        const pitch = 460 + roulette(p.roll) * 59
        beep(pitch, 0.053, pitch * 1.13, 0.052)
      }
      if (p.drift && !last.drift) beep(155, 0.11, 250, 0.04)
      if (last.air && !p.air && !p.fall) play('impact', 0.24, 0, 0.8)
      if (p.comet > last.comet) {
        beep(115, 0.65, 1280, 0.085)
        play('boost', 0.5, 0, 0.7)
      }
      if (p.comet && p.comet <= 0.75 && last.comet > 0.75) beep(920, 0.2, 520, 0.08)
      if (p.shock > last.shock) beep(840, 0.35, 100, 0.1)
      if (p.ink > last.ink || p.ghost > last.ghost) play('jelly', 0.35)
      if (last.power && p.used && !last.used) play('flux', 0.15, 0, 1.4)
      if (p.star > last.star) {
        for (const [i, pitch] of [1, 1.25, 1.5, 2].entries())
          play('bloom', 0.32, 0, pitch, i * 0.08)
      }
      if (last.power === 'Banana' && (!p.power || (last.reserve && !p.reserve)) && !p.finish)
        beep(660, 0.19, 170, 0.1)
      if ((p.power && !last.power) || (p.reserve && !last.reserve)) {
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
