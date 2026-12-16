import { describe, it, expect } from 'vitest'
import { parseRoomMessage, updateFrame } from '../src/roomProtocol'
import { Game, pt, joinPlayer } from '../src/game'
import { basin } from '../src/catalog'
import { valleySites } from '../src/valleySites'
import { crossing, stormCenter, sandBlocks } from '../src/valley'

function match(mode = 0, players = 4) {
  const game = new Game({
    map: basin,
    players,
    mode,
    skin: 0,
    level: 1,
    name: 'Pip',
    online: true,
    room: 'VALLEY',
  })
  const s = game.state,
    v = s.valley!
  for (const p of s.players) joinPlayer(s, p.id, p.skin, p.name)
  const step = (frames = 1) => {
    for (let n = 0; n < frames; n++) game.step(1 / 60)
  }
  return { game, s, v, step, p: s.players[0], input: game.inputs[0] }
}
describe('Sunspire wildlife', () => {
  it.each([1, -1])(
    'starts one synchronized crossing for approaching traffic on side %i',
    (side) => {
      const { game, s, v, step, p } = match()
      s.vehicles[0].p = crossing(s, side)
      p.ride = 0
      step(10)
      expect(v.herd.side).toBe(side)
      expect(v.herd.chase).toBe(0)
      const frame = parseRoomMessage(updateFrame(s, []), {
        id: p.id,
        options: game.options,
        layout: game.layout,
      })
      expect(frame?.state.valley?.herd).toEqual(v.herd)
      expect(v.serial).toBe(1)
      expect(p.ride).toBe(0)
    },
  )
  it('announces the return of Chomp after the mothership collects him', () => {
    const { s, v, step } = match()
    s.chomp!.wait = 22
    step()
    expect(v.message).toMatch(/mothership/)
    step(1150)
    expect(v.message).toMatch(/ticking/)
    step(180)
    expect(s.chomp!.wait).toBe(0)
    expect(v.chompTaken).toBe(false)
  })
})

describe('Basin encounters', () => {
  it.each([2, 4, 8])('operates both pads and the cargo lift with %i players', (players) => {
    const { s, v, step, p, input } = match(0, players)
    const { sky, mine } = valleySites(s.radius)
    for (const site of sky) {
      p.p = { ...site.foot }
      input.take = true
      step()
      expect(p.p.y).toBe(38)
      p.slots[0].reserve = 0
      input.take = true
      step()
      expect(p.slots[0].reserve).toBeGreaterThan(0)
      p.p = { ...site.back }
      input.take = true
      step()
      expect(p.p.y).toBeCloseTo(site.foot.y)
    }
    p.p = { ...mine, y: mine.y + 0.1 }
    step(390)
    expect(p.p.y).toBeCloseTo(mine.y + 8)
    expect(v.passports[0].found & 4).toBe(4)
    expect(v.passports[1].found).toBe(0)
    expect(p.score).toBe(0)
    step(330)
    expect(p.p.y).toBeCloseTo(mine.y + 0.1)
  })
  it('shares timed drops and restricts gravity to Free for All', () => {
    const { s, v, p, input, step } = match()
    v.clock = 17.68
    step(3)
    expect(v.supplies).toHaveLength(1)
    p.p = { ...v.supplies[0].p }
    input.take = true
    step()
    expect(v.supplies).toHaveLength(0)
    v.clock = 38
    p.p.y = 9
    p.v.y = 0
    step()
    expect(p.v.y).toBeCloseTo(-10 / 60)
    v.clock = 51
    step()
    expect(p.v.y).toBeCloseTo(-36 / 60)
    const team = match(2)
    team.v.clock = 38
    team.step()
    expect(team.v.event).toBe('')
    expect(s.players[0].fuel).toBe(100)
  })
  it('uses the same visibility cutoff for anyone on either side of the dust front', () => {
    const { v, s, step } = match()
    v.clock = 98
    step()
    const center = stormCenter(s)
    const close = { ...center, x: center.x - 12 }
    const far = { ...center, x: center.x - 24 }
    expect(sandBlocks(s, center, close)).toBe(false)
    expect(sandBlocks(s, center, far)).toBe(true)
    expect(sandBlocks(s, far, center)).toBe(true)
    v.clock = 110
    step()
    expect(sandBlocks(s, center, far)).toBe(false)
  })
  it('leaves a stationary delivery that only one player can claim', () => {
    const { s, v, step, game } = match()
    v.clock = 22.99
    step()
    const drop = v.supplies[0]
    step(60)
    expect(drop.p).not.toEqual(v.robot)
    for (const p of s.players.slice(0, 2)) {
      p.p = { ...drop.p }
      p.slots[0].reserve = 0
      game.inputs[p.id].take = true
    }
    step()
    expect(v.supplies).toHaveLength(0)
    expect(s.players[0].slots[0].reserve).toBeGreaterThan(0)
    expect(s.players[1].slots[0].reserve).toBe(0)
  })
  it('keeps a flag carrier on the ground and refuses an occupied landing pad', () => {
    const { s, p, input, step, v } = match(2)
    const pad = valleySites(s.radius).sky[0]
    p.p = { ...pad.foot }
    s.ctf!.flags[1].carrier = p.id
    input.take = true
    step()
    expect(p.p.y).toBeCloseTo(pad.foot.y)
    s.ctf!.flags[1].carrier = -1
    s.players[1].p = { ...pad.deck }
    input.take = true
    step()
    expect(p.p.y).toBeCloseTo(pad.foot.y)
    expect(v.passports[0].toast).toBe('Pad occupied')
  })
  it('plays the log, refills once, awards a cosmetic and recovers gear', () => {
    const { s, v, p, input, step } = match()
    const { lab, gas, casino, wreck } = valleySites(s.radius)
    for (const at of [lab, gas, casino, wreck]) {
      p.p = { ...at }
      input.take = true
      step()
    }
    expect(v.passports[0].log).toBeGreaterThan(0)
    expect(v.vending).toBeGreaterThan(v.clock)
    expect(v.passports[0].color).toMatch(/^#/)
    expect(p.slots[p.slot].kind).toBe('sniper')
    expect(p.score).toBe(0)
  })
})

describe('Valley safety and timing', () => {
  function crew(mode = 0) {
    const m = match(mode),
      buggy = m.s.vehicles[0]
    buggy.p = crossing(m.s, 1)
    const seats = ['driver', 'gunner', 'passenger'] as const
    seats.forEach((seat, id) => {
      m.s.players[id].seat = seat
      m.s.players[id].ride = 0
    })
    m.v.clock = 25
    return { ...m, buggy }
  }
  it('warns a crew before lifting and returning all three in the same seats', () => {
    const { s, v, buggy, step } = crew()
    const start = { ...buggy.p }
    step(90)
    expect(v.wild.tractor.index).toBe(0)
    expect(v.wild.tractor.caught).toBe(false)
    step(150)
    expect(buggy.p.y).toBeGreaterThan(7)
    step(120)
    expect(buggy.p.y).toBeCloseTo(0)
    expect(Math.hypot(start.x - buggy.p.x, start.z - buggy.p.z)).toBeCloseTo(5)
    expect(s.players.filter((p) => p.ride === 0).map((p) => p.seat)).toEqual([
      'driver',
      'gunner',
      'passenger',
    ])
  })
  it('finds another landing when a pilot runs under a descending buggy', () => {
    const { s, v, buggy, step } = crew()
    step(318)
    expect(v.wild.tractor.caught).toBe(true)
    const visitor = s.players[3]
    visitor.p = { ...v.wild.tractor.end }
    step(28)
    expect(v.wild.tractor.caught).toBe(false)
    expect(Math.hypot(visitor.p.x - buggy.p.x, visitor.p.z - buggy.p.z)).toBeGreaterThan(3)
  })
  it('lets drivers escape and never takes a flag crew', () => {
    const free = crew()
    free.input.forward = 1
    free.step(180)
    expect(free.v.wild.tractor.index).toBe(-1)
    const team = crew(2)
    team.s.ctf!.flags[1].carrier = 0
    team.step(180)
    expect(team.v.wild.tractor.index).toBe(-1)
  })
  it('warns before a sandworm erupts, then lets the group separate', () => {
    const { s, p, v, step } = match()
    p.p = crossing(s, 1)
    s.players[1].p = { ...p.p, z: p.p.z - 5 }
    step(120)
    expect(v.wild.worm.start).toBeGreaterThan(0)
    expect(p.p.y).toBeCloseTo(0)
    s.players[1].p.z -= 12
    step(52)
    expect(p.p.y).toBeGreaterThan(2)
    expect(s.players[1].p.y).toBeCloseTo(0)
  })
  it('allows the crab to release a pilot and retreat and the ape to throw a boulder', () => {
    const { s, p, v, step } = match()
    const { lake, cave } = valleySites(s.radius)
    p.immune = 0
    p.p = { ...lake }
    step(4)
    expect(v.wild.king.grip).toBe(0)
    step(182)
    expect(v.wild.king.grip).toBe(-1)
    expect(v.wild.king.hidden).toBe(true)
    p.p = { ...cave, x: cave.x - 3 }
    step(103)
    expect(v.wild.ape.throwAt).toBeGreaterThan(3)
    expect(p.p.y).toBeGreaterThan(1)
  })
  it('times the storm and the eclipse and lets the twister lift only vacant cars', () => {
    const { v, s, step, p } = match()
    v.clock = 70
    step()
    expect(v.event).toBe('eclipse')
    v.clock = 95
    step()
    expect(v.event).toBe('sand')
    p.ride = 0
    v.clock = 121
    step(240)
    expect(v.event).toBe('tornado')
    expect(s.vehicles[0].p.y).toBe(0)
    expect(s.vehicles[2].p.y).toBeGreaterThan(5)
    step(140)
    expect(s.vehicles[2].p.y).toBe(0)
  })
  it('breaks a sign for all players and restores it after traffic leaves', () => {
    const { s, v, step } = match()
    s.vehicles[0].p = { ...valleySites(s.radius).signs[0] }
    s.vehicles[0].v.z = 10
    step()
    expect(v.broken[0]).toBeGreaterThan(17)
    s.vehicles[0].p = { ...s.vehicles[0].home }
    v.clock += 19
    step()
    expect(v.broken[0]).toBeLessThan(v.clock)
  })
  it('collects all three only once, persists through respawn and resets on a new occupant', () => {
    const { s, p, v, step } = match()
    for (const spot of valleySites(s.radius).crabs) {
      p.p = { ...spot }
      step()
    }
    expect(v.passports[0].found).toBe(7)
    p.dead = 0.01
    step()
    expect(v.passports[0].found).toBe(7)
    joinPlayer(s, 0, 1, 'Friend')
    expect(v.passports[0].found).toBe(0)
  })
  it('scores saucers separately from KOs and ends the wave at six', () => {
    const { s, p, v, step, game } = match(3)
    expect(v.wave.length).toBe(6)
    step()
    p.first = true
    for (const u of v.wave) {
      p.p = pt(u.p.x, 14, u.p.z + 12)
      p.yaw = 0
      p.pitch = Math.atan2(u.p.y - 15.45, 12)
      p.slots[0].ammo = 24
      for (let n = 0; n < 5; n++) game.fire(p)
      expect(u.hp).toBe(0)
    }
    expect(p.kos).toBe(0)
    step()
    expect(s.winner).toBe(0)
    expect(match(2).v.wave).toHaveLength(0)
  })
})
