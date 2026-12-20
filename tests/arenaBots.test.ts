import { describe, expect, it } from 'vitest'
import { Game, input, pt } from '../src/game'
import { arenas } from '../src/maps/registry'
import { noMove, standardRules } from '../src/customRules'
import { contact } from '../src/tracker'

const tick = 1 / 60
const wall = { x: 0, z: -6, w: 24, d: 1, h: 5 }

function duel() {
  const game = new Game({
    players: 2,
    map: 0,
    mode: 0,
    level: 1,
    skin: 0,
    name: 'Ranger',
    room: '',
    online: false,
  })
  const [player, bot] = game.state.players
  game.state.pads = []
  game.blocks = []
  player.immune = bot.immune = 0
  bot.p = pt(0, 0, 2)
  bot.yaw = 0
  player.p = pt(0, 0, -12)
  return { game, player, bot }
}

describe('No Move practice', () => {
  it.each(arenas.map((arena, map) => ({ name: arena.name, map, modes: arena.modes })))(
    'keeps targets idle on $name',
    ({ map, modes }) => {
      for (const mode of modes) {
        const game = new Game({
          map,
          mode,
          players: 6,
          level: 1,
          rules: { ...standardRules(mode), bots: noMove },
          online: false,
          room: '',
          name: 'Practice',
          skin: 0,
        })
        if (game.state.escort) game.state.escort.setup = 0
        const bots = game.state.players.slice(1)
        const before = bots.map((p) => ({ ...p.p }))
        for (let n = 0; n < 120; n++) game.step(tick)
        for (const [index, p] of bots.entries()) {
          expect(p.p).toEqual(before[index])
          expect(game.inputs[p.id]).toEqual({ ...input(), yaw: p.yaw, pitch: p.pitch })
          expect(p.kit?.active).not.toBe(true)
        }
        expect(game.shots).toHaveLength(0)
      }
    },
  )
  it('lets the player shoot a target and keeps its replacement idle', () => {
    const game = new Game({
      map: 0,
      mode: 0,
      players: 2,
      level: noMove,
      skin: 0,
      name: 'Practice',
      room: '',
      online: false,
    })
    const [player, bot] = game.state.players
    game.blocks = []
    player.p = pt(0, 0, 4)
    bot.p = pt(0, 0, -4)
    bot.life = 1
    bot.shield = bot.immune = 0
    Object.assign(game.inputs[0], { fire: true, first: true, pitch: -0.07, yaw: 0 })
    game.step(tick)
    expect(bot.dead).toBeGreaterThan(0)
    game.inputs[0].fire = false
    for (let n = 0; n < 180; n++) game.step(tick)
    expect(bot.dead).toBe(0)
    const position = { ...bot.p }
    game.inputs[0].forward = 1
    for (let n = 0; n < 60; n++) game.step(tick)
    expect(bot.p).toEqual(position)
    expect(player.p.z).toBeLessThan(4)
  })
})

describe('arena bot awareness', () => {
  it('cannot distinguish two silent opponents behind the same wall', () => {
    function opening(x: number) {
      const { game, player, bot } = duel()
      game.blocks = [wall]
      player.p.x = x
      expect(contact(bot, player)).toBeUndefined()
      game.step(tick)
      return game.inputs[bot.id]
    }
    expect(opening(-6)).toEqual(opening(6))
  })

  it('needs a cue to turn around for a silent opponent behind it', () => {
    const { game, player, bot } = duel()
    player.p.z = 12
    game.step(tick)
    expect(Math.abs(bot.yaw)).toBeLessThan(0.1)
    player.v.x = 2
    game.step(tick)
    expect(Math.abs(bot.yaw)).toBeGreaterThan(0.1)
    expect(game.inputs[bot.id].fire).toBe(false)
  })

  it('searches at the last sighting without following unseen turns or firing through cover', () => {
    function pursuit(x: number) {
      const { game, player, bot } = duel()
      player.p.x = 6
      game.step(tick)
      game.blocks = [wall]
      player.p.x = x
      for (let f = 0; f < 18; f++) {
        game.step(tick)
        expect(game.inputs[bot.id].fire).toBe(false)
      }
      return bot.yaw
    }
    expect(pursuit(-6)).toBeGreaterThan(0.2)
    expect(pursuit(-6)).toEqual(pursuit(6))
  })

  it('abandons a stale sighting when there is no new radar contact', () => {
    const { game, bot, player } = duel()
    player.p.x = 10
    game.bot(bot, tick)
    game.blocks = [wall]
    // Hold the pilot in place to isolate search direction from travel.
    for (let frame = 0; frame < 60; frame++) game.bot(bot, tick)
    expect(game.bot(bot, tick).yaw).toBeGreaterThan(0.06)
    for (let frame = 0; frame < 180; frame++) game.bot(bot, tick)
    expect(Math.abs(game.bot(bot, tick).yaw)).toBeLessThan(0.03)
  })
})

it('loses firing readiness after cover breaks line of sight', () => {
  const { game, bot } = duel()
  for (let n = 0; n < 24; n++) game.step(tick)
  expect(game.inputs[bot.id].fire).toBe(true)
  game.blocks = [wall]
  game.step(tick)
  expect(game.inputs[bot.id].fire).toBe(false)
  game.blocks = []
  game.step(tick)
  expect(game.inputs[bot.id].fire).toBe(false)
})

it('forgets a pursuit while a human occupies the seat', () => {
  const { game, player, bot } = duel()
  player.p.x = 6
  game.step(tick)
  bot.bot = false
  game.blocks = [wall]
  game.step(tick)
  bot.bot = true
  bot.yaw = 0
  game.step(tick)
  expect(Math.abs(bot.yaw)).toBeLessThan(0.03)
})

it('checks midfield again after finding an empty enemy spawn in a duel', () => {
  const { game, player, bot } = duel()
  player.dead = 60
  game.spawns[0] = pt(0, 0, -12)
  bot.p = pt()
  let checkedSpawn = false
  for (let n = 0; n < 60 * 8; n++) {
    game.step(tick)
    if (bot.p.z < -10) checkedSpawn = true
    if (checkedSpawn && bot.p.z > -3) break
  }
  expect(checkedSpawn).toBe(true)
  expect(bot.p.z).toBeGreaterThan(-3)
})

it('replays a seeded opening and varies routes across different seeds', () => {
  function opening(seed: number) {
    const game = new Game(
      {
        players: 4,
        map: 0,
        mode: 0,
        level: 1,
        skin: 0,
        name: 'Ranger',
        room: '',
        online: false,
      },
      undefined,
      seed,
    )
    for (let n = 0; n < 180; n++) game.step(tick)
    return game.state.players.slice(1).map((p) => p.p)
  }
  expect(opening(42)).toEqual(opening(42))
  expect(opening(42)).not.toEqual(opening(98_765))
})
