import { describe, expect, it } from 'vitest'
import { equipmentModel } from '../src/arsenal'
import { Game } from '../src/game'
import { equip } from '../src/equipment'
import { novaContact, novaMotion, novaRecovery } from '../src/novaMotion'
import { RenderMotion } from '../src/renderMotion'
import { dispose } from '../src/sculpt'

describe('Nova Sword', () => {
  it('ignites on draw, shows remaining charges and fades after the final hit', () => {
    const { model, update } = equipmentModel('sword')
    const blade = model.getObjectByName('Nova light')!
    const ticks = model.getObjectByName('Nova charge')!
    update(6, 0, 0, 0, Infinity, 0.23)
    expect(blade.visible).toBe(false)
    update(6, 0, 0, 0, Infinity, 0.12)
    expect(blade.scale.y).toBeGreaterThan(0)
    expect(blade.scale.y).toBeLessThan(1)
    update(3, 0, 0, 0)
    expect(blade.scale.y).toBe(1)
    expect(ticks.children.filter((lamp) => lamp.visible)).toHaveLength(3)
    update(0, 0, 1, 0)
    expect(blade.visible).toBe(true)
    update(0, 0, 0, 0)
    expect(blade.visible).toBe(false)
    expect(ticks.children.every((lamp) => !lamp.visible)).toBe(true)
    dispose(model)
  })
  it('reaches peak light on contact and falls back on a clash', () => {
    const swing = { age: novaContact, x: 0, z: -2 }
    expect(novaMotion(swing).flash).toBe(1)
    const later = { ...swing, age: 0.27 }
    expect(novaMotion({ ...later, clash: true }).cut).toBeLessThan(novaMotion(later).cut)
    expect(novaMotion({ ...swing, age: novaRecovery })).toEqual(novaMotion())
  })
  it('interpolates both stationary and moving swings without changing room state', () => {
    const { state } = new Game({
      players: 2,
      map: 0,
      mode: 0,
      level: 1,
      skin: 0,
      name: 'Pip',
      online: true,
      room: '',
    })
    for (const pilot of state.players) {
      pilot.slots[0] = equip('sword')
      pilot.nova = { age: 0.15, x: 0, z: 1 }
    }
    const before = structuredClone(state)
    state.players[0].p.z += 1
    for (const pilot of state.players) pilot.nova!.age = 0.18
    const render = new RenderMotion()
    render.captureRoom(before, state, 0)
    const halfway = render.sample(state, 0.5)
    expect(halfway.players[0].p.z).toBeCloseTo(before.players[0].p.z + 0.5)
    for (const pilot of halfway.players) expect(pilot.nova?.age).toBeCloseTo(0.165)
    expect(state.players[0].nova?.age).toBe(0.18)
  })
})
