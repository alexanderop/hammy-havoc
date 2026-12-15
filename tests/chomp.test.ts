import { describe, it, expect } from 'vitest'
import { Game, joinPlayer, pt, add, sub, len } from '../src/game'
import { basin, coast, ctfMode } from '../src/catalog'
import { chompHealth, eggFlight, hatchTime } from '../src/chomp'
import { underSight } from '../src/combat'
import { equip } from '../src/equipment'
import { rides } from '../src/vehicles'

const options = {
  map: basin,
  players: 4,
  mode: 0,
  level: 0,
  skin: 5,
  name: 'Pip',
  online: false,
  room: '',
}
function arena() {
  const game = new Game({ ...options })
  const s = game.state,
    c = s.chomp!
  for (const p of s.players) {
    joinPlayer(s, p.id, p.skin, p.name)
    s.players[p.id].immune = 0
  }
  const [a, b, d, e] = s.players
  c.cool = 0
  const run = (frames = 1) => {
    for (let i = 0; i < frames; i++) game.step(1 / 60)
  }
  return { game, s, c, a, b, d, e, run }
}
describe('Major Chomp', () => {
  it('patrols only the center of Sunspire arena matches without taking a player slot', () => {
    const { s, c, run } = arena()
    expect(s.players).toHaveLength(4)
    const start = c.p
    run(240)
    expect(len(sub(c.p, start))).toBeGreaterThan(4)
    expect(len(c.p)).toBeLessThanOrEqual(5)
    expect(c.flight).toBe(0)
    expect(new Game({ ...options, mode: ctfMode }).state.chomp).toBeDefined()
    expect(new Game({ ...options, map: coast }).state.chomp).toBeUndefined()
    expect(new Game({ ...options, campaign: { mission: 1, stage: 0 } }).state.chomp).toBeUndefined()
  })
  it('ignores immune, hidden, distant and high-flying pilots, then locks on to a bot', () => {
    const { a, b, c, d, e, run } = arena()
    a.p = pt(4, 0, 2)
    a.immune = 2
    b.p = pt(10, 0, 17)
    d.p = pt(0, 7, 5)
    e.p = pt(0, 0, -28)
    run()
    expect(c.flight).toBe(0)
    e.p = pt(1, 0, -6)
    e.bot = true
    run()
    expect(c.flight).toBe(eggFlight)
    expect(c.mark).toEqual(pt(1, 0, -6))
  })
  it('leaves time to escape, launches grounded bystanders once and respects cover', () => {
    const { a, b, c, d, e, game, run } = arena()
    a.p = pt(0, 0, 8)
    b.p = pt(0, 0, 10)
    d.p = pt(-4, 0, 8)
    e.p = pt(-1, 0, 9)
    game.blocks = [{ x: -3, z: 8, w: 0.6, d: 5, h: 5 }]
    run()
    expect(c.mark).toEqual(a.p)
    a.p.z = 16
    run(80)
    expect(b.shield).toBe(90)
    e.p.y = 6
    run(16)
    expect(b.shield).toBe(35)
    expect(b.v.y).toBeGreaterThan(10)
    expect([a.shield, d.shield, e.shield]).toEqual([90, 90, 90])
    run(40)
    expect(b.shield).toBe(35)
  })
  it('hits a shared vehicle once and leaves the crew intact', () => {
    const { a, b, c, d, s, run } = arena()
    const car = s.vehicles[0]
    car.p = pt(0, 0, 10)
    a.ride = b.ride = d.ride = 0
    b.seat = 'gunner'
    d.seat = 'passenger'
    run()
    expect(c.mark).toEqual(car.p)
    run(96)
    expect(car.hull).toBe(rides.buggy.hull - 60)
    expect([a.shield, b.shield, d.shield]).toEqual([90, 90, 90])
  })
  it('does not credit environmental knockouts to a player and allows normal respawn', () => {
    const { s, a, run } = arena()
    a.p = pt(0, 0, 10)
    a.shield = 0
    a.life = 35
    a.sinceHit = 0
    run(96)
    expect(a.dead).toBeGreaterThan(0)
    expect(s.feed).toContain('Major Chomp')
    expect(s.players.every((p) => !p.kos && !p.score)).toBe(true)
    run(166)
    expect(a.dead).toBe(0)
    expect(a.life).toBe(60)
  })
  it('honors cover, cancels the egg on defeat and hatches at full health after 22 seconds', () => {
    const { a, c, game, s, run } = arena()
    a.p = pt(5, 0, 5)
    a.first = true
    a.yaw = a.pitch = 0
    a.slots[0] = equip('sniper')
    const wall = { x: 5, z: 3, w: 5, h: 7, d: 0.5 }
    game.blocks.push(wall)
    expect(underSight(a, s.players, game.blocks, c)).toBe(false)
    game.fire(a)
    expect(c.life).toBe(chompHealth)
    game.blocks.pop()
    a.slots[0] = equip('sniper')
    expect(underSight(a, s.players, game.blocks, c)).toBe(true)
    run()
    expect(c.flight).toBeGreaterThan(0)
    a.first = true
    a.pitch = 0
    for (let i = 0; i < 4; i++) game.fire(a)
    expect(c.life).toBe(0)
    expect(c.flight).toBe(0)
    expect(c.wait).toBe(hatchTime)
    expect(a.score).toBe(0)
    expect(a.kos).toBe(0)
    expect(underSight(a, s.players, game.blocks, c)).toBe(false)
    run(hatchTime * 60 - 1)
    expect(c.wait).toBeGreaterThan(0)
    expect(a.shield).toBe(90)
    run()
    expect(c.life).toBe(chompHealth)
    expect(c.wait).toBe(0)
    expect(c.cool).toBeGreaterThan(0)
  })
  it('accepts a close melee hit and splash damage', () => {
    const { a, c, game, s, run } = arena()
    a.p = add(c.p, pt(0, 0, 2.4))
    game.inputs[a.id].melee = true
    run(10)
    expect(c.life).toBe(chompHealth - 78)
    const before = c.life
    s.orbs.push({
      id: 9,
      owner: a.id,
      kind: 'pop',
      p: add(c.p, pt(0, 1)),
      v: pt(),
      time: 0,
      attached: -2,
    })
    run()
    expect(c.life).toBeLessThan(before)
  })
})
