import { atDeadline } from './deadline'
import { it, expect } from 'vitest'
import { Game, pt } from '../src/game'
import { oddballMode, ctfMode } from '../src/matchRules'
import { parseRoomMessage, welcomeFrame } from '../src/roomProtocol'
import { arenaSlot } from '../src/maps/registry'

function setup(mode = oddballMode, map = 0) {
  const game = new Game({
    mode,
    map,
    players: 4,
    online: true,
    name: 'Fern',
    room: 'ABCDE',
    level: 1,
    skin: 0,
  })
  for (const p of game.state.players) {
    p.bot = false
    p.immune = 0
  }
  const tick = (frames = 1) => {
    for (let i = 0; i < frames; i++) game.step(1 / 60)
  }
  return { game, tick, s: game.state, p: game.state.players[0], i: game.inputs[0] }
}
it('awards possession time, prevents firing, passes to a teammate and restores a room', () => {
  const { game, tick, s, p, i } = setup()
  p.p = pt()
  tick()
  i.fire = true
  tick(60)
  expect(s.teamScores).toEqual([1, 0])
  expect(p.slots[0].ammo).toBe(24)
  i.drop = true
  i.fire = false
  s.players[2].p = pt(0, 0, -6)
  tick(27)
  expect(s.ball?.carrier).toBe(2)
  expect(parseRoomMessage(welcomeFrame(game, 0))?.state.ball).toEqual(s.ball)
  tick(60)
  expect(s.teamScores).toEqual([2, 0])
  s.players[2].dead = 2
  tick()
  expect(s.ball?.carrier).toBe(-1)
})
it('resets the ball when thrown into a ravine', () => {
  const { s, tick, p, i } = setup(oddballMode, arenaSlot('frostline'))
  const ball = s.ball!
  ball.carrier = 0
  p.p = pt(0, 4.32, 12)
  i.yaw = Math.PI / 2
  i.drop = true
  tick(20)
  expect(ball.p.x).toBeGreaterThan(3)
  expect(ball.carrier).toBe(-1)
  tick(65)
  expect(ball.p).toEqual(ball.home)
  expect(ball.dropped).toBe(0)
})
it('throws a flag with momentum, then recovers it with a hook', () => {
  const { game, tick, s, p, i } = setup(ctfMode)
  const flag = s.ctf!.flags[1]
  game.blocks = []
  s.pads = []
  s.supplies = []
  p.p = pt()
  p.v.z = -8
  flag.carrier = 0
  i.drop = true
  tick()
  expect(flag.v.z).toBeLessThan(-12)
  expect(flag.carrier).toBe(-1)
  tick(40)
  i.first = i.grapple = true
  i.pitch = Math.atan2(flag.p.y + 0.65 - 2.04, p.p.z - flag.p.z)
  tick(20)
  expect(flag.carrier).toBe(0)
})
it.each(['skyfall-isles', 'tidebreak-cove', 'frostline'])(
  'bots actually claim and score on %s',
  (map) => {
    const game = new Game({
      mode: oddballMode,
      map: arenaSlot(map)!,
      players: 4,
      online: false,
      name: 'Fern',
      room: '',
      level: 1,
      skin: 0,
    })
    game.state.players[0].bot = true
    for (let f = 0; f < 1800 && !game.state.teamScores!.some(Boolean); f++) game.step(1 / 60)
    expect(game.state.teamScores!.some(Boolean)).toBe(true)
  },
)

it('lands through the Frostline lift by shooting a hook at its floor', () => {
  const { p, i, tick } = setup(oddballMode, arenaSlot('frostline'))
  p.p = pt(-5.35, 6.1, 26.35)
  p.v.y = -5
  i.pitch = -1.23
  i.first = i.grapple = true
  tick(25)
  expect(p.liftBypass).toBeGreaterThan(0)
  expect(p.p.y).toBeCloseTo(0.2)
})
it('validates deployables, vacant slots and knockback attribution on the wire', () => {
  const { game, p, i, s, tick } = setup()
  p.p = pt(0, 0, 15)
  i.drop = i.wall = i.repulse = true
  tick()
  expect(s.walls).toHaveLength(1)
  expect(s.drops).toHaveLength(1)
  expect(parseRoomMessage(welcomeFrame(game, 0))?.state.players[0].vacant).toBe(0)
  p.pushedBy = 6
  expect(parseRoomMessage(welcomeFrame(game, 0))).toBeUndefined()
  p.pushedBy = -1
  s.walls![0].owner = 6
  expect(parseRoomMessage(welcomeFrame(game, 0))).toBeUndefined()
})

it('a bot uses its own hook to retrieve an exposed enemy flag', () => {
  const { game, p, s, tick } = setup(ctfMode)
  game.blocks = []
  s.vehicles = []
  s.supplies = []
  s.pads = []
  p.bot = true
  p.p = pt()
  const flag = s.ctf!.flags[1]
  flag.p = pt(0, 0, -12)
  flag.dropped = 12
  tick()
  expect(p.grapple?.kind).toBe('flag')
  tick(18)
  expect(flag.carrier).toBe(0)
})
it('a threatened bot passes to a teammate away from the enemy', () => {
  const { game, p, s, tick } = setup()
  game.blocks = []
  p.p = pt()
  p.bot = true
  p.shield = 0
  p.sinceHit = 0
  s.ball!.carrier = 0
  s.players[1].p = pt(0, 0, -4)
  s.players[2].p = pt(6, 0, 0)
  tick(35)
  expect(s.ball?.carrier).toBe(2)
})

it('credits a repulsor ring-out without giving Oddball points for a knockout', () => {
  const { game, p, s, i, tick } = setup(oddballMode, arenaSlot('frostline'))
  p.p = pt(0, 4.32, 12)
  const enemy = s.players[1]
  enemy.p = pt(1.3, 4.32, 12)
  // Braking in flight leaves the target short of the far-side stairs.
  game.inputs[1].yaw = 0
  game.inputs[1].right = -1
  i.yaw = Math.PI / 2
  i.repulse = true
  tick(90)
  expect(enemy.dead).toBeGreaterThan(0)
  expect(p.kos).toBe(1)
  expect(s.teamScores).toEqual([0, 0])
})

it('returns an unattended Oddball to center at the deadline', () => {
  const { tick, s } = setup()
  const ball = s.ball!
  ball.p = pt(4, 1, 0)
  ball.dropped = 15
  expect(atDeadline(15, tick, () => ball.p.x)).toEqual([4, 0, 0])
})

it('allows the thrower to reclaim the ball when the lock expires', () => {
  const { tick, s, p } = setup()
  const ball = s.ball!
  ball.p = pt(0, 1, 0)
  p.p = pt()
  ball.dropped = 15
  ball.thrower = p.id
  ball.lock = 0.36
  expect(atDeadline(0.36, tick, () => ball.carrier)).toEqual([-1, p.id, p.id])
})
