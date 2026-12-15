import { rangerFit } from '../src/rangerFit'
import { describe, expect, it } from 'vitest'
import { Game, add, sub, len, pt, trace } from '../src/game'
import { relays, relayHealth, dropTime } from '../src/shipLayout'
import { missions, rescueId } from '../src/encounters'

function deploy(mission = 0, stage = 0) {
  const game = new Game({
    players: 8,
    mode: 1,
    map: 0,
    level: 1,
    skin: 5,
    name: 'Pip',
    room: '',
    online: false,
    campaign: { mission, stage },
  })
  const s = game.state,
    c = s.campaign!,
    i = game.inputs[0]
  i.first = true
  const frames = (n: number) => {
    for (let f = 0; f < n; f++) game.step(1 / 60)
  }
  return { game, s, c, i, frames }
}
describe('alien campaign', () => {
  it('keeps Dust Run free of invisible arena landmarks', () => {
    const { game, s } = deploy(1)
    expect(s.valley).toBeUndefined()
    expect(game.blocks.some((b) => b.kind === 'bridge')).toBe(true)
    expect(game.blocks.some((b) => b.kind === 'island' || b.kind === 'lab')).toBe(false)
  })
  it('starts in contact, without PvP bots, and gives time to evade the first plasma bolt', () => {
    const { s, c, frames } = deploy()
    expect(s.players.slice(1).every((p) => p.species === 'skitter')).toBe(true)
    frames(72)
    expect(s.players[1].charge).toBeGreaterThan(0)
    expect(c.bolts).toHaveLength(0)
    frames(23)
    expect(c.bolts).toHaveLength(1)
    expect(s.players[0].shield).toBe(90)
    frames(105)
    expect(s.players[0].shield).toBeLessThan(90)
    expect(s.players.slice(1).every((a) => a.sinceHit > 5)).toBe(true)
  })
  it('restores a lost encounter, preserving its checkpoint and replacing every projectile', () => {
    const { s, c, frames, game } = deploy(1, 1)
    const hero = s.players[0]
    for (let n = 0; n < 45 && !c.retries; n++) frames(60)
    expect(c.retries).toBe(1)
    expect(c.stage).toBe(1)
    expect(s.players[0]).not.toBe(hero)
    expect(s.players[0].p).toEqual(missions[1].stages[0].target)
    expect(s.players[0].shield).toBe(90)
    expect(c.bolts).toHaveLength(0)
    expect(s.orbs).toHaveLength(0)
    expect(game.inputs[0].yaw).toBeCloseTo(s.players[0].yaw)
  })
  it('opens the actual ship hatch after combat and advances without waiting on a beacon', () => {
    const { game, s, c, frames, i } = deploy(rescueId)
    s.players[0].p = pt(0, 0, 64)
    const clearance = () => trace(pt(0, 1, 64), pt(0, 0, -1), game.blocks, 8)
    s.time = 0.05
    frames(68)
    expect(clearance()).toBeLessThan(4)
    expect(s.winner).toBe(-1)
    for (const p of s.players.slice(1)) p.dead = 2
    frames(31)
    expect(c.stage).toBe(0)
    frames(18)
    expect(clearance()).toBeGreaterThan(7)
    expect(c.stage).toBe(0)
    i.forward = 1
    frames(45)
    expect(c.stage).toBe(1)
    expect(c.remaining).toBe(4)
    expect(s.players[0].shield).toBe(90)
    expect(s.players[0].p.z).toBeLessThan(60)
  })
  it('puts equipment on the deck below the roof and allows pickup', () => {
    const { s, i, frames } = deploy(rescueId)
    expect(s.pads).toHaveLength(11)
    expect(s.pads.some((p) => p.kind === 'flux')).toBe(true)
    expect(s.pads.some((p) => p.kind === 'bloom')).toBe(true)
    expect(s.pads.every((p) => p.p.y === 0)).toBe(true)
    const hero = s.players[0]
    hero.p = { ...s.pads[0].p }
    i.take = true
    frames(1)
    expect(hero.slots[hero.slot].kind).toBe('shotgun')
  })
  it.each([-1, 1])('can bypass the cryo guard on side %i without a single KO', (side) => {
    const { c, s, frames, i } = deploy(rescueId, 1)
    const hero = s.players[0]
    for (const goal of [
      pt(side * 5.7, 0, 54),
      pt(side * 5.7, 0, 39.5),
      pt(4.7, 0, 35),
      pt(5, 0, 28),
    ]) {
      for (let f = 0; f < 120 && c.stage === 1 && len(sub(goal, hero.p)) > 0.6; f++) {
        i.yaw = Math.atan2(goal.x - hero.p.x, hero.p.z - goal.z)
        i.forward = 1
        frames(1)
      }
    }
    expect(c.stage).toBe(2)
    expect(hero.kos).toBe(0)
    expect(c.retries).toBe(0)
  })
  it('keeps the reactor locked without enemies and restores both locks on retry', () => {
    const { s, c, i, frames } = deploy(rescueId, 2)
    for (const enemy of s.players.slice(1)) enemy.dead = 2
    frames(90)
    expect(c.openTime).toBe(0)
    const hero = s.players[0]
    const direction = sub(relays[1], add(hero.p, pt(0, rangerFit.camera)))
    i.yaw = Math.atan2(direction.x, -direction.z)
    i.pitch = Math.atan2(direction.y, Math.hypot(direction.x, direction.z))
    i.fire = true
    frames(44)
    i.fire = false
    expect(c.relays).toEqual([relayHealth, 0])
    expect(c.openTime).toBe(0)
    hero.dead = 0.2
    frames(20)
    expect(c.retries).toBe(1)
    expect(c.relays).toEqual([relayHealth, relayHealth])
    expect(c.openTime).toBe(0)
  })
  it('uses the same limited jetpack in Hull Breach', () => {
    const { s, i, frames } = deploy(rescueId, 3)
    i.fly = true
    frames(90)
    expect(s.players[0].fuel).toBe(0)
    expect(s.players[0].jet).toBe(false)
    frames(190)
    expect(s.players[0].p.y).toBe(0)
    expect(s.players[0].fuel).toBe(100)
  })
  it('recovers a missed jump on the takeoff deck, retaining the current encounter', () => {
    const { s, c, i, frames } = deploy(rescueId, 3)
    i.forward = 1
    i.yaw = 0
    frames(82)
    i.forward = 0
    frames(30)
    expect(s.players[0].p.y).toBe(0)
    expect(s.players[0].p.z).toBeGreaterThan(-9)
    expect(s.players[0].fuel).toBe(100)
    expect(c.stage).toBe(3)
    expect(c.retries).toBe(0)
  })
  it('lets the player use the security stairs and leave the escort alive', () => {
    const { s, c, i, frames } = deploy(rescueId, 4)
    const hero = s.players[0]
    hero.p = pt(-9.8, 0, -31.06)
    i.yaw = 0
    i.forward = 1
    frames(61)
    expect(hero.p.y).toBeCloseTo(3.6)
    expect(c.openTime).toBe(0)
    s.players.find((p) => p.species === 'titan')!.dead = 2
    frames(50)
    expect(c.remaining).toBeGreaterThan(0)
    expect(c.openTime).toBeGreaterThan(0.72)
  })
  it('requires both a cleared hangar and a rescue before winning', () => {
    const { s, c, frames, i } = deploy(rescueId, 5)
    s.players[0].p = { ...c.target }
    frames(20)
    expect(c.rescued).toBe(0)
    s.players[0].p.z = -65
    for (const p of s.players.slice(1)) p.dead = 2
    expect(c.pending).toBe(3)
    frames(100)
    expect(c.remaining).toBe(3)
    expect(c.rescued).toBe(0)
    frames(Math.ceil(dropTime * 60) - 100)
    expect(c.pending).toBe(0)
    expect(s.players.slice(1).filter((p) => !p.dead)).toHaveLength(3)
    expect(s.players.some((p) => p.species === 'titan' && p.p.y > 0)).toBe(true)
    for (const p of s.players.slice(1)) p.dead = 2
    frames(240)
    expect(s.winner).toBe(-1)
    s.players[0].p = { ...c.target }
    frames(10)
    expect(c.rescued).toBeGreaterThan(0)
    const hero = s.players[0]
    const before = { ...hero.p }
    const ammo = hero.slots[hero.slot].ammo
    i.fire = true
    i.forward = 1
    frames(220)
    expect(hero.p).toEqual(before)
    expect(hero.slots[hero.slot].ammo).toBe(ammo)
    expect(s.winner).toBe(0)
  })
  it.each([true, false])('the Titan pulse can be avoided with the jetpack (flight %s)', (fly) => {
    const { i, s, c, frames } = deploy(2, 2)
    const titan = s.players.find((p) => p.species === 'titan')!
    titan.shield = 0
    for (const p of s.players.slice(1)) if (p !== titan) p.dead = 2
    s.players[0].immune = 0
    frames(76)
    expect(c.pulse?.age).toBeLessThan(0)
    expect(s.players[0].shield).toBe(90)
    i.fly = fly
    frames(73)
    expect(c.pulse?.passed).toBe(true)
    expect(s.players[0].shield).toBe(fly ? 90 : 56)
  })
  it.each([0, 1, 2, rescueId])('can finish mission %i through normal player input', (mission) => {
    const { game, s, c, i } = deploy(mission)
    // Use normal controls, including running past guards and jetting across the breach.
    const ship = mission === rescueId
    const seen = new Set<number>()
    for (let f = 0; f < 60 * 150 && s.winner < 0; f++) {
      const p = s.players[0]
      seen.add(c.stage)
      if (!p.dead && f % 8 === 0) {
        const eye = add(p.p, pt(0, rangerFit.camera))
        const list = s.players
          .slice(1)
          .filter((a) => !a.dead)
          .map((a) => {
            const d = sub(add(a.p, pt(0, a.species === 'titan' ? 2.05 : 1.18)), eye),
              r = len(d)
            const visible = trace(eye, add(pt(), d, 1 / r), game.blocks, r) >= r - 0.05
            return { d, r, visible }
          })
          .sort((a, b) => Number(b.visible) - Number(a.visible) || a.r - b.r)
        const bypass = ship && [1, 2, 3].includes(c.stage)
        let lock: (typeof relays)[number] | undefined
        for (const [index, relay] of relays.entries()) if (c.relays[index]) lock = relay
        const best = lock
            ? { d: sub(lock, eye), r: 0, visible: true }
            : bypass
              ? undefined
              : list[0],
          target =
            best?.d ?? sub(mission === rescueId ? add(c.target, pt(0, 0, -1.7)) : c.target, p.p)
        i.yaw = Math.atan2(target.x, -target.z)
        i.pitch = best ? Math.atan2(target.y, Math.hypot(target.x, target.z)) : -0.06
        i.fire = !!best?.visible
        i.forward = best ? (best.visible && best.r < 17 ? 0 : 1) : len(target) > 1 ? 1 : 0
        i.right = best && best.visible ? 0.54 * Math.cos(f / 45) : 0
        i.fly = !!best && !best.visible && f % 100 < 53
        if (ship && c.stage === 1 && p.p.z > 53) {
          i.yaw = Math.atan2(5.5 - p.p.x, p.p.z - 52.7)
          i.right = 0
        }
        if (ship && c.stage === 2) {
          i.right = 0
          if (!lock && p.p.z > 20) {
            i.yaw = Math.atan2(-6 - p.p.x, p.p.z - 19)
            i.forward = 1
          }
        }
        if (ship && c.stage === 3) i.fly = p.p.z < -6 && p.p.z > -19
        if (p.slots[p.slot].ammo + p.slots[p.slot].reserve === 0) i.swap = true
      }
      game.step(1 / 60)
      game.shots.length = 0
    }
    expect([...seen]).toEqual(missions[mission].stages.map((_, n) => n))
    expect(s.winner).toBe(0)
    expect(c.remaining).toBe(0)
    if (ship) {
      expect(s.players[0].kos).toBeGreaterThanOrEqual(11)
      expect(s.players[0].kos).toBeLessThan(20)
    } else expect(s.players[0].kos).toBe(missions[mission].stages.flatMap((a) => a.enemies).length)
  })
})
