import { atDeadline } from './deadline'
import { arenaDefinition } from '../src/maps/registry'
import { rostersFor } from '../src/matchRules'
import { maps } from '../src/catalog'
import { describe, expect, it } from 'vitest'
import { Game, joinPlayer, pt, len, sub, add } from '../src/game'
import { equip } from '../src/equipment'
import { boarding, crew, hurtVehicle, joinHostVehicle, rides } from '../src/vehicles'

function arena(players = 4, map = 3) {
  const g = new Game({
    players,
    map,
    level: 0,
    mode: arenaDefinition(map).modes[0],
    skin: 0,
    name: 'Pip',
    room: '',
    online: true,
  })
  const s = g.state
  for (const q of s.players) joinPlayer(s, q.id, 0, 'Pilot ' + q.id)
  const [a, b, c] = s.players
  const [driver, gunner] = g.inputs
  const [buggy, manta] = s.vehicles
  const step = (count = 1) => {
    for (let n = 0; n < count; n++) g.step(1 / 60)
  }
  return { g, s, a, b, c, driver, gunner, buggy, manta, step }
}
describe('vehicle seats', () => {
  it('finishes the grenade cooldown while driving and keeps the selected type on exit', () => {
    const { a, buggy, driver, step } = arena()
    a.p = add(buggy.p, pt(-2))
    driver.changeBomb = driver.grenade = true
    step()
    expect(a.throwTime).toBeGreaterThan(0)
    driver.take = true
    step(70)
    expect(a.ride).toBe(0)
    driver.take = true
    step()
    expect(a).toMatchObject({ ride: -1, bomb: 'jelly', throwTime: 0 })
  })

  it('respects foot-only maps and parks both vehicle types near spawn on driving maps', () => {
    for (let map = 0; map < maps.length; map++)
      for (const count of rostersFor(arenaDefinition(map).modes[0])) {
        const { g, s, a } = arena(count, map)
        if (g.layout.features.onFoot) {
          expect(s.vehicles).toHaveLength(0)
          continue
        }
        for (const v of s.vehicles) {
          const r = rides[v.kind].radius
          for (const z of [v.p.z, v.p.z - 2 * Math.cos(v.yaw)]) {
            expect(
              g.blocks.some(
                (b) => Math.abs(v.p.x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r,
              ),
            ).toBe(false)
          }
          expect(s.pads.some((d) => len(sub(d.p, v.p)) < r + 1)).toBe(false)
        }
        expect(s.vehicles.filter((v) => len(sub(v.p, a.p)) < 9).map((v) => v.kind)).toEqual([
          'buggy',
          'skimmer',
        ])
      }
  })
  it('shares one moving chassis while the gunner aims independently, without using carried gear', () => {
    const { g, s, a, b, c, buggy, driver, gunner, step } = arena()
    g.blocks = []
    a.p = add(buggy.p, pt(-2))
    b.p = add(buggy.p, pt(0, 0, 3))
    c.p = add(buggy.p, pt(-2.2))
    driver.take = gunner.take = true
    driver.fire = true
    gunner.yaw = Math.PI / 2
    step()
    expect(crew(s, 0, 'driver')).toBe(a)
    expect(crew(s, 0, 'gunner')).toBe(b)
    expect(boarding(c, s, [])?.seat).toBe('passenger')
    expect(g.shots).toHaveLength(0)
    driver.forward = 1
    g.inputs[c.id].take = true
    gunner.fire = true
    step(30)
    expect(buggy.p.z).toBeLessThan(buggy.home.z - 4)
    expect(b.p.z - a.p.z).toBeCloseTo(1.62)
    expect(g.shots.length).toBeGreaterThan(2)
    expect(g.shots.every((x) => x.id === b.id && x.mount === 'buggy' && x.end.x > x.start.x)).toBe(
      true,
    )
    expect(b.slots[0].ammo).toBe(24)
    expect(a.seat).toBe('driver')
    expect(c.seat).toBe('passenger')
    driver.take = true
    gunner.fire = false
    step()
    expect(a.ride).toBe(-1)
    gunner.swap = true
    step()
    expect(crew(s, 0, 'driver')).toBe(b)
  })
  it('never assigns the same gunner seat twice and releases a disconnected player', () => {
    const { s, a, b, c, buggy, driver, step } = arena()
    a.p = add(buggy.p, pt(0, 0, 2.7))
    driver.take = true
    step()
    joinHostVehicle(s, 1)
    joinHostVehicle(s, 2)
    expect(b.seat).toBe('gunner')
    expect(c.seat).toBe('passenger')
    joinHostVehicle(s, 3)
    expect(s.players[3].ride).toBe(-1)
    b.bot = true
    step()
    expect(crew(s, 0, 'gunner')).toBeUndefined()
    joinHostVehicle(s, 3)
    expect(s.players[3].seat).toBe('gunner')
    expect(c.seat).toBe('passenger')
  })
  it('allows the Manta pilot to strafe and fire, cuts fire while boosting, and cools after overheating', () => {
    const { g, s, a, b, manta, driver, step } = arena()
    g.blocks = []
    a.p = add(manta.p, pt(2))
    driver.take = driver.fire = true
    driver.right = 1
    step(15)
    expect(manta.p.x).toBeGreaterThan(manta.home.x)
    expect(g.shots[0].mount).toBe('skimmer')
    b.p = add(manta.p, pt(2))
    expect(boarding(b, s, [])).toBeUndefined()
    driver.right = 0
    driver.forward = 1
    driver.dash = true
    g.shots.length = 0
    step(30)
    expect(manta.boost).toBe(true)
    expect(g.shots).toHaveLength(0)
    driver.dash = false
    driver.forward = 0
    for (let n = 0; n < 240 && !manta.locked; n++) step()
    expect(manta.locked).toBe(true)
    driver.fire = false
    step(131)
    expect(manta.locked).toBe(false)
  })
  it('stops at cover, ejects all three riders on destruction and respawns at home', () => {
    const { g, s, a, b, buggy, driver, step } = arena()
    a.p = add(buggy.p, pt(0, 0, 2.7))
    g.blocks = [{ x: 0, z: 22, w: 20, h: 6, d: 2 }]
    driver.take = true
    driver.forward = 1
    step()
    joinHostVehicle(s, 1)
    joinHostVehicle(s, 2)
    step(100)
    expect(buggy.p.z).toBeGreaterThanOrEqual(25)
    expect(buggy.p.z).toBeLessThan(25.5)
    hurtVehicle(s, g.blocks, buggy, 500)
    expect([a.ride, b.ride, s.players[2].ride]).toEqual([-1, -1, -1])
    expect(buggy.wait).toBeGreaterThan(0)
    driver.forward = 0
    expect(atDeadline(10, step, () => buggy.hull > 0)).toEqual([false, true, true])
    expect(buggy.p).toEqual(buggy.home)
    expect(buggy.hull).toBe(rides.buggy.hull)
  })
})
describe('Riptide handling', () => {
  function drive() {
    const match = arena()
    const { g, a, buggy } = match
    g.blocks = []
    a.ride = 0
    buggy.p = pt()
    return match
  }
  it('allows free look while stopped, then arcs toward the camera without strafing', () => {
    const { driver, buggy, step } = drive()
    driver.yaw = Math.PI / 2
    driver.right = 1
    step(40)
    expect(buggy.p).toEqual(pt())
    expect(buggy.yaw).toBe(0)
    driver.right = 0
    driver.forward = 1
    step(18)
    expect(buggy.yaw).toBeGreaterThan(0.35)
    expect(buggy.yaw).toBeLessThan(1.3)
    expect(buggy.p.z).toBeLessThan(-1)
    step(55)
    expect(buggy.yaw).toBeCloseTo(Math.PI / 2, 1)
    expect(buggy.p.x).toBeGreaterThan(8)
  })
  it('coasts, brakes to a stop and then backs up at reduced speed', () => {
    const { driver, buggy, step } = drive()
    driver.forward = 1
    step(36)
    const speed = -buggy.v.z
    driver.forward = 0
    step(15)
    expect(-buggy.v.z).toBeGreaterThan(speed / 2)
    expect(-buggy.v.z).toBeLessThan(speed)
    driver.forward = -1
    step(2)
    expect(buggy.braking).toBe(true)
    expect(buggy.v.z).toBeLessThan(0)
    step(40)
    expect(buggy.v.z).toBeGreaterThan(0)
    expect(buggy.v.z).toBeLessThan(speed)
  })
  it('swings the rear out with Space, suppresses boost and recovers grip on release', () => {
    const turn = (brake: boolean) => {
      const { driver, buggy, step } = drive()
      driver.forward = 1
      step(35)
      driver.yaw = Math.PI / 2
      driver.fly = driver.dash = brake
      step(20)
      const slip = () => Math.abs(buggy.v.x * Math.cos(buggy.yaw) + buggy.v.z * Math.sin(buggy.yaw))
      return { driver, buggy, step, slip }
    }
    const normal = turn(false),
      slide = turn(true)
    expect(slide.buggy.yaw).toBeGreaterThan(normal.buggy.yaw)
    expect(slide.slip()).toBeGreaterThan(normal.slip() * 1.5)
    expect(slide.buggy.boost).toBe(false)
    slide.driver.fly = false
    slide.step(55)
    expect(slide.buggy.boost).toBe(true)
    expect(slide.slip()).toBeLessThan(1)
  })
  it('seats three distinct riders, blocks a fourth and transfers control after an exit', () => {
    const { s, g, a, b, c, buggy, driver, gunner, step } = drive()
    for (const p of s.players.slice(1)) {
      p.p = pt(-2, 0, 1)
      g.inputs[p.id].take = true
    }
    step()
    expect([a.seat, b.seat, c.seat]).toEqual(['driver', 'gunner', 'passenger'])
    expect(s.players[3].ride).toBe(-1)
    const passenger = g.inputs[c.id]
    passenger.forward = passenger.right = 1
    passenger.yaw = 2
    passenger.fire = passenger.dash = passenger.swap = true
    driver.swap = gunner.swap = true
    step(25)
    expect(buggy.p).toEqual(pt())
    expect(g.shots).toHaveLength(0)
    expect(c.p.x - a.p.x).toBeCloseTo(0.88)
    expect(c.yaw).toBe(2)
    expect(c.seat).toBe('passenger')
    driver.take = true
    step()
    passenger.swap = true
    step(20)
    expect(crew(s, 0, 'driver')).toBe(c)
    expect(crew(s, 0, 'gunner')).toBe(b)
    expect(len(buggy.v)).toBeGreaterThan(1)
  })
})

describe('Firefly', () => {
  it('takes the launcher from a pad, then flies to a target, with delayed splash and KO credit', () => {
    const { g, a, b, c, driver, s, step } = arena()
    g.blocks = []
    a.p = { ...s.pads.find((d) => d.kind === 'rocket')!.p }
    driver.take = true
    driver.first = true
    driver.pitch = 0
    step(25)
    expect(a.slots[0].kind).toBe('rocket')
    b.immune = c.immune = 0
    b.p = add(a.p, pt(0, 0, -12))
    c.p = add(b.p, pt(4))
    driver.fire = true
    step()
    driver.fire = false
    expect(s.orbs[0].kind).toBe('rocket')
    expect(a.slots[0].ammo).toBe(1)
    expect(b.shield).toBe(90)
    step(25)
    expect(s.orbs).toHaveLength(0)
    expect(a.kos).toBe(1)
    expect(c.shield).toBeLessThan(90)
    expect(g.shots.some((s) => s.ko && s.chain === 1)).toBe(true)
  })
  it('detonates on cover and protects the far side', () => {
    const { g, a, b, s, step } = arena()
    g.blocks = [{ x: 0, z: 5, h: 5, w: 8, d: 0.24 }]
    a.p = pt(0, 0, 15)
    a.first = true
    a.yaw = a.pitch = 0
    a.slots[0] = equip('rocket')
    b.immune = 0
    b.p = pt(0, 0, 3)
    g.fire(a)
    step(23)
    expect(s.orbs).toHaveLength(0)
    expect(b.shield).toBe(90)
    expect(g.shots.some((x) => x.kind === 'pop' && x.start.z > 5)).toBe(true)
  })
  it('damages a parked vehicle on impact', () => {
    const { g, a, manta, step } = arena()
    g.blocks = []
    a.p = add(manta.p, pt(0, 0, -11))
    a.first = true
    a.pitch = 0
    a.yaw = Math.PI
    a.slots[0] = equip('rocket')
    g.fire(a)
    step(24)
    expect(manta.hull).toBe(0)
    expect(manta.wait).toBeGreaterThan(0)
  })
})

it('credits a turret KO to the gunner while the driver is in the line of sight', () => {
  const { g, s, a, b, c, buggy, driver, gunner, step } = arena()
  g.blocks = []
  a.p = add(buggy.p, pt(-2))
  driver.take = true
  step()
  joinHostVehicle(s, b.id)
  c.immune = 0
  c.p = add(b.p, pt(0, -b.p.y, -16))
  gunner.pitch = Math.atan2(1.18 - 3.5, 16)
  gunner.fire = true
  step(58)
  expect([c.shield, c.life]).toEqual([0, 60])
  step(24)
  expect(b.kos).toBe(1)
  expect(c.dead).toBeGreaterThan(0)
  expect(a.shield).toBe(90)
  expect(a.kos).toBe(0)
})

it('restores driver control on the tick a Flux disable expires', () => {
  const { a, buggy, driver, step } = arena()
  a.p = add(buggy.p, pt(-2))
  driver.take = true
  step()
  expect(a.ride).toBe(0)
  buggy.disabled = 1.8
  driver.forward = 1
  const start = buggy.p.z
  expect(atDeadline(1.8, step, () => buggy.p.z < start)).toEqual([false, true, true])
})
