import { atDeadline } from './deadline'
import { arenaDefinition } from '../src/maps/registry'
import { describe, expect, it } from 'vitest'
import { Game, joinPlayer, pt, trace } from '../src/game'
import { basin, ctfMode, maps } from '../src/catalog'
import { dropFlag, flagReturnTime, won } from '../src/flags'
import { boarding, crew, joinHostVehicle } from '../src/vehicles'
import { underSight } from '../src/combat'
import { barrierCooldown, barrierDuration, syncWalls } from '../src/basinSystems'

function match(count = 4, map = basin, bots = false) {
  const g = new Game({
    players: count,
    map,
    mode: ctfMode,
    level: 1,
    skin: 5,
    name: 'Pip',
    room: '',
    online: false,
  })
  const s = g.state,
    c = s.ctf!
  if (!bots) for (const p of s.players) joinPlayer(s, p.id, p.skin, p.name)
  const [red, blue, ally] = s.players
  const [south, north] = c.flags
  const step = (frames = 1) => {
    for (let n = 0; n < frames; n++) g.step(1 / 60)
  }
  return { g, s, c, red, blue, ally, south, north, step }
}
describe('Capture the Flag', () => {
  it.each(
    maps
      .map((name, map) => ({ name, map }))
      .filter(({ map }) => arenaDefinition(map).modes.includes(ctfMode)),
  )('fields even teams with reachable stands on $name', ({ map }) => {
    const { g, s, c } = match(5, map)
    expect(g.options.players).toBe(6)
    expect(s.players.map((p) => p.team)).toEqual([0, 1, 0, 1, 0, 1])
    for (const p of [...s.players, ...c.flags]) {
      expect(trace(pt(p.p.x, 13, p.p.z), pt(0, -1), g.blocks, 14)).toBeCloseTo(13, 1)
    }
  })
  it('requires the home flag, credits the whole team, and freezes after the third capture', () => {
    const { red, blue, ally, s, c, north, south, step } = match()
    red.p = { ...north.home }
    blue.p = { ...south.home }
    step()
    expect(north.carrier).toBe(red.id)
    expect(south.carrier).toBe(blue.id)
    red.p = { ...south.home }
    blue.p = pt()
    step()
    expect(c.scores).toEqual([0, 0])
    blue.dead = 2
    step()
    expect(south.dropped).toBe(15)
    ally.p = { ...south.p }
    step()
    expect(south.dropped).toBe(0)
    expect(c.scores).toEqual([1, 0])
    for (let n = 0; n < 2; n++) {
      red.p = { ...north.home }
      step()
      red.p = { ...south.home }
      step()
    }
    expect(red.score).toBe(3)
    expect(ally.score).toBe(0)
    expect(won(s, ally.id)).toBe(true)
    expect(won(s, blue.id)).toBe(false)
    const time = s.time
    step(120)
    expect(s.time).toBe(time)
  })
  it('drops at ground level on disconnect, permits handoffs and resets unattended flags', () => {
    const { g, s, c, north, red, ally, step } = match()
    red.p = { ...north.p }
    step()
    red.p = pt(0, 9, 0)
    dropFlag(s, red, g.blocks)
    expect(north.p).toEqual(pt())
    ally.p = pt()
    step()
    expect(north.carrier).toBe(ally.id)
    dropFlag(s, ally, g.blocks)
    red.p = pt(-15)
    ally.p = pt(15)
    expect(atDeadline(flagReturnTime, step, () => !!north.dropped)).toEqual([true, false, false])
    expect(c.flags[1].p).toEqual(north.home)
    expect(north.dropped).toBe(0)
  })
  it('enters sudden death on a tie, then ends on capture or a draw', () => {
    const { s, c, step, red, south, north } = match()
    s.time = 0.001
    step()
    expect(c.overtime).toBe(true)
    expect(s.time).toBe(60)
    red.p = { ...north.p }
    step()
    red.p = { ...south.home }
    step()
    expect(s.winner).toBe(0)
    const tie = match()
    tie.s.time = 0
    tie.step()
    tie.s.time = 0
    tie.step()
    expect(tie.s.winner).toBe(-2)
  })
  it('does not target allies, damage allied vehicles, or allow an enemy gunner', () => {
    const { s, g, red, blue, ally, step } = match()
    red.p = pt(0, 0, 12)
    red.first = true
    red.pitch = 0
    blue.p = pt(12)
    ally.p = pt(0, 0, 6)
    ally.immune = 0
    expect(underSight(red, s.players, g.blocks)).toBe(false)
    g.fire(red)
    expect(ally.shield).toBe(90)
    const buggy = s.vehicles[0]
    buggy.p = pt()
    ally.ride = 0
    blue.p = pt(0, 0, 3)
    expect(boarding(blue, s, g.blocks)).toBeUndefined()
    const hull = buggy.hull
    s.orbs.push({
      id: 1,
      owner: red.id,
      kind: 'pop',
      p: pt(0, 1, 0),
      v: pt(),
      time: 0,
      attached: -2,
    })
    step()
    expect(buggy.hull).toBe(hull)
    expect(ally.shield).toBe(90)
  })
  it('reserves the third seat for allies and allows a passenger to bring home the flag', () => {
    const { g, s, red, blue, ally, south, north, c, step } = match(6)
    const car = s.vehicles[0],
      carrier = s.players[4]
    red.p = pt(car.p.x, 0, car.p.z + 2.6)
    g.inputs[red.id].take = true
    step()
    joinHostVehicle(s, ally.id)
    joinHostVehicle(s, blue.id)
    expect(blue.ride).toBe(-1)
    carrier.p = { ...north.home }
    step()
    expect(north.carrier).toBe(carrier.id)
    carrier.p = pt(car.p.x, 0, car.p.z + 2.6)
    g.inputs[carrier.id].take = true
    step()
    expect(crew(s, 0, 'passenger')).toBe(carrier)
    car.p = { ...south.home }
    step()
    expect(c.scores).toEqual([1, 0])
  })
  it('allows a ground vehicle capture and prevents flying off with a flag', () => {
    const { g, s, c, red, south, north, step } = match()
    red.p = { ...north.p }
    step()
    red.p = { ...s.vehicles[4].p }
    expect(boarding(red, s, g.blocks)).toBeUndefined()
    red.ride = 0
    s.vehicles[0].p = { ...south.home }
    step()
    expect(c.scores).toEqual([1, 0])
  })
  it('crews a buggy with a human driver and switches seats after the driver exits', () => {
    const { g, s, red, step } = match(4, basin, true)
    const v = s.vehicles[0]
    red.p = pt(v.p.x, 0, v.p.z + 2.6)
    g.inputs[0].take = true
    step(75)
    expect(crew(s, 0, 'gunner')?.team).toBe(red.team)
    g.inputs[0].take = true
    step(3)
    expect(crew(s, 0, 'driver')?.bot).toBe(true)
  })
  it('lets bots field both crews and aircraft, use mounted fire and score unassisted', () => {
    const { g, s, c, step } = match(8, basin, true)
    let fired = false
    const seen = new Set<string>()
    for (let n = 0; n < 60 * 360 && !c.scores.some(Boolean); n++) {
      step()
      for (const p of s.players)
        if (p.ride >= 0) seen.add(p.seat === 'gunner' ? 'gunner' : s.vehicles[p.ride].kind)
      fired ||= g.shots.some((shot) => shot.mount)
      g.shots.length = 0
    }
    expect(seen).toEqual(new Set(['gunner', 'buggy', 'skimmer', 'plane']))
    expect(fired).toBe(true)
    expect(c.scores.some(Boolean)).toBe(true)
  })
})

describe('Sunspire systems', () => {
  it('blocks sight and movement on both server and client and expires without trapping occupants', () => {
    const { g, s, red, blue, step } = match()
    const gate = s.systems![0]
    red.p = { ...gate.terminal }
    blue.p = pt(0, 0, gate.wall.z)
    g.inputs[0].take = true
    step()
    expect(gate.timer).toBe(0)
    blue.p.z += 6
    g.inputs[0].take = true
    step()
    const copy = structuredClone(s.systems!)
    const client = match().g.blocks
    syncWalls(client, copy)
    for (const blocks of [g.blocks, client])
      expect(trace(pt(0, 1, gate.wall.z + 6), pt(0, 0, -1), blocks, 10)).toBeCloseTo(5.7)
    g.inputs[1].yaw = 0
    g.inputs[1].forward = 1
    step(90)
    expect(blue.p.z).toBeGreaterThan(gate.wall.z)
    gate.timer = barrierCooldown + 0.001
    step(60)
    expect(blue.p.z).toBeLessThan(gate.wall.z)
    expect(g.blocks.some((b) => b.kind === 'screen')).toBe(false)
  })
  it('launches outbound pilots and folds the outer road without bouncing them back', () => {
    const { s, g, red, step } = match()
    const gate = s.systems![0]
    red.p = { ...gate.launch }
    g.inputs[0].forward = 1
    step(30)
    expect(red.p.z).toBeLessThan(gate.launch.z - 17)
    expect(red.p.y).toBeGreaterThan(5)
    red.p = { ...gate.portal }
    red.v = pt()
    red.warp = red.dash = 0
    g.inputs[0].forward = 0
    step(2)
    expect(red.p.z).toBeLessThan(-gate.portal.z)
    expect(red.warp).toBeGreaterThan(0)
  })
})

it.each([89, 90, 91])('checks a second team ping after %i ticks', (ticks) => {
  const { g, step } = match()
  let pings = 0
  g.onPing = () => {
    pings++
  }
  g.inputs[0].ping = true
  step(ticks)
  g.inputs[0].ping = true
  step()
  expect(pings).toBe(ticks < 90 ? 1 : 2)
})

it.each(['blocking', 'recharging'] as const)(
  'ends the Sunspire barrier %s phase on time',
  (phase) => {
    const { g, s, red, step } = match()
    const gate = s.systems![0]
    red.p = { ...gate.terminal }
    g.inputs[0].take = true
    step()
    if (phase === 'blocking') {
      expect(atDeadline(barrierDuration, step, () => g.blocks.includes(gate.wall))).toEqual([
        true,
        false,
        false,
      ])
    } else {
      expect(atDeadline(barrierDuration + barrierCooldown, step, () => !!gate.timer)).toEqual([
        true,
        false,
        false,
      ])
    }
  },
)
