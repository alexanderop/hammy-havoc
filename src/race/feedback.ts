import { springTime } from './lines.ts'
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
  return (p: Driver, time: number, place: number) => {
    const count = Math.max(0, Math.min(3, Math.ceil(-time)))
    if (count !== countdown) {
      countdown = count
      const note = count ? 480 : 960
      beep(note, count ? 0.18 : 0.52, note, 0.13)
    }
    const last = previous
    if (last) {
      if (p.spring === springTime && last.spring < springTime) beep(540, 0.14, 1350, 0.048)
      if (p.ride && !last.ride) play('flux', 0.29, Math.sign(p.x) * 0.5, 1.35)
      if (p.hits > last.hits) play('hit', 0.29)
      if (p.kos > last.kos) play('pop', 0.45)
      if (p.hit > last.hit) play('shield', 0.23)
      if (p.stun > last.stun) play('crack', 0.42)
      if (p.boost > last.boost) play('boost', 0.32, 0, last.trick ? 1.3 : 1 + 0.09 * tier(last))
      if (p.flux > last.flux) play('flux', 0.29, 0, 1.52)
      if (p.gliding && !last.gliding) play('flux', 0.33, 0, 0.73, 0.17)
      if (p.trick && !last.trick) {
        play('bloom', 0.3, p.trickSide * 0.4, 1.38)
        play('bloom', 0.25, 0, 2.07, 0.1)
      }
      if (
        time < 0 &&
        time >= -1 &&
        p.launch >= 0.15 &&
        last.launch < 0.15 &&
        p.launch <= time + 1.04
      )
        beep(645, 0.11, 977, 0.053)
      if (p.wave > last.wave) play('jelly', 0.47)
      if (p.bubble > last.bubble) play('flux', 0.36)
      if (p.fall > last.fall) beep(360, 0.8, 53, 0.13)
      if (last.fall && !p.fall) play('flux', 0.27, 0, 1.37)
      if (p.notice === 'Tracker blocked' && p.show > last.show) play('bloom', 0.37, 0, 1.7)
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
      if (p.hop > last.hop) beep(155, 0.11, 250, 0.04)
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
      if (tier(p) > tier(last)) {
        const note = [0, 660, 880, 1175][tier(p)]
        beep(note, 0.15, note * 1.5, 0.061)
        play('bloom', 0.21, 0, note / 660, 0.05)
      }
      if (p.lastLap > last.lastLap) {
        const notes =
          place === 1
            ? [1, 1.25, 1.5, 2, 1.875, 2, 2.5]
            : place > 3
              ? [1.5, 1.25, 1, 1.125, 1]
              : [1, 1.25, 1.5, 2]
        for (const [i, n] of notes.entries()) {
          play('bloom', 0.37, 0, n, i * 0.14)
          if (place && place <= 3) play('aurora', 0.28, 0, n * 0.75, i * 0.14)
        }
      }
    }
    previous = { ...p }
  }
}
