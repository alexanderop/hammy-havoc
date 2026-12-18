import { describe, it, expect } from 'vitest'
import { tracks, course } from '../src/race/tracks/registry'
import { validateTrack } from '../src/race/tracks/validation'
import { controls, laps, race, step, tick } from '../src/race/simulation'
import { parseFrame, parseJoin, raceProtocol, catalogue } from '../src/race/protocol'
import { eventRace, goldenPaw, nextRound, settleCup, cupOrder } from '../src/race/grandPrix'

describe.each(tracks)('$name', (track) => {
  it('keeps the circuit continuous and placements on the road', () => {
    validateTrack(track)
    expect(track.gates.length).toBeGreaterThanOrEqual(3)
    expect(track.gates.length).toBeLessThanOrEqual(4)
    expect(track.boxes.filter((box) => box.stacked)).toHaveLength(2)
    expect(() => validateTrack({ ...track, coins: [{ d: track.length + 1, x: 0 }] })).toThrow(
      'Coin',
    )
  })
  it('accepts only matching layouts and ordered timer counts', () => {
    const state = race(1, 0, track)
    const frame = () =>
      parseFrame(JSON.stringify({ room: 'ABCDE', host: 0, id: 0, started: true, state }))
    expect(frame()?.state).toEqual(state)
    state.fingerprint += 'bad'
    expect(frame()).toBeUndefined()
    state.fingerprint = track.fingerprint
    state.coinTimers.push(0)
    expect(frame()).toBeUndefined()
  })
  it.each([0, 1, 2])('finishes every bot on level %i', (level) => {
    const state = race(level, 0, track)
    let seed = 5
    const draw = () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647
    while (state.time < 300 && state.drivers.some((p) => !p.finish)) step(state, [], draw)
    for (const p of state.drivers) {
      expect(p.lapTimes).toHaveLength(laps)
      expect(p.d).toBeCloseTo(track.length * laps)
      expect(p.finish).toBeGreaterThan(0)
    }
  })
  it('clears each ramp and lands on the road at cruising and boosted speeds', () => {
    for (const r of track.ramps)
      for (const speed of [30, 54, 76]) {
        const state = race(1, 0, track)
        const p = state.drivers[0]
        state.time = 1
        state.drivers = [p]
        Object.assign(p, { bot: false, d: r - 0.1, x: 0, speed, boost: speed > 60 ? 1 : 0 })
        const input = { ...controls(), gas: true }
        step(state, [input])
        expect(p.vy).toBeGreaterThan(0)
        expect(p.gliding).toBe(track.gliders.includes(r))
        for (let i = 0; i < 5 / tick && p.vy; i++) {
          input.steer = Math.max(
            -1,
            Math.min(1, track.bendAt(p.d + 10) * 20 - p.x * 0.12 - p.side * 0.04),
          )
          step(state, [input])
          expect(p.fall).toBe(0)
        }
        expect(p.air).toBe(0)
        expect(p.d).toBeGreaterThan(r + 30)
      }
  })
})
it('shares a four-race grid, freezes points once and resets transient controls and pickups', () => {
  let state = eventRace(goldenPaw.id, 1, 1)
  state.drivers[0].bot = false
  state.drivers[1].bot = false
  state.drivers[0].character = 'zombie'
  state.drivers[1].character = 'princess'
  const roster = state.drivers.map((p) => [p.name, p.character])
  for (const [round, id] of goldenPaw.tracks.entries()) {
    expect(state.track).toBe(id)
    expect(state.drivers.map((p) => [p.name, p.character])).toEqual(roster)
    expect(state.coinTimers).toEqual(course(id).coins.map(() => 0))
    expect(state.boxTimers).toEqual(course(id).boxes.map(() => 0))
    expect(state.readyAt.Crown).toBe(30)
    state.boxTimers[0] = 12
    state.readyAt.Crown = 90
    expect(state.drivers[0].power).toBe('')
    expect(nextRound(state)).toBeUndefined()
    state.drivers[0].power = 'Star'
    state.coinTimers[0] = 23
    state.drivers[0].d = state.drivers[1].d = course(id).length * laps
    state.drivers[0].finish = 100
    state.time = 120
    settleCup(state)
    expect(state.cup?.awarded).toBe(false)
    state.drivers[1].finish = 94
    settleCup(state)
    settleCup(state)
    expect(state.cup?.points[1]).toBe(15 * (round + 1))
    expect(cupOrder(state)[0].id).toBe(1)
    const next = nextRound(state)
    if (round === 3) {
      expect(next).toBeUndefined()
      const rematch = nextRound(state, true)
      expect(rematch?.cup?.points).toEqual(roster.map(() => 0))
      expect(rematch?.drivers.map((p) => [p.name, p.character])).toEqual(roster)
    } else if (next) state = next
    else throw new Error('Round failed to advance')
  }
})
it('rejects unknown circuits, incompatible builds and mismatched cup rounds', () => {
  const join = {
    name: 'Pip',
    character: 'princess',
    car: 'buggy',
    room: '',
    skin: 0,
    level: 1,
    protocol: raceProtocol,
    catalogue,
    event: goldenPaw.id,
  }
  expect(parseJoin(JSON.stringify(join))).toEqual(join)
  expect(() => parseJoin(JSON.stringify({ ...join, character: 'unknown' }))).toThrow()
  expect(() => parseJoin(JSON.stringify({ ...join, event: 'bad' }))).toThrow()
  expect(() => parseJoin(JSON.stringify({ ...join, catalogue: 'old' }))).toThrow()
  const state = eventRace(goldenPaw.id, 1, 0)
  if (state.cup) state.cup.round = 3
  expect(
    parseFrame(JSON.stringify({ room: 'ABCDE', host: 0, id: 0, started: true, state })),
  ).toBeUndefined()
})
it('uses the moving press height at the crossing for collisions', () => {
  const track = course('inferno-foundry')
  const press = track.presses[0]
  for (const down of [true, false]) {
    const state = race(1, 0, track)
    const p = state.drivers[0]
    Object.assign(p, { d: press.d - 0.1, x: press.x, speed: 45, bot: false })
    state.time = (down ? Math.PI : 2 * Math.PI) / 2.7 - tick
    step(state, [])
    expect(p.stun > 0).toBe(down)
  }
})

it('crosses the plank without jumping and recovers on solid road after missing the bridge', () => {
  const track = course('willow-creek')
  const state = race(1, 0, track)
  const p = state.drivers[0]
  state.drivers = [p]
  state.time = 1
  p.lapTimes = [40]
  const [start, end] = track.breaks[0]
  Object.assign(p, { bot: false, d: track.length + track.ramps[0] - 0.2, x: 7, speed: 45 })
  step(state, [])
  expect(p.vy).toBe(0)
  p.d = track.length + start + 2
  step(state, [])
  expect(p.fall).toBe(0)
  p.x = 0
  step(state, [])
  expect(p.fall).toBeGreaterThan(0)
  for (let i = 0; i < 120; i++) step(state, [{ ...controls(), gas: true }])
  expect(p.fall).toBe(0)
  expect(p.d).toBeGreaterThan(track.length + end)
  expect(p.lapTimes).toEqual([40])
})
it('allows a slow player to finish before the online grace period closes', () => {
  const state = eventRace(goldenPaw.id, 1, 1)
  const [a, b] = state.drivers
  a.bot = b.bot = false
  a.finish = 100
  a.d = 3 * course(state.track).length
  state.time = 144.99
  settleCup(state)
  expect(nextRound(state)).toBeUndefined()
  state.time = 145
  settleCup(state)
  expect(nextRound(state)?.track).toBe(goldenPaw.tracks[1])
  expect(state.cup?.points[0]).toBe(15)
})
