import { describe, expect, it } from 'vitest'
import { gear, type Weapon } from '../src/equipment'
import { sights, Zoom } from '../src/zoom'

describe('zoom travel', () => {
  for (const kind of Object.keys(gear) as Weapon[]) {
    if (kind === 'sword') continue
    it(`reaches the ${kind} magnification and reverses mid-transition`, () => {
      const zoom = new Zoom()
      const { enter, exit } = sights[kind]
      zoom.advance(kind, true, enter / 2, false)
      expect(zoom.amount).toBeCloseTo(0.5)
      const halfway = zoom.power
      zoom.advance(kind, false, exit / 4, false)
      expect(zoom.power).toBeLessThan(halfway)
      expect(zoom.power).toBeGreaterThan(1)
      zoom.advance(kind, true, enter / 4, false)
      expect(zoom.power).toBeCloseTo(halfway)
      zoom.advance(kind, true, enter / 2, false)
      expect(zoom.power).toBe(gear[kind].zoom)
      zoom.advance(kind, false, exit, false)
      expect(zoom.power).toBe(1)
    })
  }
  it('clears the previous sight on weapon changes, melee and forced camera changes', () => {
    const zoom = new Zoom()
    zoom.advance('sniper', true, 1, false)
    zoom.advance('pistol', false, 0.01, false)
    expect(zoom.amount).toBe(0)
    zoom.advance('pistol', true, 1, false)
    zoom.advance('pistol', true, 0.01, true)
    expect(zoom.power).toBe(1)
    zoom.advance('sword', true, 1, false)
    expect(zoom.aiming).toBe(false)
    expect(zoom.power).toBe(1)
  })
})
