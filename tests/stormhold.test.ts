import { describe, expect, it } from 'vitest'
import { Game, pt } from '../src/game'
import { arenaSlot } from '../src/maps/registry'
import { rampart } from '../src/maps/stormhold/definition'
import { flash, strike } from '../src/maps/stormhold/strikes'
import { sheltered } from '../src/maps/stormhold/audio'

function match(players = 4) {
  return new Game({
    map: arenaSlot('stormhold')!,
    mode: 0,
    players,
    online: false,
    room: '',
    skin: 0,
    level: 1,
    name: 'Pip',
  })
}

describe.each([-1, 1])('Stormhold from end %i', (s) => {
  function place(x: number, y: number, z: number) {
    const game = match()
    game.state.players.length = 1
    const p = game.state.players[0]
    p.p = pt(x * s, y, z * s)
    const controls = game.inputs[0]
    return { p, controls, tick: () => game.step(1 / 60) }
  }

  it('climbs the outer stairs to the rampart without flying', () => {
    const { p, controls, tick } = place(21, 0, 21)
    controls.forward = s
    for (let i = 0; i < 240 && p.p.z * s > 5; i++) tick()
    expect(p.p.y).toBeCloseTo(rampart, 1)
    expect(p.p.z * s).toBeLessThan(9)
  })

  it('crosses the gallery from the rampart to the far flank', () => {
    const { p, controls, tick } = place(18, rampart, 7.6)
    controls.right = -s
    for (let i = 0; i < 420 && p.p.x * s > -15; i++) tick()
    expect(p.p.y).toBeCloseTo(rampart, 1)
    expect(p.p.x * s).toBeLessThan(-12)
  })

  it('walks through the main gate and under the gallery to the sword', () => {
    const { p, controls, tick } = place(1, 0, 18)
    controls.forward = s
    for (let i = 0; i < 300 && p.p.z * s > 1; i++) tick()
    expect(p.p.y).toBeCloseTo(0, 1)
    expect(p.p.z * s).toBeLessThan(2)
  })

  it('runs the colonnade below the rampart', () => {
    const { p, controls, tick } = place(23.2, 0, 14)
    controls.forward = s
    for (let i = 0; i < 420 && p.p.z * s > -11; i++) tick()
    expect(p.p.y).toBeCloseTo(0, 1)
    expect(p.p.z * s).toBeLessThan(-10)
  })
})

it('keeps lightning rare and free of strobing', () => {
  let peaks = 0,
    rising = false,
    last = 0
  const minute = 60 * 60
  for (let i = 0; i < minute; i++) {
    const value = flash(strike(i / 60).age)
    expect(value).toBeLessThanOrEqual(1)
    if (value > last + 1e-6) rising = true
    else if (rising) {
      peaks++
      rising = false
    }
    last = value
  }
  // Two swells per strike, about four strikes a minute.
  expect(peaks).toBeLessThanOrEqual(10)
  expect(peaks).toBeGreaterThan(2)
})

it('muffles the rain only under a roof', () => {
  expect(sheltered(pt(0, 0, 0))).toBe(1)
  expect(sheltered(pt(22.5, 0, 0))).toBe(1)
  expect(sheltered(pt(22.5, rampart, 0))).toBe(0)
  expect(sheltered(pt(8, 0, 22))).toBe(0)
})
