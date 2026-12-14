import { describe, it, expect } from 'vitest'
import { Escape, course, hull, sectorLength, type FlightInput } from '../src/escape'

const idle = { x: 0, y: 0, fire: false }
function frames(f: Escape, n: number, input: FlightInput = idle) {
  for (let i = 0; i < n; i++) f.step(input, 1 / 60)
}

describe('Orbital escape', () => {
  it('can fly every gate, break the blockade and finish through ordinary steering', () => {
    const f = new Escape()
    const stages = new Set<number>()
    for (let i = 0; i < 3600 && !f.cleared; i++) {
      stages.add(f.sector)
      f.step({ ...idle, target: f.gate ?? f.threats[0], fire: true }, 1 / 60)
    }
    expect([...stages]).toEqual([0, 1, 2])
    expect(f.rings).toBe(course.length)
    expect(f.cleared).toBeGreaterThan(0)
    expect(f.shots).toEqual([])
  })
  it('cannot drift through the course or bring down the carrier by only holding fire', () => {
    for (const sector of [0, 2]) {
      const f = new Escape(sector)
      frames(f, 1500, { ...idle, fire: true })
      expect(f.shield).toBe(0)
      expect(f.sector).toBe(sector)
      expect(f.cleared).toBe(0)
      if (sector === 2) expect(f.drones).toBe(2)
    }
  })
  it('red fields destroy an off-course shuttle, and a retry resets the run', () => {
    const f = new Escape()
    frames(f, 1000, { ...idle, x: 1, y: 1 })
    expect(f.shield).toBe(0)
    expect(f.sector).toBe(0)
    f.retry()
    expect(f.shield).toBe(hull)
    expect(f.distance).toBe(0)
    expect(f.gate).toEqual(course[0])
  })
  it('preserves scores across sector saves and restores them on retry', () => {
    const f = new Escape(1, 7, 0)
    frames(f, 125, { ...idle, target: course[8] })
    expect(f.rings).toBeGreaterThan(7)
    f.retry()
    expect(f.rings).toBe(7)
    expect(f.distance).toBe(sectorLength)
    expect(f.shots).toHaveLength(0)
    expect(f.targets).toHaveLength(3)
  })
  it('a timed roll avoids a volley but cannot be held indefinitely', () => {
    const f = new Escape(2)
    frames(f, 183)
    expect(f.shots.length).toBeGreaterThan(0)
    frames(f, 26, { ...idle, roll: true })
    expect(f.shield).toBe(hull)
    frames(f, 32)
    expect(f.roll).toBe(0)
    expect(f.cooldownRoll).toBeGreaterThan(0)
    frames(f, 125)
    expect(f.shield).toBeLessThan(hull)
  })
})
