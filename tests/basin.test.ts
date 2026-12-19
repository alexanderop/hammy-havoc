import { rangerFit } from '../src/rangerFit'
import { describe, expect, it } from 'vitest'
import { RenderMotion } from '../src/renderMotion'
import { Game, joinPlayer, pt, trace, camera, aim, sub } from '../src/game'
import { basinRoads } from '../src/basinRoads'
import { flightCeiling, rides } from '../src/vehicles'
import { basin } from '../src/catalog'
import { basinHeight, turbineAngle, turbineHubOffset } from '../src/basinLayout'

function match(players: number, bots = false) {
  const game = new Game({
    players,
    map: basin,
    online: false,
    mode: 0,
    level: 1,
    skin: 5,
    name: 'Taro',
    room: '',
  })
  const s = game.state
  if (!bots) for (const p of s.players) joinPlayer(s, p.id, p.skin, p.name)
  const step = (frames = 1) => {
    for (let n = 0; n < frames; n++) game.step(1 / 60)
  }
  return { game, s, p: s.players[0], input: game.inputs[0], step }
}
describe.each([2, 3, 4, 5, 6, 7, 8])('Sunspire Basin with %i players', (players) => {
  it('keeps spawn positions and pickups clear and supported after joining', () => {
    const { game, s } = match(players)
    expect(s.depth - s.radius).toBe(32)
    expect(s.players.map((p) => p.p)).toEqual(game.spawns.slice(0, players))
    for (const p of [...game.spawns, ...s.pads.map((d) => d.p), ...game.gates.map((g) => g.exit)]) {
      const y = 15 - trace(pt(p.x, 15, p.z), pt(0, -1), game.blocks, 20, 0.42)
      expect(y).toBeCloseTo(p.y + 0.42, 1)
    }
  })
  it('keeps both marked routes clear for the buggy', () => {
    const { s, game } = match(players)
    const roads = basinRoads(s.radius)
    for (const path of [roads.inner, roads.outer]) {
      for (const sign of [-1, 1]) {
        const blocked = game.blocks.find(
          (b) =>
            !b.bottom &&
            path.some(
              (p) =>
                Math.abs(p.x * sign - b.x) < b.w / 2 + rides.buggy.radius &&
                Math.abs(p.z * sign - b.z) < b.d / 2 + rides.buggy.radius,
            ),
        )
        expect(blocked).toBeUndefined()
      }
    }
  })
  it('supports the bridge resupply and lets an aircraft cruise underneath', () => {
    const { game, s, p, input, step } = match(players)
    const decks = game.blocks.filter((b) => b.kind === 'bridge')
    expect(decks).toHaveLength(2)
    for (const deck of decks) {
      expect(s.pads).toContainEqual({ kind: 'refill', p: pt(deck.x, deck.h, deck.z), wait: 0 })
      expect(trace(pt(deck.x, 5, deck.z), pt(0, 1), game.blocks, 12)).toBeCloseTo(deck.bottom! - 5)
    }
    const pad = s.vehicles.findIndex((v) => v.kind === 'plane')
    const craft = s.vehicles[pad]
    p.ride = pad
    input.forward = 1
    step(Math.ceil(((craft.p.z - Math.abs(decks[0].z) + 14) * 60) / 26))
    expect(craft.p.z).toBeLessThan(Math.abs(decks[0].z) - 7)
    expect(craft.p.y).toBeGreaterThan(4.8)
    expect(craft.p.y + 2.35).toBeLessThan(decks[0].bottom!)
  })
  it('walks up each stairway and sends only the right side to the overlook', () => {
    for (const sign of [-1, 1])
      for (const side of [-1, 1]) {
        const { game, p, s, input, step } = match(players)
        p.p = pt(side * sign * 9, 0, sign * (s.depth - 3))
        input.yaw = sign === 1 ? 0 : Math.PI
        input.forward = 1
        for (let i = 0; i < 110 && !p.warp; i++) step()
        if (side === 1) {
          expect(p.warp).toBeGreaterThan(0)
          expect(p.p).toEqual(game.gates.find((g) => g.sign === sign)?.exit)
        } else {
          expect(p.warp).toBe(0)
          expect(p.p.y).toBeCloseTo(4.8)
        }
      }
  })
  it('breaks ground-level visibility, leaves a high sightline and lets the buggy cross both rises', () => {
    const { game, s, p, input, step } = match(players)
    const start = s.depth - 9
    expect(trace(pt(0, 1.5, start), pt(0, 0, -1), game.blocks, 2 * start)).toBeLessThan(start)
    expect(trace(pt(0, 6, start), pt(0, 0, -1), game.blocks, 2 * start)).toBe(2 * start)
    const buggy = s.vehicles[0]
    p.ride = 0
    input.forward = 1
    const peaks = [0, 0]
    for (let frame = 0; frame < (60 * s.depth) / 7 && buggy.p.z > -start + 6; frame++) {
      step()
      const i = buggy.p.z > 0 ? 0 : 1
      peaks[i] = Math.max(peaks[i], buggy.p.y)
    }
    expect(buggy.p.z).toBeLessThan(-start + 7)
    expect(Math.min(...peaks)).toBeGreaterThan(2)
    expect(buggy.p.y).toBeCloseTo(basinHeight(buggy.p.x, buggy.p.z, s.radius))
  })
  it('supports driving below the bridge and landing on the roof', () => {
    const { game, s, p, input, step } = match(players)
    const x = s.radius - 3.5,
      z = -0.195 * s.radius
    expect(trace(pt(x, 2, z), pt(0, 1), game.blocks, 20)).toBeCloseTo(5.6)
    p.p = pt(x, 0, z)
    input.fly = true
    step(90)
    expect(p.p.y + rangerFit.height).toBeCloseTo(7.6)
    p.p.y = 13
    input.fly = false
    step(45)
    expect(p.p.y).toBeCloseTo(11.6)
    p.ride = 0
    const buggy = s.vehicles[0]
    buggy.p = pt(x, 0, z + 10)
    input.forward = 1
    step(90)
    expect(buggy.p.z).toBeLessThan(z - 8)
  })
})
it.each([2, 4])('bots find an opponent in a %i player match', (players) => {
  const { s, step } = match(players, true)
  step(60 * 90)
  expect(s.players.some((p) => p.kos > 0)).toBe(true)
})

describe('Kestrel flight', () => {
  function boarded() {
    const m = match(4)
    const plane = m.s.vehicles.find((v) => v.kind === 'plane')!
    m.p.p = pt(plane.p.x, 0, plane.p.z + 3.1)
    m.input.take = true
    m.step()
    expect(m.s.vehicles[m.p.ride]).toBe(plane)
    return { ...m, plane }
  }

  it('launches toward the crosshair, explodes on impact and leaves personal ammo alone', () => {
    const { game, s, p, input, plane, step } = boarded()
    game.blocks = []
    plane.p.y = 12
    const target = s.players[1]
    target.p = pt(plane.p.x, 0, plane.p.z - 29)
    target.immune = 0
    input.yaw = 0
    input.pitch = Math.atan2(1.18 - (plane.p.y + 3.3), 29 - 0.55)
    const ammo = p.slots[p.slot].ammo
    input.rocket = true
    step()
    expect(s.orbs).toHaveLength(1)
    expect(s.orbs[0]).toMatchObject({ kind: 'rocket', owner: p.id })
    expect(s.orbs[0].v.y).toBeLessThan(0)
    expect(target.dead).toBe(0)
    step(40)
    expect(target.dead).toBeGreaterThan(0)
    expect(s.orbs).toHaveLength(0)
    expect(p.slots[p.slot].ammo).toBe(ammo)
    expect(plane.hull).toBe(rides.plane.hull)
    expect(p.ride).toBeGreaterThanOrEqual(0)
  })

  it('reloads on the aircraft independently of pulse fire and consumes each click once', () => {
    const { game, input, plane, step } = boarded()
    input.pitch = 0.25
    input.fire = input.rocket = true
    step()
    expect(game.shots.map((shot) => shot.kind)).toEqual(['rocket', 'pulse'])
    expect(plane.rocketCooldown).toBe(2.5)
    expect(input.rocket).toBe(false)
    input.fire = false
    input.rocket = true
    step(149)
    expect(plane.rocketCooldown).toBeGreaterThan(0)
    step()
    expect(plane.rocketCooldown).toBe(0)
    expect(game.shots.filter((shot) => shot.kind === 'rocket')).toHaveLength(1)
    input.rocket = true
    step()
    expect(game.shots.filter((shot) => shot.kind === 'rocket')).toHaveLength(2)
  })

  it('ignores a rocket click during boost, after ejection and on other vehicles', () => {
    const { s, p, input, plane, step } = boarded()
    input.forward = 1
    input.dash = input.rocket = true
    step()
    expect(plane.boost).toBe(true)
    input.dash = false
    step()
    expect(plane.rocketCooldown).toBe(0)
    input.take = input.rocket = true
    step()
    expect(p.ride).toBe(-1)
    const manta = s.vehicles.find((v) => v.kind === 'skimmer')!
    p.p = { ...manta.p }
    input.take = input.rocket = true
    step()
    expect(s.vehicles[p.ride]).toBe(manta)
    expect(s.orbs).toHaveLength(0)
  })

  it('banks into a turn, leads with the camera and brakes back to a level hover', () => {
    const { input, plane, step } = boarded()
    plane.p.y = 28
    input.forward = 1
    step(60)
    for (let n = 0; n < 24; n++) {
      input.yaw += 2.4 / 60
      step()
    }
    expect(plane.yaw).toBeLessThan(input.yaw)
    expect(plane.yaw).toBeGreaterThan(0.45)
    expect(plane.v.x).toBeGreaterThan(10)
    expect(plane.airframe!.bank).toBeLessThan(-0.25)
    const stop = { ...plane.p }
    input.forward = 0
    step(10)
    expect(plane.airframe!.pitch).toBeGreaterThan(0)
    step(110)
    expect(plane.v).toEqual(pt())
    expect(Math.hypot(plane.p.x - stop.x, plane.p.z - stop.z)).toBeLessThan(4)
    expect(plane.airframe!.bank).toBeCloseTo(0)
    expect(plane.p.y).toBe(28)
  })

  it('holds altitude in normal flight, dives on boost and lets manual climb take priority', () => {
    const { input, plane, step } = boarded()
    plane.p.y = 34
    input.pitch = -0.86
    input.forward = 1
    step(34)
    expect(plane.p.y).toBe(34)
    input.dash = true
    step()
    expect(plane.airframe!.boost).toBeLessThan(0.2)
    step(35)
    expect(plane.p.y).toBeLessThan(28)
    input.fly = true
    step(28)
    expect(plane.v.y).toBeGreaterThan(15)
    input.fly = false
    input.pitch = 0.6
    step(10)
    expect(plane.v.y).toBeGreaterThan(8)
  })

  it('leaves room above the nose when looking straight down', () => {
    const { input, plane, step, p, game } = boarded()
    plane.p.y = 34
    input.pitch = -1.21
    step()
    const { eye } = camera(p, game.blocks)
    const up = aim(p.yaw, p.pitch + Math.PI / 2)
    const toEye = sub(eye, pt(plane.p.x, plane.p.y + 1, plane.p.z))
    expect(toEye.x * up.x + toEye.y * up.y + toEye.z * up.z).toBeGreaterThan(3)
  })

  it.each([-1, 1])('rolls in direction %i, requires clearance and waits to rearm', (side) => {
    const { input, plane, p, step } = boarded()
    input.swap = true
    step()
    expect(plane.airframe!.rollCooldown).toBe(0)
    plane.p.y = 19
    const start = plane.p.x
    input.right = side
    input.swap = true
    step()
    input.right = 0
    step(45)
    expect((plane.p.x - start) * side).toBeGreaterThan(6)
    expect(plane.p.y).toBe(19)
    expect(p.ride).toBeGreaterThanOrEqual(0)
    expect(plane.airframe!.canRoll).toBe(false)
    input.swap = true
    step()
    expect(plane.airframe!.rollCooldown).toBeLessThan(1.7)
    step(97)
    expect(plane.airframe!.canRoll).toBe(false)
    step()
    expect(plane.airframe!.canRoll).toBe(true)
    step()
    expect(plane.airframe!.canRoll).toBe(true)
    expect(plane.airframe!.bank).toBeCloseTo(0)
  })

  it('blends online position and bank together without changing the room snapshot', () => {
    const { s, plane, input, p, step } = boarded()
    plane.p.y = 22
    input.right = 1
    step(6)
    const before = structuredClone(s)
    step(2)
    const motion = new RenderMotion()
    motion.captureRoom(before, s)
    const between = motion.sample(s, 0.5)
    const prev = before.vehicles[p.ride]
    const blended = between.vehicles[p.ride]
    expect(blended.p.x).toBeCloseTo((prev.p.x + plane.p.x) / 2)
    expect(blended.airframe!.bank).toBeCloseTo((prev.airframe!.bank + plane.airframe!.bank) / 2)
    expect(blended.airframe).not.toBe(plane.airframe)
    expect(between.players[0].p.x).toBeCloseTo(blended.p.x)
    expect(plane.p.x).toBeGreaterThan(blended.p.x)
  })

  it('reserves one seat and takes off over the new sandstone spur', () => {
    const { game, s, input, plane, step } = boarded()
    expect(s.vehicles.filter((v) => v.kind === 'plane')).toHaveLength(2)
    s.players[1].p = pt(plane.p.x + 2.9, 0, plane.p.z)
    game.inputs[1].take = true
    input.fly = true
    step(150)
    expect(s.players[1].ride).toBe(-1)
    expect(plane.p.y).toBeGreaterThan(30)
    step(90)
    expect(plane.p.y).toBe(66)
    expect(plane.v.y).toBe(0)
    input.fly = false
    input.forward = 1
    input.dash = true
    step(116)
    expect(plane.boost).toBe(true)
    expect(plane.p.z).toBeLessThan(48)
    expect(plane.p.y).toBe(flightCeiling)
    input.forward = 0
    input.dash = false
    input.descend = true
    step(285)
    expect(plane.p.y).toBeCloseTo(basinHeight(plane.p.x, plane.p.z, s.radius))
  })

  it('keeps the aircraft clear of turning blades from below and above', () => {
    const { game, plane, input, step } = boarded()
    const tower = game.blocks.find((block) => block.kind === 'turbine')!
    const x = tower.x + Math.sin(turbineAngle) * turbineHubOffset + Math.cos(turbineAngle) * 9
    const z = tower.z + Math.cos(turbineAngle) * turbineHubOffset - Math.sin(turbineAngle) * 9
    plane.p = pt(x, 20, z)
    input.fly = true
    step(120)
    expect(plane.p.y).toBeGreaterThan(22)
    expect(plane.p.y).toBeLessThan(tower.h - 9)
    expect(plane.v.y).toBe(0)
    plane.p = pt(tower.x, flightCeiling, tower.z)
    input.fly = false
    input.descend = true
    step(120)
    expect(plane.p.y).toBeGreaterThan(tower.h + 12)
    expect(plane.v.y).toBe(0)
  })

  it('blocks low flight through the outpost and lets the pilot pass above it', () => {
    const { input, plane, step } = boarded()
    input.right = -1
    input.forward = 0.5
    input.descend = true
    step(57)
    expect(plane.p.x).toBeGreaterThanOrEqual(16.5)
    input.descend = false
    input.fly = true
    input.forward = 0
    input.right = 0
    step(60)
    input.right = -1
    step(36)
    expect(plane.p.x).toBeLessThan(12)
    expect(plane.p.y).toBeGreaterThan(5)
  })

  it('allows ejection without snapping to jetpack height and settles an empty plane', () => {
    const { p, input, plane, step } = boarded()
    input.fly = true
    step(260)
    input.fly = false
    input.take = true
    step()
    expect(p.ride).toBe(-1)
    expect(p.p.y).toBeGreaterThan(flightCeiling - 1)
    step(480)
    expect(p.p.y).toBe(0)
    expect(plane.p.y).toBe(0)
  })
})
