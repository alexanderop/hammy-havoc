import { describe, expect, it } from 'vitest'
import { bendAt, gap, length, pose, ramps } from '../src/race/course'
import { parseFrame, parseAction, parseJoin } from '../src/race/protocol'
import {
  chassis,
  controls,
  driver,
  lap,
  laps,
  race,
  specs,
  standings,
  step,
  targetFor,
  tick,
  tier,
} from '../src/race/simulation'

function practice() {
  const state = race()
  state.time = 1
  const p = driver(0, { name: 'Pilot', car: 'buggy', skin: 0 }, false)
  state.drivers = [p]
  const input = { ...controls(), gas: true }
  function advance(seconds: number) {
    for (let i = 0; i < Math.round(seconds / tick); i++) step(state, [input])
  }
  return { state, p, input, advance }
}
describe('Aurora Run', () => {
  it('joins without a seam, and crossing the elevated bridge does not change progress', () => {
    expect(pose(-0.02).position.distanceTo(pose(0.02).position)).toBeCloseTo(0.04, 2)
    expect(pose(-0.02).rotation.angleTo(pose(0.02).rotation)).toBeLessThan(0.001)
    expect(gap(length - 10, 3)).toBeCloseTo(13)
    expect(gap(10, length - 3)).toBeCloseTo(-13)
    expect(pose(1063).position.y - pose(112).position.y).toBeGreaterThan(70)
    expect(gap(112, 1063)).toBeGreaterThan(900)
  })
  it('holds the grid, rewards a timed launch, then honors braking', () => {
    const { p, state, input, advance } = practice()
    state.time = -1.9
    input.gas = false
    advance(1.3)
    input.gas = true
    advance(0.5)
    expect(p.speed).toBe(0)
    advance(0.55)
    expect(p.boost).toBeGreaterThan(0)
    expect(p.speed).toBeGreaterThan(14)
    input.brake = true
    advance(0.6)
    expect(p.speed).toBe(0)
  })
  it('turns a charged slide into a speed boost only on release', () => {
    const { p, input, advance } = practice()
    p.d = 156
    p.speed = 44
    input.steer = 0.35
    input.drift = true
    advance(1.1)
    expect(tier(p)).toBe(1)
    expect(p.boost).toBe(0)
    input.drift = false
    advance(0.1)
    expect(p.boost).toBeGreaterThan(0.6)
    expect(tier(p)).toBe(0)
  })
  it('recovers off an open edge and cannot skip a lap', () => {
    const { p, advance } = practice()
    p.d = 455
    p.x = 13
    p.side = 17
    p.speed = 44
    advance(0.2)
    expect(p.fall).toBeGreaterThan(0)
    advance(1.2)
    expect(p.fall).toBe(0)
    expect(Math.abs(p.x)).toBeLessThan(1)
    expect(p.safe).toBeGreaterThan(0)
    expect(lap(p)).toBe(1)
  })
  it('rewards a new drift tap in flight and resets the stunt on touchdown', () => {
    const { p, input, advance } = practice()
    p.d = ramps[0] - 1
    p.speed = 50
    p.x = 1
    advance(0.17)
    expect(p.air).toBeGreaterThan(0)
    input.drift = true
    advance(0.1)
    expect(p.trick).toBe(true)
    input.drift = false
    advance(1.15)
    expect(p.air).toBe(0)
    expect(p.trick).toBe(false)
    expect(p.boost).toBeGreaterThan(1.5)
  })
  it('handles a hit across the lap seam, overheating and shield recovery', () => {
    const { p, input, state, advance } = practice()
    const q = driver(1, undefined, false)
    p.d = length - 12
    p.x = 0
    input.gas = false
    q.d = 6
    q.x = 0
    state.drivers.push(q)
    expect(targetFor(p, state)).toBe(q)
    input.fire = true
    advance(1.2)
    expect(q.stun).toBeGreaterThan(0)
    expect(p.kos).toBe(1)
    expect(p.vent).toBeGreaterThan(0)
    input.fire = false
    advance(3)
    expect(q.shield).toBe(specs[q.car].armor)
    expect(p.heat).toBe(0)
  })
  it('collects and consumes a core once, with bubble protection against a nearby Nova', () => {
    const { state, p, input, advance } = practice()
    p.x = 0
    p.d = 51
    p.speed = 44
    advance(0.08)
    expect(p.power).toBe('Surge')
    input.use = true
    advance(0.1)
    expect(p.power).toBe('')
    expect(p.boost).toBeGreaterThan(2)
    const q = driver(1, undefined, false)
    q.power = 'Aegis'
    q.d = 67
    state.drivers.push(q)
    step(state, [controls(), { ...controls(), use: true }])
    p.power = 'Nova'
    advance(0.1)
    expect(p.wave).toBeGreaterThan(0)
    expect(q.shield).toBe(specs[q.car].armor)
  })
  it.each(chassis)(
    'finishes a three-lap %s race with seven opponents and stable finish order',
    (car) => {
      const state = race(1)
      const p = driver(0, { car, skin: 0, name: 'Pip' }, false)
      state.drivers[0] = p
      for (let i = 0; i < 12_000; i++) {
        const bend = bendAt(p.d + 10)
        const steer = Math.min(1, Math.max(-1, bend * 28 - p.x * 0.12 - p.side * 0.04))
        step(state, [{ ...controls(), gas: true, steer, fire: true, use: !!p.power }])
      }
      const order = standings(state)
      expect(order).toHaveLength(8)
      for (const [i, q] of order.entries()) {
        expect(q.lapTimes).toHaveLength(laps)
        expect(q.finish).toBeGreaterThan(90)
        expect(q.d).toBeCloseTo(length * laps)
        if (i) expect(q.finish).toBeGreaterThanOrEqual(order[i - 1].finish)
      }
    },
  )
})
describe('race room messages', () => {
  it('roundtrips complete frames and rejects forged controls or incompatible grids', () => {
    const state = race(2)
    const frame = { room: 'ABC23', id: 0, host: 0, started: true, state }
    expect(parseFrame(JSON.stringify(frame))).toEqual(frame)
    state.drivers.pop()
    expect(parseFrame(JSON.stringify(frame))).toBeUndefined()
    expect(() => parseAction(JSON.stringify({ ...controls(), steer: 9 }))).toThrow()
    expect(() =>
      parseJoin(
        JSON.stringify({ car: 'plane', skin: 0, name: 'Test', level: 1, protocol: 1, room: '' }),
      ),
    ).toThrow()
  })
})
