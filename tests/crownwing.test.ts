import { atDeadline } from './deadline'
import { arenaDefinition } from '../src/maps/registry'
import { rostersFor } from '../src/matchRules'
import { describe, it, expect } from 'vitest'
import { bladePose } from '../src/dawnstar'
import { contactTime, launchTime, strikeTime } from '../src/crownwing'
import { basin, ctfMode, maps } from '../src/catalog'
import { Game, joinPlayer, add, pt } from '../src/game'
import { boarding, hurtVehicle, rides } from '../src/vehicles'
import { parseRoomMessage, welcomeFrame, updateFrame } from '../src/roomProtocol'

function match(mode = 0) {
  const game = new Game({
    map: basin,
    mode,
    players: 4,
    level: 1,
    skin: 0,
    name: 'Pip',
    online: true,
    room: 'MECHA',
  })
  const s = game.state
  for (const p of s.players) joinPlayer(s, p.id, 0, 'Pilot ' + p.id)
  const [pilot, enemy, ally] = s.players,
    input = game.inputs[0]
  const index = s.vehicles.findIndex((v) => v.mech)
  const v = s.vehicles[index]
  function step(n = 1) {
    for (let j = 0; j < n; j++) game.step(1 / 60)
  }
  function board() {
    pilot.p = add(v.p, pt(2))
    input.take = true
    step()
    expect(pilot.ride).toBe(index)
  }
  return { game, s, v, index, input, step, board, pilot, enemy, ally }
}

describe('Crownwing', () => {
  it('aligns Dawnstar with contact and links the first sweep directly into the return', () => {
    const pose = (progress: number, combo: number) => bladePose(progress, combo, 0, 0, 0, 1)
    const contact = contactTime / strikeTime
    const leading = pose(contact, 1)
    const returning = pose(contact, 2)
    expect(leading.azimuth).toBeCloseTo(Math.PI / 2)
    expect(returning.azimuth).toBeCloseTo(leading.azimuth)
    expect(pose(contact - 0.1, 1).tilt).toBeLessThan(leading.tilt)
    expect(pose(contact - 0.1, 2).tilt).toBeGreaterThan(returning.tilt)
    const end = pose(1, 1)
    expect(pose(0, 2)).toMatchObject({ tilt: end.tilt, azimuth: end.azimuth, weight: end.weight })
    expect(pose(1, 3).azimuth - pose(0, 3).azimuth).toBeCloseTo(2 * Math.PI)
    expect(pose(1, 3).trail).toBe(0)
  })
  it('only parks in Sunspire, one per base, reachable on foot from spawn', () => {
    for (const map of maps.keys()) {
      const mode = arenaDefinition(map).modes[0]
      const game = new Game({
        map,
        mode,
        players: rostersFor(mode)[0],
        level: 1,
        skin: 0,
        name: 'Pip',
        online: false,
        room: '',
      })
      expect(game.state.vehicles.filter((v) => v.mech)).toHaveLength(map === basin ? 2 : 0)
    }
    const { game, s, pilot, input } = match()
    input.right = -1
    for (let i = 0; i < 240; i++) {
      game.step(1 / 60)
      if (boarding(pilot, s, game.blocks)?.kind === 'mech') break
    }
    expect(boarding(pilot, s, game.blocks)?.kind).toBe('mech')
  })
  it('launches on one tap, opens the wings, then lands once and throws nearby opponents clear', () => {
    const { v, enemy, game, input, board, step } = match()
    board()
    input.jump = true
    step(6)
    expect(v.mech?.windup).toBeGreaterThan(0)
    expect(v.p.y).toBe(0)
    step(70)
    expect(v.p.y).toBeGreaterThan(18)
    expect(v.mech?.wings).toBeGreaterThan(0.95)
    enemy.p = add(v.home, pt(0, 0, -8))
    enemy.immune = 0
    input.melee = true
    step()
    expect(v.mech?.diving).toBe(true)
    step(22)
    expect(v.p.y).toBe(0)
    expect(enemy.shield).toBe(0)
    expect(enemy.v.y).toBeGreaterThan(0)
    expect(game.shots.filter((s) => s.mount === 'mech' && !s.extra)).toHaveLength(1)
  })
  it('resolves two directional hits then a circular finisher and respects cover and teammates', () => {
    const { v, ally, enemy, s, input, game, board, step } = match(ctfMode)
    board()
    step(24)
    enemy.p = add(v.home, pt(0, 0, -6))
    ally.p = add(v.home, pt(1, 0, -5))
    const behind = s.players[3]
    behind.p = add(v.home, pt(0, 0, 4))
    ally.immune = enemy.immune = behind.immune = 0
    input.fire = true
    step(9)
    expect(enemy.shield).toBe(90)
    step(6)
    expect(enemy.shield).toBe(18)
    expect(behind.shield).toBe(90)
    game.blocks.push({ x: v.p.x, z: v.p.z - 3, w: 3, d: 0.2, h: 5 })
    step(33)
    expect(enemy.shield).toBe(18)
    expect(behind.shield).toBe(90)
    step(33)
    expect(behind.shield).toBe(0)
    expect(ally.shield).toBe(90)
    expect(game.shots.filter((s) => s.mount === 'mech' && !s.extra).map((s) => s.kind)).toEqual([
      'melee',
      'melee',
      'sword',
    ])
  })
  it('sustains a boosted glide until heat forces a landing', () => {
    const { v, input, board, step } = match()
    board()
    input.forward = 1
    input.fly = input.dash = true
    step(150)
    expect(v.p.y).toBeGreaterThan(14)
    expect(v.v.z).toBeLessThan(-50)
    step(60)
    expect(v.locked).toBe(true)
    input.fly = input.dash = false
    step(150)
    expect(v.locked).toBe(false)
    expect(v.mech?.clearance).toBeLessThan(0.1)
  })
  it('round-trips an occupied glide and rejects missing rig state', () => {
    const { game, v, index, input, board, step } = match()
    board()
    input.fly = true
    step(54)
    const session = parseRoomMessage(welcomeFrame(game, 0))
    if (!session || !('layout' in session)) throw new Error('Invalid welcome')
    expect(session.state.vehicles[index].mech).toEqual(v.mech)
    input.melee = true
    step()
    const frame = updateFrame(game.state, game.shots)
    expect(parseRoomMessage(frame, session)?.state.vehicles[index].mech?.diving).toBe(true)
    v.mech = undefined
    expect(parseRoomMessage(updateFrame(game.state, []), session)).toBeUndefined()
  })
  it('keeps flags out, protects the cockpit and restores a fresh rig after destruction', () => {
    const { game, v, board, pilot, enemy, s, step } = match(ctfMode)
    pilot.p = add(v.p, pt(2))
    s.ctf!.flags[1].carrier = pilot.id
    expect(boarding(pilot, s, game.blocks)).toBeUndefined()
    s.ctf!.flags[1].carrier = -1
    board()
    enemy.p = add(v.p, pt(0, 5.6, -10))
    enemy.yaw = Math.PI
    enemy.pitch = 0
    enemy.first = true
    game.combat.fire(enemy, game.blocks)
    expect(v.hull).toBeLessThan(rides.mech.hull)
    expect(pilot.shield).toBe(90)
    hurtVehicle(s, game.blocks, v, 500)
    expect(pilot.ride).toBe(-1)
    step(605)
    expect(v.hull).toBe(rides.mech.hull)
    expect(v.p).toEqual(v.home)
  })
})

it.each([
  ['windup', launchTime],
  ['swing', strikeTime],
  ['chain', 1.12],
  ['landed', 0.38],
] as const)('ends Crownwing %s at the first full tick', (key, seconds) => {
  const { v, board, step } = match()
  board()
  const mech = v.mech!
  mech[key] = seconds
  expect(atDeadline(seconds, step, () => !!mech[key])).toEqual([true, false, false])
})
