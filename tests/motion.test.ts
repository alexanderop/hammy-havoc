import { describe, expect, it } from 'vitest'
import { pilot, pt } from '../src/arena'
import { Motion } from '../src/motion'
describe('hamster movement', () => {
  it('runs the same stride distance at different frame rates and stops on release', () => {
    const p = pilot(0, 0, 'Hammy', false)
    const rates = [24, 60, 120].map((fps) => {
      const m = new Motion()
      p.v = pt(0, 0, -6)
      for (let i = 0; i < fps; i++) m.advance(p, 1 / fps, 0)
      const phase = m.phase
      expect(m.stride).toBeCloseTo(6 / 7, 3)
      p.v = pt()
      for (let i = 0; i < fps; i++) m.advance(p, 1 / fps, 0)
      expect(m.stride).toBeLessThan(0.001)
      expect(m.phase).toBe(phase)
      return phase
    })
    expect(rates[0]).toBeCloseTo(rates[2], 6)
  })
  it('tucks in flight, absorbs one landing and settles after a long frame', () => {
    const p = pilot(0, 0, 'Hammy', false),
      m = new Motion()
    p.jet = true
    p.v.y = 9
    for (let i = 0; i < 12; i++) m.advance(p, 1 / 30, 0)
    expect(m.air).toBeGreaterThan(0.98)
    expect(m.ignition).toBeGreaterThan(0.98)
    p.jet = false
    p.v.y = -19
    m.advance(p, 0.1, 0)
    p.v.y = 0
    m.advance(p, 0.016, 0)
    expect(m.landing).toBe(1)
    for (let i = 0; i < 40; i++) m.advance(p, 0.05, 0)
    expect(m.landing).toBe(0)
    expect(m.bounce).toBeCloseTo(0, 4)
    expect(m.air).toBeCloseTo(0)
  })
  it('turns the short way past the wraparound angle', () => {
    const p = pilot(2, 2, 'Ninja', true),
      m = new Motion()
    m.advance(p, 0.016, Math.PI - 0.06)
    m.advance(p, 0.016, -Math.PI + 0.06)
    expect(m.yaw).toBeGreaterThan(Math.PI - 0.06)
    expect(m.turn).toBeLessThan(0.1)
  })
})
