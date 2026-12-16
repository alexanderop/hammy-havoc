import { describe, expect, it } from 'vitest'
import { Game, pilot, pt } from '../src/game'
import { DeckMotion } from '../src/motion'

function player() {
  const game = new Game({
    players: 4,
    mode: 0,
    level: 1,
    skin: 5,
    name: 'Pip',
    map: 0,
    room: '',
    online: false,
  })
  const hero = game.state.players[0],
    control = game.inputs[0]
  hero.p = pt()
  control.yaw = 0
  const frames = (n: number) => {
    for (let i = 0; i < n; i++) game.step(1 / 60)
  }
  return { hero, control, frames }
}

describe('arena movement', () => {
  it('keeps the original fixed-direction arena dash', () => {
    const { hero, control, frames } = player()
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
