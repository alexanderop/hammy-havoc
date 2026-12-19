import { atDeadline } from './deadline'
import { describe, it, expect } from 'vitest'
import { Game, pt, joinPlayer } from '../src/game'
import { leg, rail, bloomworks } from '../src/maps/bloomworks/definition'
import { arenaSlot } from '../src/maps/registry'
import { escortMode } from '../src/matchRules'
import {
  winningMargin,
  spawnEscort,
  equipClass,
  overtimeGrace,
  cooldowns,
  roles,
  ultimateDuration,
} from '../src/escort'
import { cartMarker, cartSignal, cartStatus } from '../src/escortDisplay'
import { won } from '../src/flags'
import { parseRoomMessage, welcomeFrame, updateFrame } from '../src/roomProtocol'

function match(bots = false) {
  const game = new Game({
    mode: escortMode,
    map: arenaSlot(bloomworks.id)!,
    level: 1,
    players: 8,
    name: 'Bean',
    skin: 0,
    room: 'BLOOM',
    online: true,
  })
  const s = game.state,
    e = s.escort!
  e.setup = 0
  for (const p of s.players) p.bot = bots
  const step = (frames = 1) => {
    for (let n = 0; n < frames; n++) game.step(1 / 60)
  }
  return { game, s, e, step, red: s.players[0], blue: s.players[1], ally: s.players[2] }
}

describe('Operation Sunseed', () => {
  it('distinguishes joining, pushing and contesting on both teams', () => {
    const { e, red, blue, ally, step } = match()
    const idle = cartSignal(e)
    expect(cartMarker(e, red)).toBe('Escort')
    red.p = rail(0)
    step()
    expect(cartStatus(e, red)).toBe('Pushing ×1')
    expect(cartMarker(e, red)).toBe('')
    expect(cartMarker(e, ally)).toBe('Join push')
    expect(cartMarker(e, blue)).toBe('Intercept')
    const moving = cartSignal(e)
    blue.p = pt(2, 0, 60)
    step()
    expect(cartStatus(e, red)).toBe('Contesting')
    expect(cartStatus(e, blue)).toBe('Contesting')
    expect(cartMarker(e, ally)).toBe('Contested')
    expect(new Set([idle, moving, cartSignal(e)]).size).toBe(3)
  })
  it('keeps the marker visible for airborne pilots and warns when overtime is draining', () => {
    const { e, red, blue } = match()
    red.p = pt(0, 4, 60)
    blue.p = rail(0)
    expect(cartStatus(e, blue)).toBe('Holding')
    expect(cartMarker(e, red)).toBe('Escort')
    e.grace = 1
    expect(cartMarker(e, red)).toBe('Overtime')
    e.delivered = true
    expect(cartStatus(e, red)).toBe('Delivered')
  })
  it.each([40, 0, -40])(
    'reaches the bridge at z=%i from both launch pads with or without forward input',
    (z) => {
      for (const sign of [-1, 1])
        for (const forward of [0, 1]) {
          const { red, game, step } = match()
          red.p = pt(z === 0 ? -10 : 10, 0, z + sign * 14)
          game.inputs[0].forward = sign
          for (let n = 0; n < 40 && !red.warp; n++) step()
          expect(red.v.y).toBeGreaterThan(0)
          game.inputs[0].forward = sign * forward
          for (let n = 0; n < 150 && red.v.y; n++) step()
          expect(red.p.y).toBeCloseTo(5.4)
          expect(red.fuel).toBe(100)
        }
    },
  )

  it('has a navigable rail, checkpoints and safe team starts in both directions', () => {
    const { game, s, e } = match()
    for (let d = 0; d <= leg * 3; d += 0.5) {
      const at = rail(d)
      expect(
        game.blocks.some(
          (b) =>
            !b.bottom &&
            Math.abs(at.x - b.x) < b.w / 2 + 1.6 &&
            Math.abs(at.z - b.z) < b.d / 2 + 1.6,
        ),
      ).toBe(false)
    }
    for (const stage of [0, 1, 2])
      for (const attack of [0, 1])
        for (const distance of [stage * leg, stage * leg + 33]) {
          for (const p of s.players) {
            spawnEscort(p, { ...e, stage, attack, distance }, 'Damage')
            expect(
              game.blocks.some(
                (b) =>
                  !b.bottom &&
                  Math.abs(p.p.x - b.x) < b.w / 2 + 0.52 &&
                  Math.abs(p.p.z - b.z) < b.d / 2 + 0.52,
              ),
            ).toBe(false)
          }
        }
  })
  it('reports the decisive margin even when both distances round to the same tenth', () => {
    const { e } = match()
    Object.assign(e, { first: 44.78, best: 44.82 })
    expect(winningMargin(e)).toBe('4 cm')
    e.best = 44.782
    expect(winningMargin(e)).toBe('less than 1 cm')
  })
  it('scales speed to three, contests with one defender and locks a checkpoint against rollback', () => {
    const { s, e, step, red, blue, ally } = match()
    red.p = rail(0)
    step()
    const solo = e.distance
    ally.p = pt(2, 0, 60)
    s.players[4].p = pt(-2, 0, 60)
    step()
    const trio = e.distance - solo
    expect(trio).toBeGreaterThan(solo)
    s.players[6].p = pt(0, 0, 58)
    const before = e.distance
    step()
    expect(e.distance - before).toBeCloseTo(trio)
    blue.p = pt(1, 0, 58)
    step(30)
    expect(e.contested).toBe(true)
    expect(e.distance).toBeCloseTo(before + trio)
    red.p = rail(leg)
    e.distance = leg - 0.01
    step(50)
    expect(e.stage).toBe(1)
    expect(s.time).toBeGreaterThan(238)
    const best = e.best
    red.p = pt(0, 0, 70)
    step(600)
    expect(e.distance).toBe(leg)
    expect(e.best).toBe(best)
  })
  it('holds overtime on contest, adds time on capture, swaps sides after losing contact and preserves team scores', () => {
    const { s, e, step, red, blue } = match()
    e.distance = e.best = leg - 0.01
    red.p = rail(e.distance)
    blue.p = pt(2, 0, 20)
    s.time = 0.001
    step(80)
    expect(e.grace).toBe(overtimeGrace)
    blue.p = pt(0, 0, -8)
    step()
    expect(s.time).toBe(60)
    expect(e.grace).toBe(0)
    expect(e.overtime).toBe(0)
    s.time = 0
    step()
    red.p = pt(0, 0, 50)
    step(190)
    expect(s.escort).toMatchObject({ attack: 1, first: e.best, distance: 0 })
    expect(s.players[1].p.z).toBe(70)
    expect(s.players[0].score).toBeGreaterThan(0)
    expect(s.time).toBe(180)
    s.escort!.setup = 0
    s.escort!.distance = e.best
    blue.p = rail(e.best)
    step()
    expect(s.winner).toBe(1)
    expect(won(s, 3)).toBe(true)
    expect(won(s, 2)).toBe(false)
  })
  it.each([
    [100, 99, 1],
    [99, 100, 0],
    [100, 100, -2],
  ])('compares deliveries at %ss and %ss', (a, b, winner) => {
    const { s, e, step, red, blue } = match()
    e.elapsed = a
    e.stage = 2
    e.distance = leg * 3 - 0.01
    red.p = rail(e.distance)
    step(150)
    expect(s.escort?.attack).toBe(1)
    Object.assign(s.escort!, { stage: 2, setup: 0, elapsed: b, distance: leg * 3 - 0.01 })
    blue.p = rail(leg * 3)
    step(150)
    expect(s.winner).toBe(winner)
  })
  it('protects teammates behind a draining barrier, leaving the rear open, and limits role changes to spawn', () => {
    const { s, game, red, blue, ally, step } = match()
    const controls = game.inputs[0]
    controls.tank = true
    step()
    expect(red.shield).toBe(190)
    controls.ability = true
    step()
    controls.support = true
    step()
    expect(red.kit).toMatchObject({ role: 'Tank', active: true })
    ally.p = pt(red.p.x, 0, red.p.z + 2)
    const hit = (z: number) =>
      game.combat.damage(blue, ally, 40, {
        id: 1,
        kind: 'pulse',
        hit: -1,
        start: pt(red.p.x, 2, z),
        end: ally.p,
        ko: false,
      })
    hit(50)
    expect(ally.shield).toBe(190)
    expect(red.kit!.energy).toBeLessThan(93)
    hit(75)
    expect(ally.shield).toBe(150)
    red.dead = 0.15
    controls.support = true
    step(11)
    expect(s.players[0].kit?.role).toBe('Support')
    expect(red.shield).toBe(65)
  })
  it('heals allies once per tick, never opponents, and switches to a movement boost', () => {
    const { game, red, blue, ally, step, s } = match()
    equipClass(red, 'Support')
    equipClass(s.players[4], 'Support')
    blue.p = pt(0, 0, 68)
    blue.life = ally.life = 30
    blue.sinceHit = ally.sinceHit = 0
    step(30)
    expect(blue.life).toBe(30)
    expect(ally.life).toBeCloseTo(38)
    game.inputs[0].ability = true
    game.inputs[4].ability = true
    step()
    expect(ally.kit).toMatchObject({ boost: true, healing: false })
    expect(blue.kit?.boost).toBe(false)
  })
  it('gives both sides a chance to contest but drains faster in prolonged overtime', () => {
    const { s, red, blue, step, e } = match()
    red.p = pt(3, 0, 60)
    blue.p = pt(-3, 0, 60)
    s.time = 0
    step(60 * 35)
    expect(e.grace).toBe(overtimeGrace)
    red.p = pt(3, 0, 70)
    step(60)
    expect(s.escort?.attack).toBe(1)
    expect(s.escort?.overtime).toBe(0)
  })
  it('lets a pilot use the moving capsule as cover until it rolls away', () => {
    const { game, s, red, blue, e } = match()
    for (const p of s.players) p.immune = 0
    red.p = pt(0, 0, 65)
    red.first = true
    red.pitch = 0
    blue.p = pt(0, 0, 55)
    game.fire(red)
    expect(game.shots.at(-1)!.end.z).toBeGreaterThan(60)
    expect(game.shots.at(-1)!.hit).toBe(-1)
    e.distance = 15
    game.fire(red)
    expect(game.shots.at(-1)!.hit).toBe(blue.id)
  })
  it('lets a Tank sweep a group in front and send them out of the ring without launching allies', () => {
    const { game, s, red, blue, ally, step, e } = match()
    for (const p of s.players) equipClass(p, 'Damage')
    equipClass(red, 'Tank')
    red.p = pt(3, 0, 60)
    const second = s.players[3],
      behind = s.players[5]
    blue.p = pt(2, 0, 57)
    second.p = pt(4, 0, 57)
    behind.p = pt(3, 0, 63)
    ally.p = pt(-3, 0, 60)
    for (const p of s.players) p.immune = 0
    const initial = blue.shield
    game.inputs[0].fire = true
    step(16)
    expect(blue.shield).toBe(initial - 64)
    expect(second.shield).toBe(initial - 64)
    expect(behind.shield).toBe(initial)
    expect(e.contested).toBe(true)
    game.inputs[0].dash = true
    step(20)
    expect(ally.p).toEqual(pt(-3, 0, 60))
    expect(e.contested).toBe(false)
    expect(red.kit!.cooldown).toBeGreaterThan(6)
    expect(red.kit!.charge).toBeGreaterThan(10)
    expect(red.p.z).toBe(60)
  })
  it('amplifies the chosen aura, heals along the crosshair and earns charge for restoring allies', () => {
    const { red, ally, game, step } = match()
    equipClass(red, 'Support')
    red.p = pt(4, 0, 60)
    ally.p = pt(4, 0, 54)
    ally.shield = 10
    ally.immune = ally.sinceHit = 0
    Object.assign(game.inputs[0], { first: true, fire: true, dash: true, pitch: -0.1 })
    step()
    expect(ally.shield).toBeCloseTo(17.6)
    expect(ally.kit?.amplified).toBe(true)
    expect(red.kit!.charge).toBeGreaterThan(1)
    expect(game.shots[0].mend).toBe(7)
    game.inputs[0].fire = false
    step(190)
    expect(ally.kit!.amplified).toBe(false)
    expect(red.kit!.cooldown).toBeGreaterThan(6)
    red.kit!.charge = 100
    game.inputs[0].ultimate = true
    step()
    expect(ally.kit).toMatchObject({ boost: true, healing: true, amplified: true })
    expect(red.kit!.charge).toBe(0)
    step(361)
    expect(ally.kit!.boost).toBe(false)
  })
  it('blocks shockwaves and auras through solid scenery', () => {
    const { red, blue, ally, game, step } = match()
    equipClass(red, 'Tank')
    equipClass(ally, 'Support')
    red.p = pt(2.6, 0, 40)
    blue.p = pt(7.1, 0, 40)
    ally.p = pt(7.1, 0, 42)
    blue.immune = 0
    game.inputs[0].dash = true
    step()
    expect(red.kit!.healing).toBe(false)
    expect(blue.v.y).toBe(0)
  })
  it('keeps the normal jump and reserves the directional dash for Damage', () => {
    const { red, game, step } = match()
    step()
    Object.assign(game.inputs[0], { jump: true, fly: true, dash: true, grenade: true })
    step()
    expect(red.v.y).toBeGreaterThan(0)
    expect(red.dash).toBeGreaterThan(2)
    expect(game.state.orbs).toHaveLength(0)
    step(100)
    expect(red.jet).toBe(false)
    expect(red.p.y).toBe(0)
  })
  it('requires full charge and applies the correct ultimate to each kit', () => {
    const { red, ally, game, step } = match()
    equipClass(ally, 'Tank')
    red.slots[0].ammo = 1
    game.inputs[0].ultimate = true
    step()
    expect(red.kit!.ultimate).toBe(0)
    red.kit!.charge = ally.kit!.charge = 100
    game.inputs[0].ultimate = game.inputs[2].ultimate = true
    game.inputs[0].fire = game.inputs[2].fire = true
    step()
    expect(red.slots[0].ammo).toBe(23)
    expect(red.cool).toBeLessThan(0.1)
    expect(ally.kit).toMatchObject({ active: true, energy: 100, charge: 0 })
    expect(ally.nova).toBeDefined()
    step(370)
    expect(ally.kit!.energy).toBeLessThan(100)
    expect(red.kit!.ultimate).toBe(0)
  })
  it('regroups nearby knockouts and preserves earned charge unless changing class', () => {
    const { red, blue, ally, game, step } = match()
    const out = (q: typeof red) =>
      game.combat.damage(blue, q, 500, {
        id: blue.id,
        kind: 'pulse',
        hit: -1,
        start: blue.p,
        end: q.p,
        ko: false,
      })
    red.kit!.charge = ally.kit!.charge = 80
    out(red)
    expect(red.dead).toBe(5)
    step(90)
    out(ally)
    expect(red.dead).toBe(ally.dead)
    game.inputs[2].support = true
    step(212)
    expect(red.dead).toBe(0)
    expect(ally.dead).toBe(0)
    expect(red.kit!.charge).toBeCloseTo(80, 0)
    expect(ally.kit!.charge).toBeCloseTo(25, 0)
    expect(ally.kit!.role).toBe('Support')
  })
  it('repairs attackers after a clean push and ends a chase as soon as the record expires', () => {
    const { red, blue, step, e, s } = match()
    red.p = rail(0)
    for (const p of s.players) equipClass(p, 'Damage')
    red.sinceHit = 1.1
    red.life = 20
    step(30)
    expect(red.life).toBeCloseTo(24)
    blue.p = pt(2, 0, 60)
    step(30)
    expect(red.life).toBeCloseTo(24)
    Object.assign(e, { attack: 1, first: 144, firstTime: 1.5 })
    step(30)
    expect(s.winner).toBe(0)
  })
  it('restores a late join in the current district and rejects incompatible updates', () => {
    const { game, s, e } = match()
    Object.assign(e, { attack: 1, distance: 105, best: 105, stage: 2 })
    joinPlayer(s, 1, 0, 'Late')
    expect(s.players[1].p.z).toBe(-10)
    const frame = parseRoomMessage(welcomeFrame(game, 1))
    if (!frame || !('layout' in frame)) throw new Error('Missing welcome')
    expect(frame.state.escort).toEqual(e)
    expect(
      parseRoomMessage(updateFrame(s, []).replace('"Damage"', '"Other"'), frame),
    ).toBeUndefined()
    delete s.escort
    expect(parseRoomMessage(updateFrame(s, []), frame)).toBeUndefined()
  })
  it('plays both sides with autonomous bots and ends with a valid team result', () => {
    const { s, step } = match(true)
    for (let i = 0; i < 850 && s.winner === -1; i++) step(60)
    expect(s.escort!.attack).toBe(1)
    expect(s.escort!.first).toBeGreaterThan(0)
    expect(s.escort!.best).toBeGreaterThan(0)
    expect([-2, 0, 1]).toContain(s.winner)
  }, 20_000)
})

describe('Escort deadlines', () => {
  it.each([12, 10])('ends the %i second setup before the round clock starts', (seconds) => {
    const { e, s, step } = match()
    e.setup = seconds
    const start = s.time
    expect(atDeadline(seconds, step, () => [!!e.setup, s.time === start])).toEqual([
      [true, true],
      [false, true],
      [false, false],
    ])
  })

  it.each(['Tank', 'Support'] as const)('recharges the %s special', (role) => {
    const { game, red, step } = match()
    equipClass(red, role)
    game.inputs[0].dash = true
    step()
    game.inputs[0].dash = false
    expect(atDeadline(cooldowns[role], step, () => !!red.kit?.cooldown)).toEqual([
      true,
      false,
      false,
    ])
  })

  it.each(roles)('ends the %s ultimate', (role) => {
    const { game, red, step } = match()
    equipClass(red, role)
    red.kit!.charge = 100
    game.inputs[0].ultimate = true
    step()
    expect(atDeadline(ultimateDuration, step, () => !!red.kit?.ultimate)).toEqual([
      true,
      false,
      false,
    ])
  })

  it('switches sides when the initial overtime grace expires', () => {
    const { e, s, step } = match()
    s.time = 0
    e.grace = overtimeGrace
    expect(atDeadline(overtimeGrace, step, () => s.escort?.attack)).toEqual([0, 1, 1])
  })
})
