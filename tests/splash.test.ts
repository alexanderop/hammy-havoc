import { describe, expect, it } from 'vitest'
import { coast, ctfMode } from '../src/catalog'
import { floorHeight } from '../src/basinLayout'
import { trace } from '../src/arena'
import { dropFlag } from '../src/flags'
import { Game, pt } from '../src/game'
import { compileArena } from '../src/maps/compiler'
import { inspectLayout } from '../src/maps/inspect'
import { arenaSlot } from '../src/maps/registry'
import { splash } from '../src/maps/splash/definition'

const selection = { map: arenaSlot(splash.id)!, mode: 0, players: 4 }

function run(x: number, z: number, map = selection.map) {
  const g = new Game({ ...selection, map, skin: 0, level: 1, online: false, room: '', name: 'Pip' })
  g.state.players.length = 1
  const p = g.state.players[0]
  p.p = pt(x, floorHeight(g.layout.blocks, x, z), z)
  const controls = g.inputs[0]
  controls.yaw = 0
  return { p, controls, tick: () => g.step(1 / 60) }
}

describe.each([-1, 1])('Tidebreak catwalk at side %i', (side) => {
  it('carries a running pilot onto the deck through a midair swap and reload', () => {
    const { p, controls, tick } = run(11 * side, 11 * side, coast)
    controls.forward = side
    p.slots[1].ammo = 4
    for (let i = 0; i < 32; i++) tick()
    expect(p.v.y).toBeGreaterThan(0)
    controls.swap = true
    for (let i = 0; i < 16; i++) tick()
    expect(p.slot).toBe(1)
    controls.reload = true
    for (let i = 0; i < 34; i++) tick()
    expect(p.reload).toBeGreaterThan(0)
    expect(p.p.y).toBeCloseTo(4.6)
    expect(p.p.z * side).toBeLessThan(0)
    expect(p.fuel).toBe(100)
  })
  it('keeps the water lane open below the deck', () => {
    const { p, controls, tick } = run(11 * side, 5 * side, coast)
    controls.forward = side
    for (let i = 0; i < 72; i++) tick()
    expect(p.p.y).toBe(0)
    expect(p.p.z * side).toBeLessThan(-4)
  })
})

describe.each([-1, 1])('Splash Club springboard at side %i', (side) => {
  it('lets a pilot climb the stairs, launch and coast into the opposite half without fuel', () => {
    const { p, controls, tick } = run(11 * side, 15.5 * side)
    controls.forward = side
    for (let t = 0; t < 90 && side * p.p.z > 5.7; t++) tick()
    expect(p.p.y).toBeCloseTo(3.36)
    controls.forward = 0
    controls.right = -side
    for (let t = 0; t < 30 && p.v.y === 0; t++) tick()
    expect(p.v.y).toBeGreaterThan(0)
    controls.right = 0
    for (let t = 0; t < 110 && p.v.y !== 0; t++) tick()
    expect(p.p.y).toBeLessThan(-0.2)
    expect(p.p.y).toBeCloseTo(floorHeight(compileArena(selection).blocks, p.p.x, p.p.z))
    expect(p.p.x * side).toBeLessThan(0)
    expect(splash.water!(p.p.x, p.p.z, 22)).toBeGreaterThan(0)
    expect(p.fuel).toBe(100)
  })

  it('leaves a clear route through the water underneath', () => {
    const { p, controls, tick } = run(7 * side, 9 * side)
    controls.forward = side
    for (let t = 0; t < 55; t++) {
      tick()
      expect(p.p.y).toBeLessThan(-0.6)
      expect(p.v.y).toBe(0)
    }
    expect(p.p.z * side).toBeLessThan(3)
  })
})

it('validates launch vectors and includes them in the room fingerprint', () => {
  function revised(y: number) {
    return compileArena(selection, {
      ...splash,
      terrain(radius) {
        const blocks = splash.terrain(radius)
        for (const b of blocks) if (b.launch) b.launch.y = y
        return blocks
      },
    })
  }
  expect(() => revised(0)).toThrow('Invalid springboard')
  expect(revised(16).identity.hash).not.toBe(compileArena(selection).identity.hash)
})

it('catches perimeter walls that leave a gap beside the deck', () => {
  const layout = compileArena(selection, {
    ...splash,
    terrain(radius) {
      const blocks = splash.terrain(radius)
      for (const b of blocks) if (b.kind === 'rim' && b.z > 0) b.z += 1
      return blocks
    },
  })
  expect(inspectLayout(layout).issues).toContain('Perimeter wall misses the court edge')
})

it('walks down the entrance steps and back out across the opposite lip', () => {
  const { p, controls, tick } = run(0, 14)
  controls.forward = 1
  let deepest = 0
  for (let i = 0; i < 240 && p.p.z > -14; i++) {
    tick()
    deepest = Math.min(p.p.y, deepest)
  }
  expect(deepest).toBeLessThan(-1)
  expect(p.p.z).toBeLessThan(-13)
  expect(p.p.y).toBe(0)
})
it('traces through the surface and keeps dropped flags in the basin', () => {
  const game = new Game({
    ...selection,
    mode: ctfMode,
    skin: 0,
    level: 1,
    online: false,
    room: '',
    name: 'Pip',
  })
  const blocks = game.layout.blocks
  expect(trace(pt(0, 2, 0), pt(0, -1), blocks, 6)).toBeCloseTo(3.04, 2)
  const p = game.state.players[0]
  p.p = pt(0, -1.04, 0)
  const flag = game.state.ctf!.flags[1 - p.team]
  flag.carrier = p.id
  dropFlag(game.state, p, blocks)
  expect(flag.p.y).toBeCloseTo(-1.04)
  expect(flag.dropped).toBeGreaterThan(0)
})
