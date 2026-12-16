import { describe, expect, it } from 'vitest'
import { Game, pt } from '../src/game'
import { arenaSlot } from '../src/maps/registry'
import { canopy, lookoutHeight } from '../src/maps/canopy/definition'

function traverse(x: number, z: number) {
  const game = new Game({
    map: arenaSlot(canopy.id)!,
    mode: 0,
    players: 4,
    online: false,
    room: '',
    skin: 0,
    level: 1,
    name: 'Pip',
  })
  game.state.players.length = 1
  const p = game.state.players[0]
  p.p = pt(x, 0, z)
  const controls = game.inputs[0]
  controls.yaw = 0
  return { p, controls, tick: () => game.step(1 / 60) }
}

describe.each([-1, 1])('Canopy traversal from side %i', (side) => {
  it('lets pilots climb through both treehouses and cross the rope bridge without flying', () => {
    const { p, controls, tick } = traverse(11.7 * side, 23 * side)
    controls.forward = side
    for (let i = 0; i < 180 && p.p.z * side > 0.6; i++) tick()
    expect(p.p.y).toBeCloseTo(lookoutHeight)
    controls.forward = 0
    controls.right = -side
    for (let i = 0; i < 180 && p.p.x * side > -11; i++) {
      tick()
      expect(p.p.y).toBeCloseTo(lookoutHeight)
    }
    expect(p.p.x * side).toBeLessThan(-11)
    expect(p.fuel).toBe(100)
  })
  it.each([0, 1])('bounces from a mushroom to the bridge with forward input %i', (forward) => {
    const { p, controls, tick } = traverse(4.3 * side, 13 * side)
    controls.forward = side
    for (let i = 0; i < 30 && p.v.y === 0; i++) tick()
    expect(p.v.y).toBeGreaterThan(0)
    controls.forward = forward * side
    for (let i = 0; i < 110 && p.v.y !== 0; i++) tick()
    expect(p.p.y).toBeCloseTo(lookoutHeight)
    expect(Math.abs(p.p.z)).toBeLessThan(2.2)
    expect(p.fuel).toBe(100)
  })
  it('keeps the path behind the waterfall and the lower crossing walkable', () => {
    for (const [x, z] of [
      [-13, 15],
      [0, 13],
    ]) {
      const { p, controls, tick } = traverse(x * side, z * side)
      controls.forward = side
      for (let i = 0; i < 130; i++) {
        tick()
        expect(p.p.y).toBe(0)
      }
      expect(p.p.z * side).toBeLessThan(-2)
    }
  })
})

it.each([2, 4, 8])(
  'opens with a clear run from spawn to the high crossing for %i players',
  (players) => {
    const game = new Game({
      map: arenaSlot(canopy.id)!,
      mode: 0,
      players,
      online: false,
      room: '',
      skin: 0,
      level: 1,
      name: 'Pip',
    })
    const p = game.state.players[0]
    game.state.players.length = 1
    const input = game.inputs[0]
    input.yaw = p.yaw
    input.forward = 1
    for (let i = 0; i < 280; i++) {
      game.step(1 / 60)
      if (p.warp) input.forward = 0
    }
    expect(p.p.y).toBeCloseTo(lookoutHeight)
    expect(p.fuel).toBe(100)
  },
)
