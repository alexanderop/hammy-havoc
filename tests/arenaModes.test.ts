import { describe, it, expect } from 'vitest'
import { Game, joinPlayer, pt, type Shot, type Pilot } from '../src/game'
import { won } from '../src/flags'
import { ctfMode, coast, deathmatchMode, fiestaMode } from '../src/catalog'
import { gear } from '../src/equipment'
import { accuracy, earned, unlocks } from '../src/report'
import { parseRoomMessage, welcomeFrame } from '../src/roomProtocol'
import type { TeamPing } from '../src/party'
function match(mode = deathmatchMode) {
  const game = new Game({
    mode,
    map: coast,
    players: 4,
    online: true,
    name: 'Player',
    level: 1,
    skin: 0,
    room: 'ABCDE',
  })
  for (const player of game.state.players) {
    player.bot = false
    player.immune = 0
  }
  return game
}
function hit(game: Game, attacker: Pilot, target: Pilot, amount = 200) {
  const shot: Shot = {
    kind: 'pulse',
    id: attacker.id,
    ko: false,
    start: attacker.p,
    end: target.p,
    hit: -1,
  }
  game.combat.damage(attacker, target, amount, shot)
}
describe('Team Deathmatch and match reports', () => {
  it('ignores friendly hits, awards one assist, counts effective damage and keeps team points on slot changes', () => {
    const game = match()
    const { state: s } = game
    const [red, blue, partner] = s.players
    expect(s.ctf).toBeUndefined()
    hit(game, red, partner)
    expect(partner.shield).toBe(90)
    hit(game, partner, blue, 25)
    hit(game, partner, blue, 10)
    hit(game, red, blue)
    expect(red.report.dealt).toBe(115)
    expect(blue.report).toMatchObject({ taken: 150, deaths: 1 })
    expect(earned(red.report)).toContain('first')
    expect(earned(partner.report)).toEqual(['assist'])
    expect(partner.report.assists).toBe(1)
    expect(s.teamScores).toEqual([1, 0])
    joinPlayer(s, 0, 1, 'Late', game.spawns[0])
    expect(s.players[0].report.dealt).toBe(0)
    expect(s.teamScores).toEqual([1, 0])
    hit(game, partner, partner)
    expect(s.teamScores).toEqual([1, 0])
    expect(partner.report.deaths).toBe(1)
  })
  it('ends at 25 for the entire winning team and resolves timeout ties', () => {
    const game = match()
    const s = game.state
    s.teamScores = [24, 17]
    hit(game, s.players[2], s.players[1])
    game.step(1 / 60)
    expect(s.winner).toBe(0)
    expect(won(s, 2)).toBe(true)
    expect(won(s, 1)).toBe(false)
    const tie = match()
    tie.state.time = 0.01
    tie.step(1 / 60)
    expect(tie.state.winner).toBe(-2)
  })
  it('persists counters through respawn but expires assists and resets streaks', () => {
    const game = match()
    const [a, b, c, d] = game.state.players
    hit(game, c, b, 30)
    for (let n = 0; n < 370; n++) game.step(1 / 60)
    hit(game, a, b)
    hit(game, a, d)
    expect(c.report.assists).toBe(0)
    expect(earned(a.report)).toEqual(['first', 'double', 'long'])
    for (let n = 0; n < 170; n++) game.step(1 / 60)
    hit(game, b, a)
    expect(earned(b.report)).toContain('revenge')
    expect(a.report).toMatchObject({ best: 2, streak: 0, deaths: 1 })
    expect(b.report.deaths).toBe(1)
    expect(unlocks(a, true, 10, 100)).toEqual(
      expect.arrayContaining(['debut', 'victor', 'veteran', 'century', 'double']),
    )
    expect(unlocks(a, true, 10, 100)).not.toContain('flawless')
  })
  it('tracks actual hits, misses and medals in the serialized match report', () => {
    const game = match()
    const [a, b] = game.state.players
    a.p = pt(0, 0, 10)
    b.p = pt(0, 0, 4)
    a.first = true
    a.yaw = a.pitch = 0
    game.combat.fire(a, [])
    a.yaw = Math.PI
    game.combat.fire(a, [])
    expect(accuracy(a.report)).toBe('50%')
    hit(game, a, b)
    expect(parseRoomMessage(welcomeFrame(game, 0))?.state.players[0].report).toEqual(a.report)
  })
})
describe('Fiesta', () => {
  it('deals two distinct, stocked slots on spawn and join, changes primary on respawn and scores KOs', () => {
    const game = match(fiestaMode)
    const s = game.state
    joinPlayer(s, 1, 0, 'Newcomer', game.spawns[1])
    for (const p of s.players) {
      expect(p.slots[0].kind).not.toBe(p.slots[1].kind)
      for (const slot of p.slots) expect(slot.ammo).toBe(gear[slot.kind].size)
    }
    const [a, b] = s.players
    const first = b.slots[0].kind
    hit(game, a, b)
    for (let i = 0; i < 165; i++) game.step(1 / 60)
    expect(b.slots[0].kind).not.toBe(first)
    expect(b.slots[0].kind).not.toBe(b.slots[1].kind)
    expect(b.report.deaths).toBe(1)
    expect(a.score).toBe(1)
    a.score = 9
    hit(game, a, b)
    game.step(1 / 60)
    expect(s.winner).toBe(a.id)
  })
})
describe('Team signals', () => {
  it.each([deathmatchMode, ctfMode])(
    'marks a visible rival once, leaves a fixed point and respects cover in mode %i',
    (mode) => {
      const game = match(mode)
      const [p, q] = game.state.players
      p.p = pt(10, 0, 12)
      q.p = pt(10, 0, 7)
      game.blocks = []
      const marks: TeamPing[] = []
      game.onPing = (mark) => marks.push(mark)
      Object.assign(game.inputs[0], { first: true, yaw: 0, pitch: 0, ping: true })
      game.step(1 / 60)
      expect(marks[0]).toMatchObject({ from: 0, enemy: true, at: { z: 7 } })
      q.p.z = 6
      game.inputs[0].ping = true
      game.step(1 / 60)
      expect(marks).toHaveLength(1)
      expect(marks[0].at.z).toBe(7)
      for (let n = 0; n < 95; n++) game.step(1 / 60)
      game.blocks = [{ x: 10, z: 9, w: 3, d: 1, h: 5 }]
      game.inputs[0].ping = true
      game.step(1 / 60)
      expect(marks[1]).toMatchObject({ enemy: false, at: { z: 9.5 } })
    },
  )
  it('does not send a signal in a solo mode', () => {
    const game = match(fiestaMode)
    game.onPing = () => {
      throw new Error('Unexpected mark')
    }
    game.inputs[0].ping = true
    game.step(1 / 60)
    expect(game.inputs[0].ping).toBe(false)
  })
})

it('a free teammate follows a rally while enemies are out of range', () => {
  const game = match()
  const [p, q, bot, enemy] = game.state.players
  p.p = pt(11, 0, 15)
  bot.p = pt(7, 0, 10)
  bot.bot = true
  q.p = pt(-32, 0, -32)
  enemy.p = pt(-34, 0, -34)
  Object.assign(game.inputs[0], { first: true, yaw: 0, pitch: -0.39, ping: true })
  let rally = pt()
  game.onPing = (mark) => {
    rally = mark.at
  }
  game.step(1 / 60)
  const before = Math.hypot(rally.x - bot.p.x, rally.z - bot.p.z)
  for (let i = 0; i < 50; i++) game.step(1 / 60)
  expect(Math.hypot(rally.x - bot.p.x, rally.z - bot.p.z)).toBeLessThan(before)
})

it('credits a driving assist once and distinguishes posthumous KOs and streak shutdowns', () => {
  const game = match()
  const [a, b, driver, d] = game.state.players
  a.ride = driver.ride = 0
  a.seat = 'gunner'
  driver.seat = 'driver'
  hit(game, driver, b, 20)
  b.report.streak = 5
  hit(game, a, b)
  expect(driver.report.assists).toBe(1)
  expect(earned(driver.report)).toEqual(expect.arrayContaining(['assist', 'driver']))
  expect(earned(a.report)).toContain('shutdown')
  hit(game, d, a)
  hit(game, a, d)
  expect(earned(a.report)).toContain('grave')
  expect(a.report.streak).toBe(0)
})
