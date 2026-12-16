import { parseRoomMessage, welcomeFrame } from '../src/roomProtocol'
import { garageDoors } from '../src/maps/overdrive/shutters'
import { terrainRevision } from '../src/spatial'
import { describe, expect, it } from 'vitest'
import { Game, pt } from '../src/game'
import { arenaSlot } from '../src/maps/registry'
import { circuit, deckHeight, jumpX, overdrive } from '../src/maps/overdrive/definition'

function driver(x: number, z: number, yaw: number, players = 4, kind = 'buggy') {
  const g = new Game({
    map: arenaSlot(overdrive.id)!,
    mode: 0,
    players,
    name: 'Pip',
    skin: 0,
    level: 0,
    online: false,
    room: '',
  })
  g.state.players.length = 1
  const p = g.state.players[0]
  const index = g.state.vehicles.findIndex((v) => v.kind === kind && v.home.z < 0 === z < 0)
  const car = g.state.vehicles[index]
  car.p = pt(x, 0, z)
  car.yaw = yaw
  p.ride = index
  p.seat = 'driver'
  const controls = g.inputs[0]
  controls.yaw = yaw
  controls.forward = 1
  const tick = () => g.step(1 / 60)
  return { car, controls, tick, g }
}

describe.each([1, -1])('Overdrive, side %i', (s) => {
  it('crosses above the zone and rolls back down to track level', () => {
    const { car, tick } = driver(-39 * s, 0, (Math.PI / 2) * s)
    let top = 0
    for (let i = 0; i < 270; i++) {
      tick()
      top = Math.max(top, car.p.y)
    }
    expect(top).toBeCloseTo(deckHeight)
    expect(car.p.y).toBe(0)
    expect(car.p.x * s).toBeGreaterThan(35)
  })
  it('drives out of the garage through the underpass at full speed', () => {
    const { car, controls, tick } = driver(-2.38 * s, 57 * s, s > 0 ? 0 : Math.PI)
    controls.dash = true
    for (let i = 0; i < 220; i++) {
      tick()
      expect(car.p.y).toBe(0)
    }
    expect(car.p.z * s).toBeLessThan(-30)
  })
  it.each(['buggy', 'skimmer'])(
    'launches the %s over the flyover through the opposite pit gate',
    (kind) => {
      const { g, car, controls, tick } = driver(-jumpX * s, 36 * s, s > 0 ? 0 : Math.PI, 4, kind)
      controls.dash = true
      const gate = g.blocks.find((b) => b.kind === 'shutter' && b.z * s < 0)!
      expect(gate).toBeDefined()
      let clearance = 0
      let passedGate = false
      for (let i = 0; i < 190; i++) {
        tick()
        if (Math.abs(car.p.z) < 1) clearance = Math.max(clearance, car.p.y)
        if (Math.abs(car.p.z - gate.z) < 1) {
          expect(g.blocks).not.toContain(gate)
          passedGate = true
        }
      }
      expect(passedGate).toBe(true)
      expect(g.blocks).toContain(gate)
      expect(clearance).toBeGreaterThan(deckHeight)
      expect(car.p.y).toBe(0)
      expect(car.p.z * s).toBeLessThan(-30)
    },
  )
})

it.each([2, 4, 8])('completes a continuous lap with %i players', (players) => {
  const { g, car, tick, controls } = driver(-37, 0, Math.PI / 2, players)
  const { x, z } = circuit(g.state.radius)
  const corners = [
    [x - 13, 0],
    [x - 4, 5],
    [x, 16],
    [x, z - 16],
    [x - 5, z - 5],
    [x - 16, z],
    [16, z],
    [5, z - 5],
    [0, z - 16],
  ]
  const lap = [...corners, ...[...corners].reverse().map(([a, b]) => [-a, -b]), [-10, 0]]
  for (const [a, b] of lap) {
    for (let t = 0; t < 300 && Math.hypot(a - car.p.x, b - car.p.z) > 6; t++) {
      controls.yaw = Math.atan2(a - car.p.x, car.p.z - b)
      tick()
    }
    expect(
      Math.hypot(a - car.p.x, b - car.p.z),
      JSON.stringify({ a, b, pos: car.p }),
    ).toBeLessThanOrEqual(6)
  }
})

it('lets the driver get out and back in above a second car using the underpass', () => {
  const { g, car, controls, tick } = driver(4, 0, Math.PI / 2)
  car.p.y = deckHeight
  const lower = g.state.vehicles[1]
  lower.p = pt(4, 0, 0)
  const p = g.state.players[0]
  controls.forward = 0
  tick()
  controls.take = true
  tick()
  expect(p.ride).toBe(-1)
  expect(p.p.y).toBeCloseTo(deckHeight)
  controls.take = true
  tick()
  expect(g.state.vehicles[p.ride]).toBe(car)
  expect(lower.p.y).toBe(0)
})

it('restores a retracted pit gate for a late join and closes only once the lane clears', () => {
  const g = new Game({
    map: arenaSlot(overdrive.id)!,
    mode: 2,
    players: 4,
    name: 'Pip',
    skin: 0,
    level: 1,
    online: true,
    room: 'TRACK',
  })
  const gate = g.blocks.find((b) => b.kind === 'shutter')!
  const p = g.state.players[0]
  const start = { ...p.p }
  p.p = pt(gate.x, 0, gate.z + 4)
  g.step(1 / 60)
  expect(g.blocks).not.toContain(gate)
  const packet = parseRoomMessage(welcomeFrame(g, 1))
  if (!packet || !('layout' in packet)) throw new Error('Missing arena on join')
  const blocks = packet.layout.blocks
  const sync = garageDoors(blocks)!
  const revision = terrainRevision(blocks)
  sync(packet.state)
  expect(blocks.some((b) => b.kind === 'shutter' && b.z === gate.z)).toBe(false)
  expect(terrainRevision(blocks)).toBeGreaterThan(revision)
  p.p = start
  const flag = g.state.ctf!.flags[0]
  flag.p = pt(gate.x, 0, gate.z)
  flag.dropped = 1
  g.step(1 / 60)
  expect(g.blocks).not.toContain(gate)
  flag.dropped = 0
  flag.p = { ...flag.home }
  g.step(1 / 60)
  sync(g.state)
  expect(g.blocks).toContain(gate)
  expect(blocks).toContainEqual(gate)
})

it('splits flag runners between the underpass and the outer bend on foot', () => {
  const match = new Game({
    map: arenaSlot(overdrive.id)!,
    mode: 2,
    players: 4,
    name: 'Pip',
    skin: 0,
    level: 2,
    online: false,
    room: '',
  })
  const { players, vehicles } = match.state
  vehicles.length = 0
  for (const pilot of players) {
    pilot.bot = true
    if (pilot.team === 1) pilot.dead = 60
  }
  const crossings = new Map<number, number>()
  for (let frame = 0; frame < 60 * 25 && crossings.size < 2; frame++) {
    match.step(1 / 60)
    for (const runner of [players[0], players[2]]) {
      if (runner.p.z <= 0 && !crossings.has(runner.id))
        crossings.set(runner.id, Math.abs(runner.p.x))
    }
  }
  expect(crossings.get(0)).toBeLessThan(9)
  expect(crossings.get(2)).toBeGreaterThan(30)
})
