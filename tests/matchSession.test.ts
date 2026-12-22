import { describe, expect, it } from 'vitest'
import { Game, input } from '../src/game'
import { LocalMatch } from '../src/matchSession'
import { simulationHz } from '../src/performance'

const tick = 1 / simulationHz
function open(ticked?: () => boolean) {
  const options = { map: 0, mode: 0, players: 2, level: 0, skin: 0, name: 'Pip', room: '' }
  const game = new Game({ ...options, online: false }, undefined, 1, () => 0.5)
  return { game, match: new LocalMatch(game, ticked) }
}
const frame = (dt: number) => ({ now: 0, dt, highRefresh: true })

describe('a local match', () => {
  it('keeps a tap until a tick has used it on a fast display', () => {
    const { game, match } = open()
    const control = { ...input(), jump: true }
    expect(match.step(control, frame(tick * 0.4))).toBe(false)
    expect(match.step(control, frame(tick * 0.4))).toBe(false)
    expect(game.state.players[0].v.y).toBe(0)
    expect(match.step(control, frame(tick * 0.4))).toBe(true)
    expect(game.state.players[0].v.y).toBeGreaterThan(0)
  })

  it('runs the same number of ticks at any frame rate', () => {
    const times = [30, 60, 144].map((rate) => {
      const { game, match } = open()
      for (let n = 0; n < rate * 2; n++) match.step(input(), frame(1 / rate))
      return game.state.time
    })
    for (const time of times) expect(Math.abs(time - times[0])).toBeLessThan(tick * 1.5)
  })

  it('draws between ticks without touching the true state', () => {
    const { game, match } = open()
    const control = { ...input(), forward: 1 }
    for (let n = 0; n < 20; n++) match.step(control, frame(tick))
    match.step(control, frame(tick * 1.5))
    const { p } = game.state.players[0]
    const drawn = match.pose().players[0].p
    expect(drawn).not.toEqual(p)
    expect(Math.hypot(drawn.x - p.x, drawn.z - p.z)).toBeLessThan(0.5)
    expect(game.state.players[0].p).toBe(p)
  })

  it('stops as soon as a lesson is complete', () => {
    let ticks = 0
    const { match } = open(() => ++ticks === 2)
    match.step(input(), frame(tick * 5))
    expect(ticks).toBe(2)
  })

  it('hands over each shot once', () => {
    const { match } = open()
    const control = { ...input(), fire: true, fireTap: true }
    for (let n = 0; n < 30; n++) match.step(control, frame(tick))
    expect(match.takeShots().length).toBeGreaterThan(0)
    expect(match.takeShots()).toEqual([])
  })
})
