import { describe, expect, it } from 'vitest'
import { pilot, pt } from '../src/arena'
import { contact, trackerProjection } from '../src/tracker'

function pair() {
  const me = pilot(0, 0, 'Pip', false)
  const other = pilot(1, 1, 'Ace', true)
  me.p = pt()
  other.p = pt(12)
  return { me, other }
}

describe('motion tracker', () => {
  it('uses the entire 24 m radius and keeps the direction of view at the top', () => {
    const north = trackerProjection(pt(1, 0, 2), 0)
    expect(north(pt(1, 9, -22))).toEqual({ left: '50%', top: '5%' })
    expect(north(pt(25, 0, 2))).toEqual({ left: '95%', top: '50%' })
    expect(north(pt(26, 0, 2))).toBeUndefined()
    expect(north(pt(41, 0, 2), true)).toEqual({ left: '95%', top: '50%' })
    const east = trackerProjection(pt(), Math.PI / 2)
    expect(east(pt(24))).toEqual({ left: '50%', top: '5%' })
    expect(east(pt(0, 0, -24))).toEqual({ left: '5%', top: '50%' })
  })

  it('hides stationary opponents until they move or fire, but shows teammates', () => {
    const { me, other } = pair()
    expect(contact(me, other)).toBeUndefined()
    other.v.z = 3
    expect(contact(me, other)).toBe('hostile')
    other.v.z = 0
    other.cool = 0.1
    expect(contact(me, other)).toBe('hostile')
    other.cool = 0
    other.team = me.team = 0
    expect(contact(me, other)).toBe('friendly')
    other.p.x = 25
    expect(contact(me, other)).toBeUndefined()
  })

  it('only warns about loud activity on the outer rim, up to 36 m', () => {
    const { me, other } = pair()
    other.p.x = 36
    other.v.x = 3
    expect(contact(me, other)).toBeUndefined()
    other.dual = true
    other.offhand.cool = 0.1
    expect(contact(me, other)).toBe('edge')
    other.offhand.cool = 0
    other.sprint = true
    expect(contact(me, other)).toBe('edge')
    other.p.x = 37
    expect(contact(me, other)).toBeUndefined()
  })

  it('excludes self, fellow passengers and downed pilots', () => {
    const { me, other } = pair()
    other.ride = 0
    expect(contact(me, other)).toBe('hostile')
    me.ride = 0
    expect(contact(me, me)).toBeUndefined()
    expect(contact(me, other)).toBeUndefined()
    me.ride = -1
    other.dead = 1
    expect(contact(me, other)).toBeUndefined()
  })
})
