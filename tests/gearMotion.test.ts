import { describe, it, expect } from 'vitest'
import { fluxPreview } from '../src/fluxPistol'
import { equipmentModel } from '../src/arsenal'
import { bash, equip, gear, weapons } from '../src/equipment'
import {
  bashMotion,
  popcornMotion,
  cometMotion,
  drawMotion,
  SwapMotion,
  carbineRack,
  carbineReload,
  pipMotion,
  pipPreview,
  pipSeat,
  recoilMotion,
} from '../src/gearMotion'
import { dispose } from '../src/sculpt'
import { armory } from '../src/models'

describe('weapon handoff', () => {
  it.each([60, 120])('lowers the old model and seats the next between packets at %i Hz', (hz) => {
    const swap = new SwapMotion()
    const old = equip('pulse')
    const next = equip('sniper')
    const dt = 1 / hz
    swap.advance(old, 0, dt)
    swap.advance(next, 0.23, dt)
    expect(swap.outgoing?.kind).toBe('pulse')
    expect(swap.lower).toBe(0)
    for (let frame = 1; frame <= hz / 6; frame++) {
      const remaining = 0.23 - Math.floor((frame * 30) / hz) / 30
      const previous = swap.lower
      swap.advance(next, remaining, dt)
      if (frame <= hz / 20) {
        expect(swap.lower).toBeGreaterThan(previous)
        expect(swap.outgoing?.kind).toBe('pulse')
      }
    }
    expect(swap.outgoing).toBeUndefined()
    expect(swap.drawTime).toBeGreaterThan(0)
    expect(swap.drawTime).toBeLessThan(0.12)
    swap.advance(next, 0, dt)
    expect(swap.drawTime).toBe(0)
  })

  it('skips the outgoing model on a late update and cancels on respawn', () => {
    const swap = new SwapMotion()
    swap.advance(equip('sniper'), 0, 0)
    swap.advance(equip('pistol'), 0.06, 0.01)
    expect(swap.outgoing).toBeUndefined()
    swap.advance(equip('pulse'), 0, 0.01)
    expect(swap.drawTime).toBe(0)
    expect(swap.lower).toBe(0)
  })
})

describe('Pip animations', () => {
  it('moves the hood ahead of the wrist, returns to rest and stays open when empty', () => {
    const { model, update } = equipmentModel('pistol')
    const hood = model.getObjectByName('Pip hood')!
    update(4, 0, 0, 0, 0.027)
    expect(hood.position.z).toBeGreaterThan(0.1)
    expect(pipMotion(0, 0.044, false).kick).toBeGreaterThan(pipMotion(0, 0.027, false).kick)
    update(4, 0, 0, 0, gear.pistol.delay)
    expect(hood.position.z).toBe(0)
    expect(pipMotion(0, gear.pistol.delay, false).kick).toBe(0)
    update(0, 0, 0, 0)
    expect(hood.position.z).toBeGreaterThan(0.1)
    update(0, 0, 0, 0.85)
    expect(hood.position.z).toBe(0)
    dispose(model)
  })

  it('seats the cell on cue and resets both parts immediately on an interrupted reload', () => {
    const { model, update } = equipmentModel('pistol')
    const cell = model.getObjectByName('Pip cell')!
    const dock = cell.position.clone()
    update(2, 0, 0, 0.38)
    expect(cell.position.y).toBeLessThan(dock.y - 0.6)
    update(2, 0, 0, pipSeat)
    expect(cell.position.distanceTo(dock)).toBeLessThan(0.02)
    update(2, 0, 0, 0.39)
    update(2, 0, 0, 0)
    expect(cell.position.toArray()).toEqual(dock.toArray())
    expect(pipMotion(0.74, Infinity, false).flip).toBe(0)
    expect(pipMotion(0.74, Infinity, true).flip).toBe(1)
    expect(pipPreview(0).ammo).toBe(3)
    expect(pipPreview(2.4).reload).toBeGreaterThan(0)
    dispose(model)
  })
})

describe('weapon strikes', () => {
  it.each(weapons)('winds up, reaches contact and settles before %s is usable again', (kind) => {
    const pose = (elapsed: number) => bashMotion(kind, bash.duration - elapsed)
    expect(pose(0).swing).toBe(0)
    expect(pose(0.06).swing).toBeLessThan(0)
    expect(pose(bash.contact).drive).toBeCloseTo(1)
    expect(pose(0.235).follow).toBeCloseTo(1)
    expect(pose(bash.recover).swing).toBe(0)
  })
})

it('drains each Starbloom petal in thirds and grows the fan back in sequence', () => {
  const { model, update } = equipmentModel('bloom')
  const height = (i: number) => model.getObjectByName('Starbloom petal ' + i)!.scale.y
  const full = height(6)
  update(20, 0, 0, 0)
  const partial = height(6)
  expect(partial).toBeLessThan(full)
  update(18, 0, 0, 0)
  expect(height(6)).toBeLessThan(partial)
  expect(height(5)).toBeGreaterThan(partial)
  update(0, 0, 0, 0.56)
  expect(height(0)).toBeGreaterThan(height(6))
  update(0, 0, 0, 0.95)
  expect(height(6)).toBeCloseTo(full)
  update(0, 0, 0, 0)
  expect(height(0)).toBeLessThan(0.03)
  dispose(model)
})

it('opens both Flux fins during the vent and closes them after cooling', () => {
  const { model, update } = equipmentModel('flux')
  const pose = (t: number) => {
    const { age, ammo, cell } = fluxPreview(t)
    update(ammo, t, 0, 0, age, 0, cell)
    return {
      core: model.getObjectByName('Flux core')!.scale.x,
      gap:
        model.getObjectByName('Flux fin 1')!.position.x -
        model.getObjectByName('Flux fin -1')!.position.x,
    }
  }
  const idle = pose(0)
  const ready = pose(3)
  expect(ready.core).toBeGreaterThan(idle.core * 3)
  expect(ready.gap).toBeGreaterThan(idle.gap)
  const vent = pose(3.9)
  expect(vent.core).toBeLessThan(ready.core)
  expect(vent.gap).toBeGreaterThan(ready.gap)
  expect(pose(5).gap).toBeCloseTo(idle.gap)
  dispose(model)
})

describe('first-person weapon motion', () => {
  it('drives the stock back before lifting the muzzle and lets heavy shots settle longer', () => {
    const start = recoilMotion('pulse', 0)
    const stock = recoilMotion('pulse', 0.021)
    const rise = recoilMotion('pulse', 0.038)
    expect(stock.push).toBeGreaterThan(start.push)
    expect(stock.push).toBeGreaterThan(rise.push)
    expect(rise.climb).toBeGreaterThan(stock.climb)
    expect(recoilMotion('pulse', 0.105).climb).toBeLessThan(0)
    expect(recoilMotion('shotgun', gear.pulse.delay).climb).toBeGreaterThan(0)
    for (const kind of weapons) {
      expect(recoilMotion(kind, gear[kind].delay)).toEqual({ push: 0, climb: 0 })
    }
  })

  it('reaches the carbine cell before pulling and seats it before lowering the barrel', () => {
    const reach = carbineReload(0.23)
    expect(reach.reach).toBeGreaterThan(0.98)
    expect(reach.y).toBe(0)
    expect(carbineReload(0.42).y).toBeLessThan(-0.6)
    const seated = carbineReload(0.69)
    expect(seated.y).toBeGreaterThan(0)
    expect(seated.turn).toBe(1)
    expect(carbineReload(1)).toEqual(carbineReload(0))
  })
})

describe('mechanical cycles', () => {
  it('cycles the fore-end after the blast and loads only the missing shells', () => {
    expect(popcornMotion(0.06, 0, 3).pump).toBe(0)
    expect(popcornMotion(0.32, 0, 3).pump).toBe(1)
    expect(popcornMotion(gear.shotgun.delay, 0, 3).pump).toBe(0)
    for (let ammo = 0; ammo < gear.shotgun.size; ammo++) {
      const rounds = new Set<number>()
      for (let f = 0; f <= 105; f++) {
        const step = popcornMotion(Infinity, f / 105, ammo)
        rounds.add(step.rounds)
        if (step.insert) expect(step.rounds).toBeLessThan(gear.shotgun.size)
      }
      expect([...rounds]).toEqual(
        Array.from({ length: gear.shotgun.size - ammo + 1 }, (_, i) => ammo + i),
      )
    }
    expect(popcornMotion(Infinity, 0.9, 1, 2).rounds).toBe(3)
    expect(popcornMotion(Infinity, 0, 2)).toMatchObject({
      pump: 0,
      rounds: 2,
      insert: false,
      present: 0,
    })
  })
  it('seats both magazines before the hand cycles the bolt', () => {
    const cycle = (t: number) => cometMotion(Infinity, t)
    expect(cycle(0.37).y).toBeLessThan(-0.7)
    expect(cycle(0.55)).toMatchObject({ pull: 0, seat: 1, slide: 0 })
    expect(cycle(0.79)).toMatchObject({ pull: 0, rack: 1, slide: 1 })
    expect(cycle(1)).toEqual(cycle(0))
    expect(carbineRack(0.69)).toBe(0)
    expect(carbineRack(0.855)).toBe(1)
    expect(carbineRack(1)).toBe(0)
  })
  it('clears every draw and recoil offset by the next trigger window', () => {
    expect(drawMotion(0.23)).toBe(1)
    expect(drawMotion(0.045)).toBeLessThan(0)
    expect(drawMotion(0)).toBe(0)
    expect(cometMotion(gear.sniper.delay, 0)).toEqual(cometMotion(Infinity, 0))
  })
})

it('leaves stowed parts still and catches up on the first frame back in hand', () => {
  const rig = armory()
  rig.show('pistol', 5)
  const hood = rig.prepare('pistol').model.getObjectByName('Pip hood')!
  rig.group.updateMatrixWorld()
  const atRest = hood.matrixWorld.clone()
  rig.show('shotgun', 3)
  rig.group.position.x = 2
  rig.group.updateMatrixWorld()
  expect(hood.matrixWorld.equals(atRest)).toBe(true)
  rig.show('pistol', 4, 0, 0, 0, 0.027)
  rig.group.updateMatrixWorld()
  expect(hood.matrixWorld.elements[12]).toBeCloseTo(2)
  expect(hood.matrixWorld.elements[14]).toBeGreaterThan(0.1)
  dispose(rig.group)
})
