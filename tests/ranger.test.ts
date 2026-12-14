import { describe, expect, it } from 'vitest'
import { Game, joinPlayer, pilot } from '../src/game'
import { rangerSuit } from '../src/catalog'
import { hamster } from '../src/hamster'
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
      skin: rangerSuit,
      room: '',
      online: true,
    })
    expect(game.state.players.every((p) => p.skin === rangerSuit)).toBe(true)
    joinPlayer(game.state, 1, 0, 'Crab')
    expect(game.state.players[1].skin).toBe(0)
    expect(game.state.players[0].skin).toBe(rangerSuit)
  })
  it('plants both boots, tucks them in flight, and returns to a grounded stance', () => {
    const rig = hamster(rangerSuit, 0.4)
    if (!rig.armored) throw new Error('Expected the armored rig')
    const p = pilot(0, rangerSuit, 'Scout', false)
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
