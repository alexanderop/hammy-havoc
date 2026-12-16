import { describe, expect, it } from 'vitest'
import { Game, pt } from '../src/game'
import { tube } from '../src/maps/heaven/definition'
import { arenaSlot } from '../src/maps/registry'

function run(x: number, z: number) {
  const match = new Game({
    map: arenaSlot('hamster-heaven')!,
    mode: 0,
    players: 4,
    skin: 0,
    level: 1,
    online: false,
    room: '',
    name: 'Pip',
  })
  match.state.players.length = 1
  const p = match.state.players[0]
  p.p = pt(x, 0, z)
  const controls = match.inputs[0]
  controls.yaw = 0
  return { p, controls, tick: () => match.step(1 / 60) }
}

describe.each([-1, 1])('Heaven express on side %i', (side) => {
  it('lets a pilot climb, release movement and ride the tube across midfield without fuel', () => {
    const { p, controls, tick } = run(side * tube.x, side * 21.6)
    controls.forward = side
    for (let i = 0; i < 120 && !p.warp; i++) tick()
    expect(p.p.y).toBeCloseTo(tube.height)
    expect(p.v.z * side).toBeLessThan(-25)
    controls.forward = 0
    for (let i = 0; i < 65 && p.p.z * side > -tube.end; i++) tick()
    expect(p.p.z * side).toBeLessThanOrEqual(-tube.end)
    expect(p.p.y).toBeGreaterThanOrEqual(tube.height)
    expect(p.fuel).toBe(100)
  })
  it('reaches the other deck from spawn by running right then straight ahead', () => {
    const { p, controls, tick } = run(0, side * 29)
    controls.right = side
    for (let i = 0; i < 100 && p.p.x * side < 10.9; i++) tick()
    controls.right = 0
    controls.forward = side
    for (let i = 0; i < 220 && p.p.z * side > -10; i++) tick()
    expect(p.p.z * side).toBeLessThan(-10)
    expect(p.p.y).toBeGreaterThanOrEqual(tube.height)
    expect(p.fuel).toBe(100)
  })
  it('leaves room to cross underneath without being boosted', () => {
    const { p, controls, tick } = run(side * 8, -side * 3)
    controls.right = side
    for (let i = 0; i < 54; i++) tick()
    expect(p.p.x * side).toBeGreaterThan(14)
    expect(p.p.y).toBe(0)
    expect(p.p.z).toBeCloseTo(-side * 3)
  })
})

it('lets a pilot step inside the exercise wheel and run up the curved track', () => {
  const { p, controls, tick } = run(-18, 0)
  controls.right = -1
  for (let i = 0; i < 32; i++) tick()
  expect(p.p.x).toBeLessThan(-21)
  controls.right = 0
  controls.forward = 1
  for (let i = 0; i < 34; i++) tick()
  expect(p.p.z).toBeLessThan(-4)
  expect(p.p.y).toBeGreaterThan(1)
  expect(p.p.y).toBeLessThan(3)
  expect(p.fuel).toBe(100)
})
