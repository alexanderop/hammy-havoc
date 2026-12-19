import { describe, expect, it } from 'vitest'
import { gear, weapons } from '../src/equipment'
import { AimControl, sights, Zoom } from '../src/zoom'

describe('zoom travel', () => {
  for (const kind of weapons) {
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
  it('changes magnification without dropping the sight and reverses in place', () => {
    const zoom = new Zoom()
    const { enter, exit, focus } = sights.sniper
    zoom.advance('sniper', true, enter, false)
    expect(zoom.power).toBe(4)
    zoom.advance('sniper', true, focus / 2, false, true)
    expect(zoom.amount).toBe(1)
    expect(zoom.power).toBe(6)
    zoom.advance('sniper', true, focus / 2, false)
    expect(zoom.power).toBe(4)
    zoom.advance('sniper', true, focus, false, true)
    expect(zoom.power).toBe(8)
    zoom.advance('sniper', false, exit / 2, false)
    expect(zoom.power).toBeCloseTo(4.5)
    zoom.advance('sniper', false, exit / 2, false)
    expect(zoom.power).toBe(1)
    zoom.advance('pulse', true, 1, false, true)
    expect(zoom.power).toBe(gear.pulse.zoom)
  })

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

it('distinguishes Comet taps from holds and ignores release after switching', () => {
  const aim = new AimControl()
  for (const expected of [1, 2, 0]) {
    aim.pressSniper(0)
    aim.release(70)
    expect(aim.level).toBe(expected)
  }
  aim.pressSniper(100)
  aim.cycle(true, true)
  expect(aim.level).toBe(2)
  aim.release(400)
  expect(aim.level).toBe(0)
  aim.pressSniper(450)
  aim.reset()
  aim.release(500)
  expect(aim.level).toBe(0)
})
