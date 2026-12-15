import { describe, it, expect } from 'vitest'
import { fluxPreview } from '../src/fluxPistol'
import { equipmentModel } from '../src/arsenal'
import { bash, gear, type Weapon } from '../src/equipment'
import { bashMotion, pipMotion, pipPreview, pipSeat } from '../src/gearMotion'
import { dispose } from '../src/sculpt'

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
  it.each(Object.keys(gear) as Weapon[])(
    'winds up, reaches contact and settles before %s is usable again',
    (kind) => {
      const pose = (elapsed: number) => bashMotion(kind, bash.duration - elapsed)
      expect(pose(0).swing).toBe(0)
      expect(pose(0.06).swing).toBeLessThan(0)
      expect(pose(bash.contact).drive).toBeCloseTo(1)
      expect(pose(0.235).follow).toBeCloseTo(1)
      expect(pose(bash.recover).swing).toBe(0)
    },
  )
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
