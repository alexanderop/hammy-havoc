import { atDeadline } from './deadline'
import { arenaSlot } from '../src/maps/registry'
import { escortMode } from '../src/matchRules'
import { expect, it } from 'vitest'
import { Game, input, pt } from '../src/game'
import { parseInput, parseRoomMessage, welcomeFrame } from '../src/roomProtocol'
import { fleet } from '../src/vehicles'
import { hookTarget } from '../src/sim/grapple'

function setup() {
  const game = new Game({
    map: 0,
    mode: 0,
    skin: 0,
    players: 2,
    name: 'Reel',
    room: 'ABCDE',
    online: true,
    level: 1,
  })
  const { state } = game
  const [pilot, other] = state.players
  pilot.p = pt()
  pilot.first = true
  pilot.pitch = 0
  other.p = pt(10, 0, 10)
  other.bot = false
  state.vehicles = []
  state.pads = []
  game.blocks = [{ x: 0, z: -26, w: 22, d: 2, h: 10 }]
  const control = game.inputs[0]
  Object.assign(control, { first: true, pitch: 0, grapple: true })
  const step = (ticks = 1) => {
    for (let n = 0; n < ticks; n++) game.step(1 / 60)
  }
  return { game, state, pilot, other, control, step }
}

it('spools out before pulling, swings across the aim line and coasts on a second tap', () => {
  const { pilot, step, control } = setup()
  step(10)
  expect(pilot.grapple?.at.z).toBeCloseTo(-25)
  expect(pilot.p.z).toBe(0)
  control.right = 1
  step(30)
  expect(pilot.p.x).toBeGreaterThan(1)
  expect(pilot.v.z).toBeLessThan(-17)
  control.grapple = true
  control.right = 0
  const start = { ...pilot.p }
  step(10)
  expect(pilot.grapple?.released).toBeGreaterThan(0)
  expect(pilot.p.z).toBeLessThan(start.z - 2.5)
  expect(pilot.p.x).toBeGreaterThan(start.x + 0.9)
  step(60)
  expect(pilot.grapple).toBeUndefined()
  control.grapple = true
  step()
  expect(pilot.grapple).toBeUndefined()
})

it.each([
  [5, 11],
  [8, 17],
  [10, 25],
])('clears a %im ledge approached from %im without crossing its face', (height, distance) => {
  const { game, pilot, step, control } = setup()
  game.blocks = [{ x: 0, z: -distance - 5, w: 12, d: 10, h: height }]
  control.pitch = Math.atan2(height - 2.25, distance)
  for (let n = 0; n < 110; n++) {
    step()
    if (pilot.p.z < -distance) break
    if (pilot.p.y < height) expect(pilot.p.z).toBeGreaterThanOrEqual(-distance + 0.52)
  }
  expect(pilot.p.z).toBeLessThan(-distance)
  expect(pilot.p.y).toBeGreaterThanOrEqual(height)
  expect(pilot.fuel).toBe(100)
})

it('follows a moving vehicle and releases when it despawns', () => {
  const { state, step, pilot } = setup()
  const ride = fleet(30, false)[0]
  ride.p = pt(0, 0, -15)
  state.vehicles = [ride]
  step(15)
  expect(pilot.grapple?.kind).toBe('vehicle')
  ride.p.x = 2
  step()
  expect(pilot.grapple?.at.x).toBe(2)
  ride.wait = 3
  step()
  expect(pilot.grapple?.released).toBeGreaterThan(0)
})

it('rejects a miss without charging, and cuts a line when its wall breaks', () => {
  const { game, pilot, step, control } = setup()
  const wall = game.blocks.pop()!
  step()
  expect(pilot.hookCooldown).toBe(0)
  game.blocks = [wall]
  control.grapple = true
  step(24)
  game.blocks = []
  step()
  expect(pilot.grapple?.released).toBeGreaterThan(0)
})

it('tracks moving pilots without pulling them and cuts on obstruction', () => {
  const { game, other, pilot, step } = setup()
  other.p = pt(0, 0, -18)
  step(18)
  expect(pilot.grapple?.kind).toBe('pilot')
  other.p.x = 3
  step()
  expect(pilot.grapple?.at.x).toBe(3)
  expect(other.v).toEqual(pt())
  game.blocks = [{ x: 0, z: -8, w: 9, d: 2, h: 6 }]
  step()
  expect(pilot.grapple?.released).toBeGreaterThan(0)
})

it('claims a weapon only at cable arrival without pulling the pilot', () => {
  const { state, pilot, step, control } = setup()
  state.pads = [{ p: pt(0, 0, -14), kind: 'shotgun', wait: 0 }]
  control.pitch = -0.08
  step(5)
  expect(state.pads[0].wait).toBe(0)
  step(12)
  expect(pilot.slots[pilot.slot].kind).toBe('shotgun')
  expect(pilot.p).toEqual(pt())
  expect(state.pads[0].wait).toBeGreaterThan(15)
})

it('latches a tap, sends the authoritative anchor and rejects invalid target references', () => {
  const game = new Game({
    map: 0,
    mode: 0,
    skin: 0,
    players: 2,
    name: 'Reel',
    room: 'ABCDE',
    online: true,
    level: 1,
  })
  const p = game.state.players[0]
  game.inputs[0] = parseInput('{}', parseInput('{"grapple":true,"at":{"x":2000}}', input()))
  game.inputs[0].pitch = -0.55
  game.step(1 / 60)
  expect(p.grapple).toBeDefined()
  expect(game.inputs[0].grapple).toBe(false)
  expect(parseRoomMessage(welcomeFrame(game, 0))?.state.players[0].grapple).toEqual(p.grapple)
  p.grapple = { ...p.grapple!, kind: 'pilot', index: 9 }
  expect(parseRoomMessage(welcomeFrame(game, 0))).toBeUndefined()
})

it('keeps the existing Escort ability and rejects grappling there', () => {
  const { state, pilot, game } = setup()
  expect(hookTarget(pilot, state, game.blocks)).toBeDefined()
  const escort = new Game({
    ...game.options,
    mode: escortMode,
    map: arenaSlot('bloomworks')!,
    players: 4,
  })
  expect(hookTarget(pilot, escort.state, game.blocks)).toBeUndefined()
})

it('retrieves a loose gun by stable id with its actual magazine', () => {
  const { pilot, step, state, control } = setup()
  state.drops = [
    { id: 523, slot: { kind: 'rocket', ammo: 1, reserve: 2 }, p: pt(0, 0.2, -12), v: pt(), age: 0 },
  ]
  control.pitch = -0.15
  step(15)
  expect(state.drops).toHaveLength(0)
  expect(pilot.slots[pilot.slot]).toEqual({ kind: 'rocket', ammo: 1, reserve: 2 })
})

it.each([299, 300, 301])('checks a fresh grapple tap %i ticks after launch', (ticks) => {
  const { pilot, control, step } = setup()
  step()
  expect(pilot.grapple?.kind).toBe('surface')
  control.grapple = true
  step() // Release before the hook pulls the pilot away from the starting point.
  step(ticks - 2)
  control.grapple = true
  step()
  expect(pilot.grapple?.kind).toBe(ticks < 300 ? undefined : 'surface')
})

it('clears a released hook after its recovery window', () => {
  const { pilot, control, step } = setup()
  step(15)
  control.grapple = true
  step()
  expect(atDeadline(0.65, step, () => !!pilot.grapple)).toEqual([true, false, false])
})
