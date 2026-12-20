import { arenaSlot } from '../src/maps/registry'
import { leg, rail } from '../src/maps/bloomworks/definition'
import { oddballMode, escortMode } from '../src/matchRules'
import { describe, it, expect } from 'vitest'
import { Game, input, pt } from '../src/game'
import { basin, ctfMode, deathmatchMode, modes } from '../src/catalog'
import { movePilot } from '../src/prediction/movePilot'
import { standardRules, scoreChoices, type Rules } from '../src/customRules'
import {
  parseClientMessage,
  joinRequest,
  parseRoomMessage,
  welcomeFrame,
  updateFrame,
} from '../src/roomProtocol'

function custom(mode: number, changes: Partial<Rules> = {}) {
  const rules: Rules = {
    ...standardRules(mode),
    seconds: 60,
    target: scoreChoices(mode)[0],
    respawn: 1,
    ...changes,
  }
  const game = new Game({
    mode,
    rules,
    players: 4,
    map: mode === oddballMode ? 0 : mode === escortMode ? arenaSlot('bloomworks')! : basin,
    name: 'Test',
    skin: 0,
    level: 1,
    room: 'ABCDE',
    online: true,
  })
  for (const player of game.state.players) {
    player.bot = false
    player.immune = 0
  }
  return game
}
describe('custom game settings', () => {
  it.each(modes.map((name, mode) => ({ name, mode })))(
    'ends $name at its custom target',
    ({ mode }) => {
      const game = custom(mode)
      const { state: s } = game
      const p = s.players[0]
      expect(s.time).toBe(60)
      const target = scoreChoices(mode)[0]
      if (s.escort) {
        Object.assign(s.escort, { setup: 0, distance: leg - 0.01 })
        p.p = rail(leg - 0.01)
        game.step(1 / 60)
        expect(s.escort.delivered).toBe(true)
        for (let i = 0; i < 150; i++) game.step(1 / 60)
        expect(s.escort.first).toBe(leg)
        s.escort.setup = 0
        s.time = 0
      } else if (s.ctf) {
        p.p = { ...s.ctf.flags[1].home }
        game.step(1 / 60)
        p.p = { ...s.ctf.flags[0].home }
      } else if (s.teamScores) s.teamScores[0] = target
      else p.score = target
      game.step(1 / 60)
      expect(s.winner).toBe(0)
    },
  )
  it('keeps custom respawn delays independent from match time', () => {
    const game = custom(deathmatchMode)
    const [p, q] = game.state.players
    game.combat.damage(p, q, 200, {
      kind: 'pulse',
      id: 0,
      ko: false,
      start: p.p,
      end: q.p,
      hit: -1,
    })
    expect(q.dead).toBe(1)
    for (let n = 0; n < 61; n++) game.step(1 / 60)
    expect(q.dead).toBe(0)
    expect(game.state.time).toBeCloseTo(59, 1)
    game.state.time = 0.01
    game.step(1 / 60)
    expect(game.state.winner).toBe(0)
  })
  it('keeps No Move bots from picking up the ball or contesting the zone', () => {
    for (const mode of [oddballMode, 1]) {
      const game = custom(mode, { bots: 3 })
      const { state } = game
      const bot = state.players[1]
      bot.bot = true
      bot.p = pt()
      bot.v = pt(15, 9, 0)
      game.step(1 / 60)
      expect(bot.p).toEqual(pt())
      if (state.ball) expect(state.ball.carrier).toBe(-1)
      else expect(state.owner).toBe(-1)
    }
  })
  it('restores custom movement in welcome and update frames without resending the rules every tick', () => {
    const game = custom(0, { speed: 150, lowGravity: true, bots: 3 })
    const welcome = parseRoomMessage(welcomeFrame(game, 0))
    if (!welcome || !('options' in welcome)) throw new Error('Missing custom welcome')
    expect(welcome.state.rules).toEqual(game.options.rules)
    const frame = updateFrame(game.state, [])
    expect(frame).not.toContain('"rules"')
    const update = parseRoomMessage(frame, welcome)!
    expect(update.state.rules).toEqual(game.options.rules)
    function move(s: typeof game.state) {
      const p = s.players[0]
      p.p = pt(0, 4)
      for (let n = 0; n < 10; n++) movePilot(p, { ...input(), forward: 1 }, 1 / 60, s, [])
      return p.p
    }
    const normal = move(custom(0).state)
    const actual = move(update.state)
    expect(actual.z).toBeCloseTo(normal.z * 1.5)
    expect(actual.y).toBeGreaterThan(normal.y)
  })
  it('rejects invalid limits and ignores rule overrides on public and guest joins', () => {
    const options = { ...custom(ctfMode).options, room: '' }
    const join = joinRequest(options)
    expect(parseClientMessage(join).options.rules).toEqual(options.rules)
    expect(parseClientMessage(joinRequest(options, 'quick')).options.rules).toBeUndefined()
    expect(
      parseClientMessage(joinRequest({ ...options, room: 'ABCDE' })).options.rules,
    ).toBeUndefined()
    for (const bad of [
      { target: 25 },
      { seconds: -1 },
      { respawn: 0 },
      { speed: 1000 },
      { bots: 4 },
      { lowGravity: 1 },
      { extra: true },
    ]) {
      expect(() =>
        parseClientMessage(
          JSON.stringify({ ...JSON.parse(join), rules: { ...options.rules, ...bad } }),
        ),
      ).toThrow()
    }
  })
})
