import { describe, it, expect } from 'vitest'
import { equipmentModel } from '../src/arsenal'
import { pilot } from '../src/arena'
import { hamster } from '../src/hamster'
import { animate, Motion } from '../src/motion'
import { equip, gear } from '../src/equipment'
import { fireflyPreview, fireflyMotion, sealAt } from '../src/fireflyMotion'
import { dispose } from '../src/sculpt'

describe('Firefly animation', () => {
  it('kicks back before rotating the next eye into place and settles before the next shot', () => {
    const { model, update } = equipmentModel('rocket')
    const rotor = model.getObjectByName('Firefly rotor')!
    update(2, 0, 0, 0)
    const home = rotor.position.clone()
    update(1, 0, 0, 0, 0.055)
    expect(rotor.position.z).toBeGreaterThan(home.z)
    expect(rotor.rotation.z).toBeCloseTo(0)
    update(1, 0, 0, 0, 0.28)
    expect(rotor.rotation.z).toBeGreaterThan(0)
    expect(rotor.rotation.z).toBeLessThan(Math.PI)
    update(1, 0, 0, 0, gear.rocket.delay)
    expect(rotor.position.toArray()).toEqual(home.toArray())
    expect(rotor.rotation.z).toBeCloseTo(Math.PI)
    update(0, 0, 0, 0, 0)
    expect(rotor.rotation.z).toBeCloseTo(Math.PI)
    update(0, 0, 0, 0.42, gear.rocket.delay)
    expect(rotor.rotation.z).toBeCloseTo(2 * Math.PI)
    dispose(model)
  })

  it('reaches before the pod moves, seats it before release and resets on interruption', () => {
    const { model, update } = equipmentModel('rocket')
    const pod = model.getObjectByName('Firefly pod')!
    const dock = pod.position.clone()
    for (const progress of [0.23, 0.46, sealAt]) {
      update(0, 0, 0, progress)
      expect(fireflyMotion(progress, Infinity).reach).toBe(1)
      if (progress === 0.46) expect(pod.position.y).toBeLessThan(dock.y - 0.7)
      else expect(pod.position.distanceTo(dock)).toBeCloseTo(0)
    }
    update(1, 0, 0, 0.39)
    update(1, 0, 0, 0)
    expect(pod.position.distanceTo(dock)).toBeCloseTo(0)
    expect(pod.rotation.z).toBe(0)
    dispose(model)
  })

  it('keeps the pod in the support hand and in front of the Ranger during a reload', () => {
    const rig = hamster(0, 0.39)
    const p = pilot(0, 0, 'Hammy', false)
    p.slots[0] = equip('rocket')
    p.slots[0].ammo = 0
    const motion = new Motion()
    const hand = rig.sleeves[0].hand
    const pod = rig.held.prepare('rocket').model.getObjectByName('Firefly pod')!
    for (let i = 0; i < 120; i++) {
      const progress = i / 120
      p.reload = (1 - progress) * gear.rocket.reload
      animate(rig, motion, p, gear.rocket.reload / 120, i / 60)
      if (progress < 0.23 || progress > 0.74) continue
      const center = pod.position
        .clone()
        .multiplyScalar(rig.held.group.scale.x)
        .applyQuaternion(rig.held.group.quaternion)
        .add(rig.held.group.position)
      expect(hand.position.z).toBeLessThan(-0.15)
      expect(center.distanceTo(hand.position)).toBeLessThan(0.16)
    }
    dispose(rig.group)
  })

  it('shows two shots and a full reload at match cadence in the Locker', () => {
    const { delay, reload } = gear.rocket
    const first = 1.5
    expect(fireflyPreview(0).ammo).toBe(2)
    expect(fireflyPreview(first).ammo).toBe(1)
    const halfway = fireflyPreview(first + delay + reload / 2)
    expect(halfway.ammo).toBe(0)
    expect(halfway.reload).toBeCloseTo(0.5)
    expect(fireflyPreview(first + delay + reload + 0.01)).toEqual(fireflyPreview(0))
  })
})
