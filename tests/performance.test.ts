import { describe, expect, it } from 'vitest'
import { FrameMeter, RenderScale, frameBudget, targetFps } from '../src/performance'
import { basin } from '../src/catalog'
import { Game } from '../src/game'
import { frameReport } from './frameReport'

describe('frame timing', () => {
  it('counts completed frames and reports a hitch without smoothing it away', () => {
    const meter = new FrameMeter()
    for (let t = 0; t <= 900; t += 10) meter.sample(t)
    expect(meter.sample(1000)).toEqual({ fps: 91, worst: 100 })
    meter.reset()
    expect(meter.sample(9000)).toBeUndefined()
    for (let i = 1; i < 60; i++) meter.sample(9000 + i * frameBudget)
    expect(meter.sample(10000)?.fps).toBe(60)
  })

  it('catches a slow window even when the average exceeds 60 FPS', () => {
    const times = [0]
    for (let i = 0; i < 300; i++) times.push(times[i] + (i >= 90 && i < 150 ? 20 : 10))
    const report = frameReport(times)
    expect(report.fps).toBeGreaterThan(targetFps)
    expect(report.minimumFps).toBe(50)
    expect(report.worstMs).toBe(20)
    expect(() => frameReport(times.slice(0, 60))).toThrow()
    expect(() => frameReport([...times, times[300]])).toThrow()
  })

  it('reports an isolated missed frame even when every rolling window passes', () => {
    const times = Array.from({ length: 300 }, (_, i) => i * 8 + (i > 120 ? 12 : 0))
    const report = frameReport(times)
    expect(report.minimumFps).toBeGreaterThan(60)
    expect(report.p99Ms).toBeLessThan(frameBudget)
    expect(report.worstMs).toBeGreaterThan(frameBudget)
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
    const start = performance.now()
    for (let i = 0; i < targetFps; i++) {
      match.step(1 / targetFps)
      match.shots.length = 0
    }
    windows.push((performance.now() - start) / targetFps)
  }
  expect(Math.max(...windows)).toBeLessThan(frameBudget / 4)
})
