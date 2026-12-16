// Run manually with pnpm exec tsx tests/survival.ts. No rendering or network jitter.
import { maps } from '../src/catalog'
import { Game } from '../src/game'

function median(frames: number[]) {
  frames.sort((a, b) => a - b)
  const middle = Math.floor(frames.length / 2)
  const lower = Math.floor((frames.length - 1) / 2)
  return frames.length > 0 ? ((frames[lower] + frames[middle]) / 120).toFixed(2) : '—'
}

function sample(players: number) {
  const breaks: number[] = []
  const knockouts: number[] = []
  let multi = 0
  let recovered = 0
  for (const map of maps.keys()) {
    for (const mode of [0, 1]) {
      const game = new Game({
        players,
        map,
        mode,
        name: 'Bench',
        online: false,
        room: '',
        level: 1,
        skin: 0,
      })
      const pilots = game.state.players
      pilots[0].bot = true
      const encounters = pilots.map(() => ({
        first: 0,
        last: -Infinity,
        attackers: new Set<number>(),
        broken: false,
      }))
      for (let frame = 0; game.state.winner === -1; frame++) {
        if (frame > 181 * 60) throw new Error('Match timed out')
        game.shots.length = 0
        game.step(1 / 60)
        for (const shot of game.shots) {
          if (shot.hit < 0) continue
          const fight = encounters[shot.hit]
          if (frame - fight.last > 5 * 60) {
            fight.first = frame
            fight.attackers.clear()
          }
          fight.last = frame
          if (shot.id >= 0 && shot.id !== shot.hit) fight.attackers.add(shot.id)
          if (shot.crack) {
            breaks.push(frame - fight.first)
            fight.broken = true
          }
          if (shot.ko) {
            knockouts.push(frame - fight.first)
            if (fight.attackers.size > 1) multi++
            fight.last = -Infinity
            fight.broken = false
          }
        }
        for (const pilot of pilots) {
          const fight = encounters[pilot.id]
          if (pilot.dead) {
            fight.last = -Infinity
            fight.broken = false
          } else if (fight.broken && pilot.shield > 0) {
            recovered++
            fight.broken = false
          }
        }
      }
    }
  }
  return {
    players,
    breaks: breaks.length,
    medianBreakSec: median(breaks),
    recovered,
    knockouts: knockouts.length,
    medianKnockoutSec: median(knockouts),
    multi,
  }
}
console.table([2, 4, 6, 8].map((players) => sample(players)))
