import { describe, expect, it } from 'vitest'
import { Game, pilot, pt } from '../src/game'
import { rescueId } from '../src/encounters'
import { DeckMotion } from '../src/motion'

function player(aboard = true) {
  const game = new Game({
    players: 4,
    mode: 0,
    level: 1,
    skin: 5,
    name: 'Pip',
    map: 0,
    room: '',
    online: false,
    campaign: aboard ? { mission: rescueId, stage: 0 } : undefined,
  })
  const hero = game.state.players[0],
    control = game.inputs[0]
  hero.p = pt(0, 0, aboard ? 87 : 0)
  control.yaw = 0
  const frames = (n: number) => {
    for (let i = 0; i < n; i++) game.step(1 / 60)
  }
  return { hero, control, frames }
}

describe('Starfall movement', () => {
  it('lets a player cut a corner mid-dash without multiplying the boost', () => {
    const { hero, control, frames } = player()
    control.forward = 1
    control.dash = true
    frames(1)
    control.dash = false
    control.forward = 0
    control.right = 1
    frames(7)
    expect(hero.p.x).toBeGreaterThan(1)
    expect(hero.p.z).toBeLessThan(84)
    expect(Math.hypot(hero.v.x, hero.v.z)).toBeCloseTo(32)
    expect(hero.yaw).toBe(0)
  })
  it('lets opposite input brake a slide and release stop it', () => {
    const { hero, control, frames } = player()
    control.forward = 1
    control.dash = true
    frames(2)
    control.dash = false
    control.forward = -1
    frames(11)
    expect(hero.v.z).toBeGreaterThan(0)
    expect(hero.p.z).toBeGreaterThan(84)
    control.forward = 0
    frames(16)
    expect(Math.abs(hero.v.z)).toBeLessThan(0.05)
  })
  it('uses an airborne dash to break a fall and preserves upward momentum', () => {
    for (const vertical of [-15, 8]) {
      const { hero, control, frames } = player()
      hero.p.y = 2
      hero.v.y = vertical
      control.dash = true
      frames(1)
      expect(hero.v.y).toBeCloseTo(Math.max(vertical, 0) - 26 / 60)
      expect(hero.p.y).toBeGreaterThan(1.98)
    }
  })
  it('keeps the original fixed-direction arena dash', () => {
    const { hero, control, frames } = player(false)
    control.dash = true
    frames(1)
    control.right = 1
    frames(4)
    expect(hero.v.x).toBe(0)
    expect(hero.v.z).toBe(-32)
  })
})

describe('deck camera', () => {
  it('absorbs one landing and smooths stair steps without changing the pilot position', () => {
    const m = new DeckMotion(),
      p = pilot(0, 0, 'Pip', false)
    p.v.y = -16
    m.advance(p, 1 / 60, 0)
    p.v.y = 0
    m.advance(p, 1 / 60, 0)
    expect(m.landing).toBe(1)
    for (let f = 0; f < 60; f++) {
      m.advance(p, 1 / 60, 0)
      expect(m.landing).toBe(0)
    }
    expect(m.offset).toBeCloseTo(0, 4)
    p.p.y = 0.225
    m.advance(p, 1 / 60, 0)
    expect(p.p.y).toBe(0.225)
    expect(m.offset).toBeLessThan(-0.1)
    p.p.y = 4
    m.advance(p, 1 / 60, 0)
    expect(m.offset).toBeCloseTo(0, 4)
  })
  it.each([24, 60, 120])('keeps a consistent cadence and no steps in a slide at %i FPS', (fps) => {
    const m = new DeckMotion(),
      p = pilot(0, 0, 'Pip', false)
    p.v.x = 8.7
    let contacts = 0
    for (let f = 0; f < fps; f++) {
      m.advance(p, 1 / fps, 0)
      if (m.footstep) contacts++
    }
    expect(contacts).toBe(3)
    p.dash = 2.1
    p.v.x = 30
    for (let f = 0; f < fps * 0.2; f++) {
      m.advance(p, 1 / fps, 0)
      expect(m.footstep).toBe(false)
    }
    expect(m.slide).toBeGreaterThan(0.97)
    expect(m.stride).toBeLessThan(0.03)
  })
})
