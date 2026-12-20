import { describe, expect, it } from 'vitest'
import { FrameMeter, RenderScale, frameBudget, simulationHz, targetFps } from '../src/performance'
import { graphics, distant } from '../src/graphics'
import { basin } from '../src/catalog'
import { RenderMotion } from '../src/renderMotion'
import { Game } from '../src/game'
import { frameReport } from './frameReport'

describe('frame timing', () => {
  it('keeps Ultra above the fast display cap while still backing off under real load', () => {
    const scale = new RenderScale()
    for (let i = 0; i < 120; i++) scale.advance(1 / 120, true)
    for (let i = 0; i < 90; i++) scale.advance(1 / 90, true)
    expect(scale.value).toBe(1)
    expect(scale.highRefresh).toBe(true)
    const pixels = (name: Parameters<typeof graphics>[0]) => graphics(name, true, true, true).pixels
    expect(pixels('Ultra')).toBeGreaterThan(pixels('Balanced'))
    for (let i = 0; i < 60; i++) scale.advance(1 / 40, true)
    expect(scale.value).toBeLessThan(1)
  })
  it('reserves room for alternating shadow and reflection updates on wide high-refresh maps', () => {
    const fast = graphics('Balanced', true, true, false)
    const standard = graphics('Balanced', false, true, false)
    expect(3 * fast.shadowHz).toBeLessThanOrEqual(targetFps)
    expect(standard.shadowHz).toBe(60)
  })
  it('checks one-second windows independently for 60 and 120 FPS profiles', () => {
    const times = Array.from({ length: 121 }, (_, i) => (i <= 60 ? i * 18 : 1080 + (i - 60) * 7))
    expect(frameReport(times, 60).minimumFps).toBeCloseTo(1000 / 18)
    expect(frameReport(times).minimumFps).toBe(80)
  })
  it('avoids switching the distant body repeatedly while strafing at the boundary', () => {
    expect(distant(47 ** 2, 46, false)).toBe(true)
    expect(distant(44 ** 2, 46, true)).toBe(true)
    expect(distant(44 ** 2, 46, false)).toBe(false)
    expect(distant(40 ** 2, 46, true)).toBe(false)
  })
  it('counts completed frames and reports a hitch without smoothing it away', () => {
    const meter = new FrameMeter()
    for (let t = 0; t <= 900; t += 10) meter.sample(t)
    expect(meter.sample(1000)).toEqual({ fps: 91, worst: 100 })
    meter.reset()
    expect(meter.sample(9000)).toBeUndefined()
    for (let i = 1; i < targetFps; i++) meter.sample(9000 + i * frameBudget)
    expect(meter.sample(10_000)?.fps).toBe(120)
  })

  it('catches a slow window even when the average exceeds 120 FPS', () => {
    const times = [0]
    for (let i = 0; i < 480; i++) times.push(times[i] + (i >= 60 && i < 180 ? 10 : 5))
    const report = frameReport(times)
    expect(report.fps).toBeGreaterThan(targetFps)
    expect(report.minimumFps).toBe(100)
    expect(report.worstMs).toBe(10)
    expect(() => frameReport(times.slice(0, targetFps))).toThrow()
    expect(() => frameReport([...times, times[480]])).toThrow()
  })

  it('reports an isolated missed frame even when every rolling window passes', () => {
    const times = Array.from({ length: 300 }, (_, i) => i * 8 + (i > 120 ? 12 : 0))
    const report = frameReport(times)
    expect(report.minimumFps).toBeGreaterThan(targetFps)
    expect(report.p99Ms).toBeLessThan(frameBudget)
    expect(report.worstMs).toBeGreaterThan(frameBudget)
  })

  it('detects sustained high refresh and adapts to missed 120 Hz frames', () => {
    const scale = new RenderScale()
    const quality = scale.pixelBudget
    for (let i = 0; i < 120; i++) scale.advance((i % 3 ? 8.3 : 8.4) / 1000)
    expect(scale.target).toBe(120)
    expect(scale.value).toBe(1)
    expect(scale.pixelBudget).toBeLessThan(quality)
    for (let i = 0; i < 120; i++) scale.advance(i % 5 ? 1 / 120 : 1 / 60)
    expect(scale.value).toBeLessThan(1)
    for (let i = 0; i < 600; i++) scale.advance(1 / 60)
    expect(scale.target).toBe(60)
    expect(scale.pixelBudget).toBe(quality)
    expect(scale.value).toBe(1)
  })

  it('leaves headroom for recurring late frames even at a high average FPS', () => {
    const scale = new RenderScale()
    for (let i = 0; i < 450; i++) scale.advance(i % 15 ? 0.006 : 0.011)
    expect(scale.value).toBe(0.9)
    for (let i = 0; i < 900; i++) scale.advance(0.007)
    expect(scale.value).toBe(1)
  })

  it('responds to clusters of long frames without dropping below two steps at a high average', () => {
    const scale = new RenderScale()
    for (let i = 0; i < 450; i++) scale.advance(i % 6 ? 0.005 : 0.012)
    expect(scale.value).toBe(0.8)
    for (let i = 0; i < 1800; i++) scale.advance(0.007)
    expect(scale.value).toBe(1)
  })
  it('does not drop resolution for a 60 Hz panel with isolated short intervals', () => {
    const scale = new RenderScale()
    for (let i = 0; i < 300; i++) scale.advance(i % 30 ? 1 / 60 : 1 / 120)
    expect(scale.target).toBe(60)
    expect(scale.value).toBe(1)
  })

  it('responds to intermittent missed refreshes and restores quality cautiously', () => {
    const scale = new RenderScale()
    for (let i = 0; i < 60; i++) scale.advance((i % 2 ? 16.7 : 16.6) / 1000)
    expect(scale.value).toBe(1)
    for (let i = 0; i < 45; i++) scale.advance(i % 5 ? 1 / 60 : 1 / 30)
    expect(scale.value).toBeLessThan(1)
    for (let i = 0; i < 120; i++) scale.advance(1 / 25)
    expect(scale.value).toBe(0.6)
    for (let i = 0; i < 240; i++) scale.advance(1 / 60)
    expect(scale.value).toBe(0.6)
    for (let i = 0; i < 1500; i++) scale.advance(1 / 60)
    expect(scale.value).toBeCloseTo(1)
  })
})

// Runs even on CPU-only CI. Browser rendering has its own hardware test.
it('keeps eight-player Sunspire simulation within the frame budget', () => {
  const match = new Game({
    players: 8,
    map: basin,
    mode: 0,
    level: 2,
    name: 'Pip',
    skin: 0,
    online: false,
    room: '',
  })
  match.inputs[0].forward = 1
  match.inputs[0].fire = true
  const windows = []
  for (let second = 0; second < 10; second++) {
    /* oxlint-disable no-restricted-globals -- This CPU budget measures real time per simulation tick. */
    const start = performance.now()
    for (let i = 0; i < simulationHz; i++) {
      match.step(1 / simulationHz)
      match.shots.length = 0
    }
    windows.push((performance.now() - start) / simulationHz)
    /* oxlint-enable no-restricted-globals */
  }
  expect(Math.max(...windows)).toBeLessThan(frameBudget / 4)
})

describe('high-refresh movement', () => {
  const match = () =>
    new Game({
      players: 2,
      map: basin,
      mode: 0,
      level: 1,
      name: 'Pip',
      skin: 0,
      online: false,
      room: '',
    })

  it('draws distinct intermediate poses without moving simulation or changing aim', () => {
    const game = match()
    const motion = new RenderMotion()
    const pilot = game.state.players[0]
    const vehicle = game.state.vehicles[0]
    pilot.p.x = vehicle.p.x = 0
    vehicle.yaw = Math.PI - 0.1
    motion.capture(game.state)
    pilot.p.x = 0.1
    vehicle.p.x = 0.5
    vehicle.yaw = -Math.PI + 0.1
    const frame = motion.sample(game.state, 0.5)
    expect(frame.players[0].p.x).toBeCloseTo(0.05)
    expect(frame.vehicles[0].p.x).toBeCloseTo(0.25)
    expect(frame.vehicles[0].yaw).toBeCloseTo(Math.PI)
    expect(pilot.p.x).toBe(0.1)
    expect(vehicle.p.x).toBe(0.5)
    expect(motion.sample(game.state, 1).players[0].p.x).toBe(0.1)
  })

  it('smooths tumbling drops between packets without delaying a pickup', () => {
    const { state } = match()
    const motion = new RenderMotion()
    const pilot = state.players[0]
    state.drops = [{ id: 1, age: 0.1, p: { x: 0, y: 1, z: 0 }, v: pilot.v, slot: pilot.slots[0] }]
    const before = structuredClone(state)
    state.drops[0].age += 1 / 30
    state.drops[0].p.x = 0.2
    motion.captureRoom(before, state, 0, 100)
    const item = motion.sampleRoom(state, 100 + 1000 / 60).drops![0]
    expect(item.p.x).toBeCloseTo(0.1)
    expect(item.age).toBeCloseTo(0.1 + 1 / 60)
    expect(state.drops[0].p.x).toBe(0.2)
    state.drops.length = 0
    expect(motion.sampleRoom(state, 120).drops).toHaveLength(0)
  })

  it('snaps across gates, boarding and respawns', () => {
    const { state } = match()
    const motion = new RenderMotion()
    const pilot = state.players[0]
    motion.capture(state)
    pilot.p.x += 40
    expect(motion.sample(state, 0.5).players[0]).toBe(pilot)
    motion.capture(state)
    pilot.p.x += 1
    pilot.ride = 0
    expect(motion.sample(state, 0.5).players[0]).toBe(pilot)
    pilot.dead = 0.1
    motion.capture(state)
    pilot.dead = 0
    pilot.p.x += 1
    expect(motion.sample(state, 0.5).players[0]).toBe(pilot)
  })
})
