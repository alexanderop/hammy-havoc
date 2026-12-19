import { durations, scoreChoices, standardRules } from '../src/customRules'
import { simulationHz } from '../src/performance'
import { rangerFit } from '../src/rangerFit'
import { describe, it, expect } from 'vitest'
import {
  Game,
  pt,
  trace,
  terrain,
  add,
  sub,
  len,
  type Pilot,
  spawnPoints,
  joinPlayer,
  standings,
} from '../src/game'

import { arenas } from '../src/maps/registry'
const squareMaps = arenas.flatMap((a, i) => (a.depth(a.radius(4)) === a.radius(4) ? [i] : []))
function match(mode = 0, map = 0, players = 4) {
  return new Game({ players, map, mode, skin: 0, level: 1, name: 'Hammy', online: false, room: '' })
}
function advance(g: Game, seconds: number) {
  for (let i = 0; i < seconds * 60; i++) g.step(1 / 60)
}
describe('jetpack', () => {
  function flight() {
    const game = match()
    game.state.players.length = 1
    game.blocks = []
    const hero = game.state.players[0]
    hero.p = pt()
    const fly = (held: boolean, frames: number) => {
      game.inputs[0].fly = held
      for (let n = 0; n < frames; n++) game.step(1 / 60)
    }
    return { game, hero, fly }
  }

  it('cuts thrust after 1.5 seconds and requires a fresh press after a full ground refill', () => {
    const { hero, fly } = flight()
    fly(true, 89)
    expect(hero.jet).toBe(true)
    fly(true, 1)
    expect(hero.fuel).toBe(0)
    expect(hero.jet).toBe(false)
    expect(hero.p.y).toBe(13)
    for (let n = 0; n < 90 && hero.p.y > 0; n++) {
      expect(hero.fuel).toBe(0)
      fly(true, 1)
    }
    expect(hero.p.y).toBe(0)
    fly(true, 59)
    expect(hero.fuel).toBeCloseTo(50)
    fly(false, 1)
    fly(true, 58)
    expect(hero.jet).toBe(false)
    expect(hero.fuel).toBeLessThan(100)
    fly(true, 1)
    expect(hero.fuel).toBe(100)
    fly(true, 300)
    expect(hero.p.y).toBe(0)
    fly(false, 1)
    fly(true, 1)
    expect(hero.p.y).toBeGreaterThan(0)
  })

  it('shares one tank across bursts and never recharges while coasting', () => {
    const { hero, fly } = flight()
    fly(true, 45)
    expect(hero.fuel).toBeCloseTo(50)
    fly(false, 36)
    expect(hero.p.y).toBeGreaterThan(0)
    expect(hero.v.y).toBeLessThan(0)
    expect(hero.fuel).toBeCloseTo(50)
    fly(true, 45)
    expect(hero.fuel).toBe(0)
    expect(hero.p.y).toBeGreaterThan(0)
    fly(false, 240)
    expect(hero.fuel).toBe(100)
    fly(true, 1)
    expect(hero.jet).toBe(true)
  })

  it('refills on raised platforms and never on contact with a ceiling', () => {
    const { game, hero, fly } = flight()
    game.blocks = [
      { x: 0, z: 0, w: 6, d: 6, h: 2 },
      { x: 0, z: 0, w: 6, d: 6, bottom: 6, h: 7 },
    ]
    hero.p.y = 2
    fly(true, 90)
    expect(hero.p.y + rangerFit.height).toBeCloseTo(6)
    expect(hero.fuel).toBe(0)
    fly(false, 10)
    expect(hero.fuel).toBe(0)
    fly(false, 140)
    expect(hero.p.y).toBe(2)
    expect(hero.fuel).toBe(100)
  })
})

describe('arena rules', () => {
  it('uses cover for both collisions and visibility', () => {
    const g = match()
    g.state.players.length = 1
    const p = g.state.players[0]
    p.p = pt(1, 0, 13)
    g.inputs[0].forward = 1
    advance(g, 1)
    expect(p.p.z).toBeCloseTo(9.52)
    expect(trace(pt(1, 1, 13), pt(0, 0, -1), terrain(0))).toBeCloseTo(4)
    g.inputs[0].fly = true
    advance(g, 1.3)
    expect(p.p.y).toBeGreaterThan(7)
    expect(p.p.z).toBeLessThan(5)
    expect(p.fuel).toBeLessThan(70)
    g.inputs[0].fly = false
    advance(g, 2.4)
    expect(p.fuel).toBeGreaterThan(15)
    expect(p.fuel).toBeLessThan(100)
    advance(g, 1)
    expect(p.fuel).toBe(100)
  })
  it('absorbs hits with shields, awards a KO and respawns the opponent', () => {
    const g = match()
    g.blocks = []
    g.state.players.length = 2
    joinPlayer(g.state, 1, 1, 'Friend')
    const [a, b] = g.state.players
    a.p = pt(0, 0, 10)
    b.p = pt(0.96, 0, 0)
    b.immune = 0
    a.pitch = -0.08
    g.fire(a)
    expect(b.shield).toBe(81)
    expect(b.life).toBe(60)
    for (let i = 0; i < 14; i++) g.fire(a)
    expect(b.dead).toBeGreaterThan(0)
    expect(a.score).toBe(1)
    advance(g, 3)
    expect(b.life).toBe(60)
    expect(b.shield).toBe(90)
    expect(b.immune).toBeGreaterThan(0)
  })
  it('stops scoring when contested, ends on 30 seconds, and freezes results', () => {
    const g = match(1)
    g.state.players.length = 2
    joinPlayer(g.state, 1, 1, 'Friend')
    const [a, b] = g.state.players
    a.p = pt()
    b.p = pt(3)
    advance(g, 3)
    expect(a.score).toBe(0)
    expect(g.state.owner).toBe(-2)
    b.p = pt(15)
    advance(g, 31)
    expect(g.state.winner).toBe(0)
    const remaining = g.state.time
    advance(g, 1)
    expect(g.state.time).toBe(remaining)
  })
  for (const mode of [0, 1])
    for (const map of [...arenas.keys()].filter((i) => arenas[i].modes.includes(mode)))
      it('finishes with active bots on map ' + map + ' mode ' + mode, () => {
        const g = match(mode, map)
        advance(g, 181)
        expect(g.state.winner).not.toBe(-1)
        expect(standings(g.state)[0].score).toBeGreaterThan(0)
        for (const p of g.state.players) expect(Number.isFinite(p.p.x + p.p.z + p.p.y)).toBe(true)
      })
})

function sightline(game: Game, p: Pilot, q: Pilot) {
  const delta = sub(q.p, p.p)
  const distance = len(delta)
  const eye = add(p.p, pt(0, rangerFit.camera))
  return trace(eye, add(pt(), delta, 1 / distance), game.blocks, distance) >= distance
}

describe.each(squareMaps)('arena geometry on map %i', (map) => {
  it('adds room, cover and supplies as the roster grows', () => {
    const duel = match(0, map, 2)
    const standard = match(0, map, 4)
    const large = match(0, map, 8)
    expect(standard.state.radius * 2).toBe(84)
    for (const [a, b] of [
      [duel, standard],
      [standard, large],
    ]) {
      expect(b.state.radius).toBeGreaterThan(a.state.radius)
      expect(b.blocks.length).toBeGreaterThan(a.blocks.length)
      expect(b.state.pads.length).toBeGreaterThan(a.state.pads.length)
    }
  })
  it('lets all four human players leave their starting positions before seeing each other', () => {
    const game = match(0, map, 4)
    for (const id of [1, 2, 3]) joinPlayer(game.state, id, id, 'Guest ' + id)
    const { players, radius } = game.state
    for (const p of players) {
      game.inputs[p.id].forward = 1
      game.inputs[p.id].yaw = p.yaw
    }
    for (let i = 0; i < 90; i++) {
      game.step(1 / 60)
      for (const p of players) {
        for (const q of players.slice(p.id + 1)) expect(sightline(game, p, q)).toBe(false)
      }
    }
    for (const p of players) expect(len(p.p)).toBeLessThan(radius - 14)
  })
  it('gives four players time to run before encountering a nearby bot', () => {
    const game = match(0, map)
    const [me, ...bots] = game.state.players
    game.inputs[0].forward = 1
    let nearby = Infinity
    for (let frame = 1; frame <= 60 * 7; frame++) {
      game.step(1 / 60)
      const visible = bots.filter((bot) => !bot.dead && sightline(game, me, bot))
      if (frame <= 90) expect(visible).toHaveLength(0)
      if (frame === 120) expect(me.p.z).toBeLessThan(game.state.radius - 18)
      if (visible.some((bot) => len(sub(bot.p, me.p)) < 24)) {
        nearby = frame / 60
        break
      }
    }
    expect(nearby).toBeGreaterThan(3)
    expect(nearby).toBeLessThan(7)
  })
  it.each([2, 3, 4, 5, 6, 7, 8])(
    'provides clear, screened starts and stable pickups for %i players',
    (count) => {
      const game = match(0, map, count)
      const { players, radius } = game.state
      expect(players).toHaveLength(count)
      expect(players.filter((p) => p.bot)).toHaveLength(count - 1)
      expect(game.inputs).toHaveLength(count)
      for (const p of players) {
        for (const q of players.slice(p.id + 1)) expect(sightline(game, p, q)).toBe(false)
      }
      game.inputs[0].forward = -1
      advance(game, 0.6)
      expect(players[0].p.z).toBeCloseTo(radius - 0.55)
      for (const [x, z] of spawnPoints(radius))
        expect(trace(pt(x, 10, z), pt(0, -1), game.blocks, 11, 0.55)).toBeCloseTo(10)
      for (const { p } of game.state.pads) {
        expect(Math.max(Math.abs(p.x), Math.abs(p.z)) + 0.9).toBeLessThan(radius)
        for (const offset of [pt(), pt(0.9), pt(-0.9), pt(0, 0, 0.9), pt(0, 0, -0.9)]) {
          const y = 10 - trace(pt(p.x + offset.x, 10, p.z + offset.z), pt(0, -1), game.blocks)
          expect(y).toBeCloseTo(p.y)
        }
      }
    },
  )
})

describe.each(squareMaps.filter((map) => arenas[map].terrain(42).some((b) => b.kind === 'step')))(
  'stairs on map %i',
  (map) => {
    it('lets players run up each flight of steps without jet fuel', () => {
      const game = match(0, map)
      const player = game.state.players[0]
      const starts = game.blocks.filter((b) => b.kind === 'step' && b.h <= 0.24)
      if (arenas[map].architecture === 'freight') expect(starts.length).toBeGreaterThan(0)
      else expect(starts).toHaveLength(4)
      for (const step of starts) {
        const next = game.blocks.find(
          (b) => b.kind === 'step' && b.x === step.x && Math.abs(b.h - step.h * 2) < 0.001,
        )!
        const direction = Math.sign(next.z - step.z)
        player.p = pt(step.x, 0, step.z - direction * 1.1)
        player.v = pt()
        const i = { ...game.inputs[0], forward: -direction }
        const count = game.blocks.filter((b) => b.kind === 'step' && b.x === step.x).length
        for (let n = 0; n < Math.ceil(((count * step.d + 2.2) * 60) / 8.7); n++)
          game.move(player, i, 1 / 60)
        expect(player.p.y).toBeCloseTo((count + 1) * step.h)
      }
    })
  },
)

it.each([0, 1, 2.1, 9, Infinity, Number.NaN])(
  'falls back to a four player match for bad count %s',
  (count) => {
    expect(match(0, 0, count).state.players).toHaveLength(4)
  },
)

describe('Zone Control scoring', () => {
  it.each(scoreChoices(1))('wins on the exact tick of %i seconds of control', (target) => {
    const game = match(1, 0, 2)
    const s = game.state
    s.rules = { ...standardRules(1), target }
    const [owner, opponent] = s.players
    owner.p = pt()
    opponent.bot = false
    opponent.p = pt(6, 0, 0)
    for (let tick = 1; tick < target * simulationHz; tick++) game.step(1 / simulationHz)
    expect(s.winner).toBe(-1)
    game.step(1 / simulationHz)
    expect(s.winner).toBe(owner.id)
    opponent.p = pt(3, 0, 0)
    game.step(1 / simulationHz)
    expect(owner.score).toBe(target)
  })
})

it.each(durations)('ends a tied match at exactly %i seconds', (seconds) => {
  const game = match(0, 0, 2)
  game.state.players[1].bot = false
  game.state.time = seconds
  for (let tick = 1; tick < seconds * simulationHz; tick++) game.step(1 / simulationHz)
  expect(game.state.winner).toBe(-1)
  game.step(1 / simulationHz)
  expect(game.state.winner).toBe(-2)
  expect(game.state.time).toBeCloseTo(0, 12)
})
