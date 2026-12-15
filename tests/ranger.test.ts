import { describe, expect, it } from 'vitest'
import { Game, joinPlayer, pilot } from '../src/game'
import { armorColor, helmets, lookCount, paints, rangerLook } from '../src/catalog'
import { Box3, Vector3 } from 'three'
import { rangerFit } from '../src/rangerFit'
import { distantPilot, hamster } from '../src/hamster'
import { animate, Motion } from '../src/motion'
import { dispose } from '../src/sculpt'

describe('Reef Ranger', () => {
  it('fills armored rooms with rangers and respects a guest’s choice', () => {
    const game = new Game({
      players: 8,
      name: 'Hammy',
      map: 3,
      mode: 0,
      level: 1,
      skin: rangerLook(7, 5),
      room: '',
      online: true,
    })
    expect(game.state.players.map((p) => p.skin)).toEqual([57, 8, 9, 0, 1, 2, 3, 4])
    const guest = rangerLook(4, 2)
    joinPlayer(game.state, 1, guest, 'Guest')
    expect(game.state.players[1].skin).toBe(guest)
    expect(game.state.players[0].skin).toBe(57)
    game.state.players[1].dead = 0.01
    game.step(1 / 60)
    expect(game.state.players[1].dead).toBe(0)
    expect(game.state.players[1].skin).toBe(guest)
    for (const bad of [-1, lookCount, 1.5, Number.NaN]) {
      joinPlayer(game.state, 1, bad, 'Guest')
      expect(game.state.players[1].skin).toBe(0)
    }
  })
  it('keeps the Ranger rig for each helmet and applies the team paint only in team games', () => {
    for (const [index, helmet] of helmets.entries()) {
      const look = rangerLook(7, index)
      expect(armorColor(look)).toBe(paints[7].hex)
      expect(armorColor(look, 0)).toBe(paints[1].hex)
      expect(armorColor(look, 1)).toBe(paints[2].hex)
      const rig = hamster(look, 0.39, 1)
      expect(rig.topper?.design ?? 'Classic').toBe(helmet)
      expect(rig.head.getWorldPosition(new Vector3()).y).toBeCloseTo(rangerFit.helmet)
      expect(rig.body.position.y / rangerFit.height).toBeCloseTo(0.5, 2)
      for (const { shoulder } of rig.sleeves) {
        expect(shoulder.getWorldPosition(new Vector3()).y).toBeCloseTo(rangerFit.shoulders)
      }
      expect(rig.sleeves).toHaveLength(2)
      const sealed = helmet === 'Classic'
      expect(rig.claws).toHaveLength(sealed ? 0 : 2)
      expect(rig.ears).toHaveLength(sealed ? 0 : 2)
      expect(rig.head.getObjectByName(sealed ? 'Sentinel' : 'Helmet')).toBeDefined()
      dispose(rig.group)
    }
  })
  it('keeps the same standing height when the distant model takes over', () => {
    const far = distantPilot(0, -1)
    const bounds = new Box3().setFromObject(far, true)
    expect(bounds.min.y).toBeCloseTo(0)
    expect(bounds.max.y).toBeCloseTo(rangerFit.height, 1)
    dispose(far)
  })
  it('plants both boots, tucks them in flight, and returns to a grounded stance', () => {
    const rig = hamster(0, 0.4)
    const p = pilot(0, 0, 'Scout', false)
    const m = new Motion()
    let time = 0
    function step(n: number) {
      for (let frame = 0; frame < n; frame++) {
        time += 1 / 60
        animate(rig, m, p, 1 / 60, time)
      }
    }
    step(30)
    for (const { foot } of rig.legs) expect(foot.position.y).toBeCloseTo(0.165)
    p.v.z = -8
    step(15)
    expect(rig.legs.some((l) => l.foot.position.y > 0.22)).toBe(true)
    p.jet = true
    p.v.y = 8
    step(25)
    expect(rig.jets.every((jet) => jet.visible)).toBe(true)
    expect(rig.legs.every((l) => l.foot.position.y > 0.21)).toBe(true)
    p.jet = false
    p.v.y = -12
    step(8)
    p.v.y = p.v.z = 0
    step(60)
    for (const { foot } of rig.legs) expect(foot.position.y).toBeCloseTo(0.165)
    expect(rig.jets.every((jet) => !jet.visible)).toBe(true)
    p.v.x = 8
    for (let i = 0; i < 60; i++) {
      step(1)
      expect(rig.legs[1].foot.position.x - rig.legs[0].foot.position.x).toBeGreaterThan(0.34)
    }
    p.slot = 1
    step(1)
    expect(m.twoHanded).toBeGreaterThan(0.5)
    step(24)
    expect(m.twoHanded).toBeLessThan(0.01)
    rig.group.updateMatrixWorld()
    rig.group.traverse((obj) => expect(obj.matrixWorld.elements.every(Number.isFinite)).toBe(true))
    dispose(rig.group)
  })
})
