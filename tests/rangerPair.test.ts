import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { pilot } from '../src/arena'
import { aurora, canPair, dualDelay, equip, gear, weapons } from '../src/equipment'
import { hamster } from '../src/hamster'
import { animate, Motion } from '../src/motion'
import { rangerFit } from '../src/rangerFit'
import { dispose } from '../src/sculpt'

function pair() {
  const rig = hamster(0, 0.39)
  const p = pilot(1, 0, 'Ranger', false)
  const motion = new Motion()
  p.dual = true
  const pose = (t = 0) => animate(rig, motion, p, 1 / 60, t)
  return { rig, p, pose, motion }
}

describe('Paired Ranger grips', () => {
  it('keeps both gloves on the visible grips through turns, jumps, reloads and slot reversal', () => {
    const { p, rig, pose } = pair()
    for (const main of weapons) {
      for (const other of weapons) {
        if (!canPair(main, other)) continue
        p.slots = [equip(other), equip(main)]
        p.slot = 1
        p.triggerDown = true
        for (let frame = 0; frame < 5; frame++) {
          p.pitch = -1.2 + 0.6 * frame
          p.yaw += 0.21
          p.v.y = 5 - 2 * frame
          p.offhand.reload = gear[other].reload * frame * 0.2
          pose(frame / 60)
          for (const i of [0, 1]) {
            const { hand, shoulder, lower } = rig.sleeves[i]
            const kind = i ? main : other
            const armory = i ? rig.held : rig.offhand
            const { group } = armory
            expect(group.visible).toBe(true)
            expect(group.children.filter((model) => model.visible)).toEqual([
              armory.prepare(kind).model,
            ])
            const reach = hand.position.distanceTo(shoulder.position)
            expect(reach).toBeLessThan(2 * rangerFit.armLink)
            expect(hand.position.distanceTo(lower.position)).toBeCloseTo(rangerFit.armLink)
            expect(hand.position.x * (i ? 1 : -1)).toBeGreaterThan(0.3)
            group.updateMatrix()
            const handle = new Vector3(0, -0.2, kind === 'pulse' ? 0 : 0.09).applyMatrix4(
              group.matrix,
            )
            expect(handle.distanceTo(hand.position)).toBeLessThan(0.06)
            expect(hand.quaternion.angleTo(group.quaternion)).toBeCloseTo(0)
          }
        }
      }
    }
    dispose(rig.group)
  })

  it('animates two identical Pips independently while firing and reloading', () => {
    const { p, rig, pose, motion } = pair()
    p.slots = [equip('pistol'), equip('pistol')]
    p.offhand.triggerDown = true
    for (let frame = 0; frame < 30; frame++) pose()
    expect(motion.ready).toBeGreaterThan(0.99)
    const right = rig.held.prepare('pistol').model
    const left = rig.offhand.prepare('pistol').model
    const hand = rig.sleeves[0].hand
    const rest = hand.position.clone()
    p.offhand.cool = gear.pistol.delay * dualDelay - 0.044
    pose()
    expect(hand.position.z).toBeGreaterThan(rest.z + 0.07)
    expect(left.getObjectByName('Pip hood')!.position.z).toBeGreaterThan(0.09)
    expect(right.getObjectByName('Pip hood')!.position.z).toBe(0)
    p.offhand.cool = 0
    p.reload = gear.pistol.reload * 0.63
    pose()
    expect(right.getObjectByName('Pip cell')!.position.y).toBeLessThan(-1)
    expect(left.getObjectByName('Pip cell')!.position.y).toBeGreaterThan(-0.5)
    expect(hand.position.distanceTo(rest)).toBeLessThan(0.001)
    dispose(rig.group)
  })

  it('vents the left Aurora while the right Flux continues to charge', () => {
    const { p, rig, pose } = pair()
    p.slots = [equip('flux'), equip('aurora')]
    p.triggerDown = true
    for (let frame = 0; frame < 30; frame++) pose()
    const core = rig.held.group.getObjectByName('Flux core')!
    const jaw = rig.offhand.group.getObjectByName('AuroraJaw')!.parent!
    const rest = core.scale.x
    expect(jaw.rotation.x).toBe(0)
    p.aurora.vent = aurora.ventTime / 2
    p.flux.charge = 1
    pose()
    expect(jaw.rotation.x).toBeGreaterThan(0.2)
    expect(core.scale.x).toBeGreaterThan(rest * 3)
    p.aurora.vent = 0
    pose()
    expect(jaw.rotation.x).toBe(0)
    expect(core.scale.x).toBeGreaterThan(rest * 3)
    dispose(rig.group)
  })

  it('stows both props while dancing and riding, then returns the left hand to support duty', () => {
    const { p, rig, pose, motion } = pair()
    pose()
    expect(rig.offhand.group.visible).toBe(true)
    p.dance = 0.6
    pose()
    expect(rig.offhand.group.visible || rig.held.group.visible).toBe(false)
    p.dance = 0
    p.ride = 0
    pose()
    expect(rig.offhand.group.visible || rig.held.group.visible).toBe(false)
    p.ride = -1
    pose()
    expect(rig.offhand.group.visible && rig.held.group.visible).toBe(true)
    p.dual = false
    for (let frame = 0; frame < 22; frame++) pose()
    expect(rig.offhand.group.visible).toBe(false)
    expect(rig.held.group.visible).toBe(true)
    expect(motion.twoHanded).toBeGreaterThan(0.99)
    dispose(rig.group)
  })
})
