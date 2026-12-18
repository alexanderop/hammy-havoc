import { describe, expect, it } from 'vitest'
import { Game, pt, trace } from '../src/game'
import { ctfMode } from '../src/catalog'
import { escortMode } from '../src/matchRules'
import { arenaSlot } from '../src/maps/registry'
import { coverPlan } from '../src/maps/cover'
import { GroundNavigation } from '../src/navigation'
import { parseRoomMessage, welcomeFrame, updateFrame } from '../src/roomProtocol'
import { coverSync, Destruction } from '../src/sim/destruction'
import { readYard } from '../src/maps/freight'
import { indexTerrain } from '../src/spatial'

function room(map = 'switchyard', mode = 0) {
  const game = new Game({
    map: arenaSlot(map)!,
    players: 4,
    mode,
    level: 1,
    skin: 0,
    name: 'Pip',
    online: true,
    room: 'FRAME',
  })
  for (const pilot of game.state.players) {
    pilot.bot = false
    pilot.immune = 0
  }
  return game
}
const tick = 1 / 60

describe('destructible cover', () => {
  it('keeps the whole volley behind the crate, then opens the same lane for shots and bots', () => {
    const game = room()
    const { state, blocks, layout } = game
    const [p, q] = state.players
    p.p = pt(2.4, 0, 17.8)
    p.first = true
    p.yaw = Math.PI / 2
    p.pitch = -0.1
    q.p = pt(10, 0, 17.8)
    const nav = new GroundNavigation(layout, blocks)
    const slot = layout.cover.findIndex((c) => c.material === 'wood' && c.block.x > 0)
    const shield = q.shield
    function shoot() {
      p.cool = 0
      game.fire(p)
    }
    shoot()
    expect(state.integrity[slot]).toBeGreaterThan(0)
    expect(state.integrity[slot]).toBeLessThan(100)
    for (let j = 0; j < 8; j++) shoot()
    expect(state.integrity[slot]).toBe(0)
    expect(nav.route(p.p, q.p)!.length).toBeGreaterThan(1)
    expect(q.shield).toBe(shield)
    game.step(tick)
    expect(nav.route(p.p, q.p)).toEqual([q.p])
    p.first = true
    p.yaw = Math.PI / 2
    p.pitch = -0.1
    shoot()
    expect(q.shield).toBeLessThan(shield)
  })
  it('rebuilds partial damage and rubble from a late join and rejects corrupt updates', () => {
    const game = room()
    const { state, layout } = game
    const tower = layout.cover.find((c) => c.material === 'masonry')!
    const { x, z } = tower.block
    game.destruction.hit(tower.block, 300, 0)
    game.destruction.hit(layout.cover[0].block, 15, 0)
    game.step(tick)
    const message = parseRoomMessage(welcomeFrame(game, 0))
    if (!message || !('layout' in message)) throw new Error('Rejected welcome')
    expect(message.state.integrity).toEqual(state.integrity)
    const { blocks, cover } = message.layout
    const project = coverSync(blocks, cover)
    expect(project(message.state.integrity)).toBe(true)
    expect(project(message.state.integrity)).toBe(false)
    for (const terrain of [game.blocks, blocks]) {
      expect(trace(pt(x, 8, z), pt(0, -1), terrain, 9)).toBeCloseTo(8 - 0.85)
    }
    game.destruction.reset()
    const restored = parseRoomMessage(updateFrame(state, []), message)!
    project(restored.state.integrity)
    expect(trace(pt(x, 8, z), pt(0, -1), blocks, 9)).toBeCloseTo(8 - tower.block.h)
    for (const integrity of [
      [],
      [-1],
      ...[-1, 101, 0.5].map((bad) => state.integrity.map(() => bad)),
    ]) {
      expect(parseRoomMessage(updateFrame({ ...state, integrity }, []), message)).toBeUndefined()
    }
  })
  it('a rocket collapses a tower while its low footing still stops a ground-level shot', () => {
    const game = room()
    const { block } = game.layout.cover.find((c) => c.material === 'masonry' && c.block.x > 0)!
    const start = pt(block.x, 1.8, block.z + block.d / 2 + 0.5)
    game.state.orbs.push({
      id: 42,
      kind: 'rocket',
      owner: 0,
      p: start,
      v: pt(0, 0, -60),
      time: 1,
      attached: -1,
    })
    game.step(tick)
    expect(game.blocks).not.toContain(block)
    expect(trace(start, pt(0, 0, -1), game.blocks, 4)).toBe(4)
    expect(trace({ ...start, y: 0.5 }, pt(0, 0, -1), game.blocks, 4)).toBeCloseTo(0.5)
  })
  it('a reactor credits the trigger and respects teammates and intervening walls', () => {
    const game = room('switchyard', ctfMode)
    const [owner, enemy, ally, screened] = game.state.players
    const { block } = game.layout.cover.find((c) => c.material === 'reactor' && c.block.x > 0)!
    enemy.p = pt(block.x + 3, 0, block.z)
    ally.p = pt(block.x - 3, 0, block.z)
    screened.p = pt(block.x + 5, 0, block.z - 2.5)
    game.blocks.push({ x: block.x + 3, z: block.z - 1.7, w: 0.5, d: 1.6, h: 3 })
    indexTerrain(game.blocks)
    const protectedShield = screened.shield
    const friendlyShield = ally.shield
    enemy.shield = 0
    enemy.life = 2
    game.destruction.hit(block, 160, owner.id)
    game.step(tick)
    expect(enemy.dead).toBeGreaterThan(0)
    expect(owner.kos).toBe(1)
    expect(ally.shield).toBe(friendlyShield)
    expect(screened.shield).toBe(protectedShield)
    expect(
      parseRoomMessage(updateFrame(game.state, game.shots), {
        id: 0,
        options: game.options,
        layout: game.layout,
      }),
    ).toBeDefined()
  })
  it('shields nearby panels until the next explosion', () => {
    const blocks = indexTerrain(
      [1, 2].map((x) => ({ x, z: 0, w: 0.5, d: 3, h: 3, breakable: 'glass' as const })),
    )
    const hp = [100, 100]
    const destruction = new Destruction(blocks, coverPlan(blocks), hp)
    const blast = () => destruction.blast(pt(0, 1, 0), 6, 170, 0)
    blast()
    expect(hp).toEqual([0, 100])
    destruction.flush(() => {})
    blast()
    expect(hp).toEqual([0, 0])
  })
  it('chains two adjacent reactors once with original credit and restores both on side swap', () => {
    const game = room('bloomworks', escortMode)
    const { state, layout } = game
    const original = game.blocks.slice()
    state.escort!.setup = 0
    const core = layout.cover.find((c) => c.block.x === 0)!
    game.destruction.hit(core.block, 180, 1)
    game.step(tick)
    expect(game.shots.filter((s) => s.kind === 'pop' && !s.extra).map((s) => s.id)).toEqual([1, 1])
    expect(state.integrity.filter((n) => !n)).toHaveLength(2)
    state.escort!.delivered = true
    state.escort!.notice = 2.4
    game.step(tick)
    expect(state.escort!.attack).toBe(1)
    expect(state.integrity.every((n) => n === 100)).toBe(true)
    expect(game.blocks).toEqual(original)
  })
  it('settles a dropped flag when its support is rammed by a driven skimmer', () => {
    const game = room('switchyard', ctfMode)
    const { state, layout } = game
    const { block } = layout.cover.find((c) => c.material === 'wood' && c.block.x > 0)!
    const flag = state.ctf!.flags[0]
    flag.dropped = 8
    flag.p = pt(block.x, block.h, block.z)
    const driver = state.players[0]
    driver.ride = state.vehicles.findIndex((v) => v.kind === 'skimmer')
    driver.seat = 'driver'
    const ride = state.vehicles[driver.ride]
    ride.p = pt(block.x, 0, block.z + block.d / 2 + 1.7)
    ride.v.z = -18
    game.inputs[0].forward = 1
    game.inputs[0].yaw = 0
    game.step(tick)
    expect(game.blocks).not.toContain(block)
    expect(flag.p).toEqual(pt(block.x, 0, block.z))
  })
  it('rejects unknown materials and stairs on breakable pairs', () => {
    const piece = { x: 3, z: 4, w: 3, d: 4, h: 2 }
    for (const extra of [{ breakable: 'paper' }, { breakable: 'wood', stairs: 2 }]) {
      expect(() => readYard({ format: 1, ridge: 4, pieces: [{ ...piece, ...extra }] })).toThrow()
    }
  })
})
