import { describe, expect, it } from 'vitest'
import { trace } from '../src/arena'
import { Game, pt } from '../src/game'
import { arenaSlot } from '../src/maps/registry'

function run(x: number, z: number, y = 0, mode = 0) {
  const match = new Game({
    map: arenaSlot('frostline')!,
    players: 4,
    mode,
    online: false,
    room: '',
    skin: 0,
    level: 1,
    name: 'Pip',
  })
  match.state.players.length = 1
  const p = match.state.players[0]
  p.p = pt(x, y, z)
  const controls = match.inputs[0]
  controls.yaw = 0
  return { match, p, controls, tick: () => match.step(1 / 60) }
}

describe.each([-1, 1])('Frostline from end %i', (s) => {
  it('walks both flights to the sniper perch without thrust', () => {
    const { p, controls, tick } = run(s * 16.6, s * 17)
    controls.forward = s
    for (let i = 0; i < 260 && p.p.z * s > -17; i++) tick()
    expect(p.p.z * s).toBeLessThanOrEqual(-17)
    expect(p.p.y).toBeCloseTo(8.64)
    expect(p.fuel).toBe(100)
  })
  it.each([0, 1])('lands on the upper route from the lift with forward input %i', (forward) => {
    const { p, controls, tick } = run(-5.35 * s, 26.6 * s)
    controls.forward = s
    for (let i = 0; i < 30 && !p.warp; i++) tick()
    expect(p.v.y).toBeGreaterThan(0)
    controls.forward = forward * s
    for (let i = 0; i < 120 && p.v.y !== 0; i++) tick()
    expect(p.p.y).toBeCloseTo(4.32)
    expect(p.fuel).toBe(100)
  })
  it('crosses the upper span and walks the lower gallery without jet fuel', () => {
    for (const [x, y] of [
      [0, 4.32],
      [-5.1, 0],
    ]) {
      const { p, controls, tick } = run(x * s, 20 * s, y)
      controls.forward = s
      for (let i = 0; i < 115; i++) tick()
      expect(p.p.z * s).toBeLessThan(5)
      expect(p.p.y).toBeCloseTo(y)
      expect(p.fuel).toBe(100)
    }
  })
  it('drops through the central opening into the sword room', () => {
    const { p, controls, tick } = run(2.2, 4 * s, 4.32)
    controls.forward = s
    for (let i = 0; i < 60 && p.p.y > 0; i++) tick()
    expect(p.p.y).toBe(0)
    expect(Math.abs(p.p.z)).toBeLessThan(4)
  })
  it('can jet back to the span from below the lower deck', () => {
    const { p, controls, tick } = run(0, 12 * s, 4.32)
    controls.right = s
    for (let frame = 0; frame < 44; frame++) tick()
    controls.right = -s
    controls.fly = true
    let low = p.p.y
    for (let frame = 0; frame < 135; frame++) {
      if (p.p.x * s < 1.6) {
        controls.right = 0
        if (p.p.y > 5) controls.fly = false
      }
      tick()
      low = Math.min(low, p.p.y)
    }
    expect(low).toBeLessThan(0)
    expect(p.p.y).toBeCloseTo(4.32)
    expect(Math.abs(p.p.x)).toBeLessThan(1.45)
    expect(p.report.deaths).toBe(0)
  })
  it('leaves open air beneath the crossing and respawns a fallen pilot once', () => {
    const { match, p, controls, tick } = run(0, 12 * s, 4.32)
    expect(trace(pt(0, 3, 12 * s), pt(0, -1), match.blocks, 15)).toBe(15)
    controls.right = s
    for (let i = 0; i < 90 && !p.dead; i++) tick()
    expect(p.dead).toBeGreaterThan(0)
    expect(p.p.y).toBeLessThan(-8)
    controls.right = 0
    for (let i = 0; i < 180; i++) tick()
    expect(p.dead).toBe(0)
    expect(p.p.y).toBeGreaterThanOrEqual(0)
    expect(p.report.deaths).toBe(1)
    expect(p.score).toBe(0)
  })
})
it('returns a carried flag as soon as its carrier falls into the ravine', () => {
  const { match, p, tick } = run(8, 12, 0, 2)
  const flag = match.state.ctf!.flags[1]
  flag.carrier = p.id
  for (let i = 0; i < 80 && !p.dead; i++) tick()
  expect(p.dead).toBeGreaterThan(0)
  expect(flag.carrier).toBe(-1)
  expect(flag.dropped).toBe(0)
  expect(flag.p).toEqual(flag.home)
})
