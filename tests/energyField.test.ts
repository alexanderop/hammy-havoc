import { describe, expect, it } from 'vitest'
import * as T from 'three'
import { pilot, pt, type Orb } from '../src/arena'
import { EnergyField, pairedFlight } from '../src/energyField'
import { aurora, bloom, dragon, equip, flux, heated, type Heated } from '../src/equipment'

const sample = (kind: Heated, travel: number): Orb => ({
  kind,
  id: 1,
  owner: 0,
  attached: -1,
  p: pt(0, 0, -travel),
  v: pt(0, 0, -heated[kind].speed),
  time: heated[kind].flight - travel / heated[kind].speed,
})

function frame() {
  const me = pilot(0, 0, 'Tester', false)
  const field = new EnergyField(new T.Scene())
  const camera = new T.PerspectiveCamera()
  const hand = new T.Group()
  hand.position.set(0.2, -0.15, -0.45)
  hand.scale.setScalar(0.24)
  me.first = true
  return {
    me,
    field,
    draw: (orbs: Orb[], dt = 1 / 60) => field.update(orbs, me, camera, hand, dt, [me]),
  }
}

describe('energy projectile display', () => {
  for (const [kind, profile] of [
    ['aurora', aurora],
    ['bloom', bloom],
    ['flux', flux],
  ] as const) {
    it(`starts a paired ${kind} on the correct side and preserves impacts`, () => {
      const { me } = frame()
      me.dual = true
      me.slot = 1
      me.slots[0] = equip(kind)
      const right = new T.Group()
      const left = new T.Group()
      right.position.x = 0.21
      left.position.x = -0.21
      const shot: Orb = {
        ...sample('aurora', 0),
        kind,
        offhand: true,
        p: pt(-0.53, -0.36, -0.75),
        time: profile.flight,
        v: pt(0, 0, -profile.speed),
      }
      expect(pairedFlight(shot, me, right, left).p.x).toBeCloseTo(-0.21)
      expect(shot.p.x).toBe(-0.53)
      if (kind === 'bloom') {
        me.slots[1] = equip('bloom')
        expect(pairedFlight({ ...shot, offhand: false }, me, right, left).p.x).toBeCloseTo(0.21)
      }
      for (const orb of [
        { ...shot, attached: 1 },
        { ...shot, owner: 1 },
        { ...shot, time: profile.flight - 6 / profile.speed },
      ])
        expect(pairedFlight(orb, me, right, left)).toBe(orb)
    })
  }
  for (const kind of ['aurora', 'meteor'] as const) {
    it(`starts ${kind} at the first-person rig and converges without moving the simulation`, () => {
      const { me, field, draw } = frame()
      me.slots[0] = equip(kind)
      const close = sample(kind, 0.5)
      draw([close])
      const pose = new T.Matrix4()
      field.cores.getMatrixAt(0, pose)
      expect(pose.elements[12]).toBeGreaterThan(0.1)
      expect(close.p).toEqual(pt(0, 0, -0.5))
      draw([sample(kind, 6)])
      field.cores.getMatrixAt(0, pose)
      expect(pose.elements.slice(12, 15)).toEqual([0, 0, -6])
      draw([])
      expect(field.cores.count).toBe(0)
      expect(field.clouds.mesh.count).toBe(0)
    })
  }
  it('lets smoke fade after the last plume and hides local first-person scorch', () => {
    const { me, field, draw } = frame()
    const plume = sample('dragon', dragon.speed * (dragon.flight - 0.04))
    draw([plume])
    expect(field.clouds.mesh.count).toBeGreaterThan(1)
    draw([])
    expect(field.clouds.mesh.count).toBeGreaterThan(0)
    draw([], 1)
    expect(field.clouds.mesh.count).toBe(0)
    const scorch = { ...plume, attached: me.id, time: dragon.scorch }
    draw([scorch])
    expect(field.clouds.mesh.count).toBe(0)
    me.first = false
    draw([scorch])
    expect(field.clouds.mesh.count).toBeGreaterThan(0)
  })
  it('keeps eight simultaneous flame streams inside the batch budget', () => {
    const { field, draw } = frame()
    const volleys = Array.from({ length: 8 * 7 }, (_, id) => ({
      ...sample('dragon', 0.5 + (id % 7) * 1.18),
      owner: Math.floor(id / 7),
      id,
    }))
    draw(volleys)
    expect(field.clouds.mesh.count).toBeGreaterThan(volleys.length)
    expect(field.clouds.mesh.count).toBeLessThan(field.clouds.tint.count)
  })
})
