import { describe, expect, it } from 'vitest'
import { pairPad, sightTarget } from '../src/combat'
import { canPair, dualDelay, equip, gear, weapons, type Weapon } from '../src/equipment'
import { add, Game, handCell, joinPlayer, pt } from '../src/game'

function duel(main: Weapon = 'pulse', other: Weapon = 'pistol') {
  const game = new Game({
    players: 2,
    map: 0,
    level: 1,
    mode: 0,
    skin: 0,
    name: 'Pip',
    room: '',
    online: false,
  })
  game.blocks = []
  game.state.pads = []
  joinPlayer(game.state, 1, 0, 'Mochi')
  const [pilot, target] = game.state.players
  pilot.immune = target.immune = 0
  pilot.p = pt()
  target.p = pt(0, 0, -10)
  pilot.slots = [equip(main), equip(other)]
  const input = game.inputs[0]
  input.first = true
  input.pitch = 0
  function step(frames = 1) {
    for (let frame = 0; frame < frames; frame++) game.step(1 / 60)
  }
  function toggle() {
    input.dual = true
    step()
  }
  return { game, pilot, target, input, step, toggle }
}

describe('pair selection', () => {
  it('allows all compact pairs including duplicates', () => {
    const compact = new Set(['pulse', 'pistol', 'flux', 'aurora', 'bloom'])
    for (const a of weapons)
      for (const b of weapons) expect(canPair(a, b)).toBe(compact.has(a) && compact.has(b))
  })

  it('toggles the starting pair without replacing either slot and suppresses zoom', () => {
    const { pilot, input, toggle, step } = duel()
    input.zoom = true
    step()
    expect(pilot.zoom).toBe(true)
    toggle()
    expect(pilot.dual).toBe(true)
    expect(pilot.zoom).toBe(false)
    expect(input.dual).toBe(false)
    step()
    expect(pilot.dual).toBe(true)
    toggle()
    expect(pilot.dual).toBe(false)
    expect(pilot.zoom).toBe(true)
    expect(pilot.slots).toEqual([equip('pulse'), equip('pistol')])
  })

  it.each(['pulse', 'pistol', 'bloom', 'flux', 'aurora'] as const)(
    'claims one matching %s pad for the other slot only',
    (kind) => {
      const { game, pilot, input, toggle, step } = duel('sword', kind)
      pilot.slot = 1
      pilot.slots[1].ammo = 1
      const pad = { kind, p: pt(), wait: 0 }
      game.state.pads = [pad]
      expect(pairPad(pilot, game.state.pads)).toBe(pad)
      toggle()
      expect(pilot.dual).toBe(true)
      expect(pilot.slot).toBe(1)
      expect(pilot.slots[1].ammo).toBe(1)
      expect(pilot.slots[0]).toEqual(equip(kind))
      expect(pad.wait).toBe(16)
      expect(pairPad(pilot, game.state.pads)).toBeUndefined()
      input.fireTap = input.altTap = true
      step(2)
      expect(pilot.reload).toBeGreaterThan(0)
      expect(pilot.offhand.reload).toBe(0)
      expect(pilot.slots[0].ammo).toBe(gear[kind].size - 1)
      step(100)
      expect(pilot.slots[1].ammo).toBe(gear[kind].size)
      expect(pilot.slots[1].reserve).toBe(gear[kind].reserve - gear[kind].size)
      expect(pilot.slots[0].reserve).toBe(gear[kind].reserve)
    },
  )

  it.each(['sniper', 'sword', 'shotgun'] as const)(
    'leaves incompatible %s pads untouched on X',
    (kind) => {
      const { game, pilot, toggle } = duel(kind, 'rocket')
      const pad = { kind, p: pt(), wait: 0 }
      game.state.pads = [pad]
      expect(pairPad(pilot, game.state.pads)).toBeUndefined()
      toggle()
      expect(pilot.dual).toBe(false)
      expect(pad.wait).toBe(0)
      expect(pilot.slots[1].kind).toBe('rocket')
    },
  )

  it('keeps E as a normal pickup, stowing only for an incompatible replacement', () => {
    const { game, pilot, toggle, input, step } = duel()
    toggle()
    game.state.pads = [{ kind: 'bloom', p: pt(), wait: 0 }]
    input.take = true
    step(20)
    expect(pilot.dual).toBe(true)
    expect(pilot.slots[0].kind).toBe('bloom')
    game.state.pads = [{ kind: 'sniper', p: pt(), wait: 0 }]
    input.take = true
    step()
    expect(pilot.dual).toBe(false)
    expect(pilot.slots.map((s) => s.kind)).toEqual(['sniper', 'pistol'])
  })
})

describe('two independent triggers', () => {
  it('combines twin Starbloom shards into one detonation and one score', () => {
    const { game, pilot, target, input, toggle, step } = duel('bloom', 'bloom')
    toggle()
    input.fire = input.altFire = true
    step(25)
    input.fire = input.altFire = false
    step(32)
    expect(pilot.slots.map((s) => s.ammo)).toEqual([17, 17])
    expect(target.dead).toBeGreaterThan(0)
    expect(pilot.kos).toBe(1)
    expect(game.shots.filter((shot) => shot.ko)).toHaveLength(1)
    expect(game.shots.filter((shot) => shot.crystals === 8)).toHaveLength(1)
    expect(game.state.orbs).toHaveLength(0)
  })

  it('fires from opposite sides on one tick with separate recovery and Pip taps', () => {
    const { game, pilot, input, toggle, step } = duel()
    toggle()
    input.fire = input.altFire = true
    step()
    expect(game.shots.map((s) => s.kind)).toEqual(['pulse', 'pistol'])
    expect(game.shots[0].start.x).toBeGreaterThan(0)
    expect(game.shots[1].start.x).toBeLessThan(0)
    expect(game.shots[1].offhand).toBe(true)
    expect(pilot.cool).toBeCloseTo(gear.pulse.delay * dualDelay)
    expect(pilot.offhand.cool).toBeCloseTo(gear.pistol.delay * dualDelay)
    step(30)
    expect(pilot.slots.map((s) => s.ammo)).toEqual([21, 9])
    input.altTap = true
    step()
    expect(pilot.slots[1].ammo).toBe(8)
    expect(input.altTap).toBe(false)
  })

  it('cannot reset the left cooldown by toggling or swapping it to the right', () => {
    const { game, pilot, input, toggle, step } = duel()
    toggle()
    input.altTap = true
    step()
    toggle()
    input.altTap = true
    toggle()
    expect(pilot.offhand.cool).toBeGreaterThan(0)
    input.swap = true
    step()
    expect(pilot.dual).toBe(false)
    expect(pilot.slot).toBe(1)
    step(15)
    input.fireTap = true
    step()
    expect(game.shots).toHaveLength(1)
    step(8)
    input.fireTap = true
    step()
    expect(game.shots).toHaveLength(2)
  })

  it('reloads both hands on R and lets the faster one resume alone', () => {
    const { pilot, input, toggle, step } = duel('aurora', 'pulse')
    toggle()
    pilot.slots[0].ammo = 32
    pilot.slots[1].ammo = 7
    input.reload = true
    step()
    expect(pilot.reload).toBe(gear.aurora.reload)
    expect(pilot.offhand.reload).toBe(gear.pulse.reload)
    step(77)
    input.fire = input.altFire = true
    step()
    expect(pilot.slots[0].ammo).toBe(32)
    expect(pilot.slots[1]).toEqual({ kind: 'pulse', ammo: 23, reserve: 79 })
    input.fire = input.altFire = false
    step(15)
    expect(pilot.slots[0]).toEqual({ kind: 'aurora', ammo: 40, reserve: 72 })
  })

  it('continues right-hand fire through an empty left slot and cancels a stowed reload', () => {
    const { pilot, input, toggle, step } = duel()
    toggle()
    pilot.slots[1].ammo = 0
    input.fire = true
    step(14)
    expect(pilot.slots[0].ammo).toBe(22)
    expect(pilot.offhand.reload).toBeGreaterThan(0)
    input.fire = false
    toggle()
    step(90)
    expect(pilot.offhand.reload).toBe(0)
    expect(pilot.slots[1]).toEqual({ kind: 'pistol', ammo: 0, reserve: 50 })
  })

  it('charges Flux on the left during right-hand automatic fire, then vents independently', () => {
    const { game, pilot, input, toggle, step, target } = duel('pulse', 'flux')
    toggle()
    input.fire = input.altFire = true
    step(51)
    expect(pilot.flux.charge).toBe(1)
    expect(pilot.slots[0].ammo).toBeLessThan(24)
    input.altFire = false
    step()
    expect(game.state.orbs[0]).toMatchObject({
      kind: 'flux',
      offhand: true,
      charged: true,
      seek: target.id,
    })
    expect(pilot.slots[1].ammo).toBe(16)
    const previous = pilot.slots[0].ammo
    step(30)
    expect(game.shots.some((s) => s.extra && s.offhand && s.charged && s.hit === target.id)).toBe(
      true,
    )
    expect(pilot.flux.vent).toBeGreaterThan(0)
    expect(pilot.slots[0].ammo).toBeLessThan(previous)
  })

  it('winds up Aurora on the left without delaying or heating the primary', () => {
    const { pilot, input, toggle, step } = duel('pistol', 'aurora')
    toggle()
    input.altFire = true
    step(61)
    expect(pilot.aurora.charge).toBe(1)
    expect(pilot.aurora.heat).toBeGreaterThan(0)
    expect(pilot.cool).toBe(0)
    expect(pilot.offhand.cool).toBeGreaterThan(0)
    input.fireTap = true
    step()
    expect(pilot.slots[0].ammo).toBe(9)
  })

  it('uses the left tracking range and retains attribution after stowing', () => {
    const { game, pilot, target, input, toggle, step } = duel('pulse', 'bloom')
    target.p.z = -29
    toggle()
    expect(sightTarget(pilot, game.state.players, [])).toBe(1)
    expect(sightTarget(pilot, game.state.players, [], undefined, true)).toBeUndefined()
    target.p.z = -12
    input.altTap = true
    step()
    expect(game.state.orbs[0]).toMatchObject({ kind: 'bloom', offhand: true, seek: 1 })
    toggle()
    step(30)
    expect(game.shots.at(-1)).toMatchObject({ kind: 'bloom', offhand: true, extra: true, hit: 1 })
  })
})

describe('stowing the left hand', () => {
  it('prevents a quick toggle from bypassing the throw recovery', () => {
    const { game, input, pilot, step, toggle } = duel()
    toggle()
    input.grenade = true
    step()
    input.altTap = true
    toggle()
    expect(pilot.dual).toBe(false)
    expect(game.shots).toHaveLength(0)
    step(24)
    toggle()
    expect(pilot.dual).toBe(true)
    expect(game.shots).toHaveLength(0)
  })

  it.each(['melee', 'grenade', 'swap', 'dual'] as const)(
    'cancels a charged left bolt on %s',
    (action) => {
      const { pilot, input, toggle, step, game } = duel('pulse', 'flux')
      toggle()
      input.altFire = true
      step(54)
      input.altFire = false
      input[action] = true
      step()
      expect(pilot.dual).toBe(false)
      expect(pilot.flux.charge).toBe(0)
      expect(pilot.slots[1].ammo).toBe(20)
      expect(game.state.orbs.some((o) => o.kind === 'flux')).toBe(false)
      if (action === 'melee') expect(pilot.meleeTime).toBeGreaterThan(0)
      if (action === 'grenade') expect(pilot.bombs.pop).toBe(1)
      if (action === 'swap') expect(pilot.slot).toBe(1)
    },
  )
  it('boards with both hands free and no unfinished left reload', () => {
    const { game, pilot, input, toggle, step } = duel()
    toggle()
    pilot.slots[1].ammo = 0
    step()
    pilot.p = add(game.state.vehicles[0].p, pt(-2))
    input.take = true
    step()
    expect(pilot.ride).toBe(0)
    expect(pilot.dual).toBe(false)
    expect(pilot.offhand.reload).toBe(0)
  })
  it('clears dual on knockout and ignores toggles before respawn', () => {
    const { game, pilot, input, toggle, step, target } = duel()
    toggle()
    pilot.shield = 0
    target.slots[0] = equip('sniper')
    Object.assign(game.inputs[1], { first: true, yaw: Math.PI, pitch: 0, fire: true })
    step()
    expect(pilot.dead).toBeGreaterThan(0)
    expect(pilot.dual).toBe(false)
    game.inputs[1].fire = false
    input.dual = true
    step(180)
    expect(pilot.dead).toBe(0)
    expect(pilot.dual).toBe(false)
  })
})

describe('paired energy cells', () => {
  it('lets a replacement bot switch to the cool copy after a player disconnects', () => {
    const { pilot, toggle, step } = duel('aurora', 'aurora')
    toggle()
    pilot.aurora.heat = 1
    pilot.aurora.vent = 2.8
    pilot.bot = true
    step(36)
    expect(pilot.dual).toBe(false)
    expect(pilot.slot).toBe(1)
    expect(pilot.aurora.vent).toBe(0)
    expect(pilot.twinCell.vent).toBeGreaterThan(0)
  })

  it('lets the left Flux charge through a right release, then vent independently', () => {
    const { game, pilot, input, toggle, step } = duel('flux', 'flux')
    toggle()
    input.fire = true
    step(30)
    input.altFire = true
    step(21)
    expect(pilot.flux.charge).toBe(1)
    expect(pilot.twinCell.charge).toBeCloseTo(21 / 51)
    input.fire = false
    step()
    expect(pilot.flux.vent).toBeGreaterThan(1)
    expect(pilot.twinCell.vent).toBe(0)
    expect(pilot.slots.map((s) => s.ammo)).toEqual([16, 20])
    step(29)
    input.altFire = false
    step()
    expect(pilot.slots.map((s) => s.ammo)).toEqual([16, 16])
    expect(pilot.twinCell.vent).toBeGreaterThan(pilot.flux.vent)
    expect(game.shots.filter((s) => s.charged && !s.extra).map((s) => !!s.offhand)).toEqual([
      false,
      true,
    ])
    step(50)
    expect(pilot.flux.vent).toBe(0)
    expect(pilot.twinCell.vent).toBeGreaterThan(0)
  })

  it('stows only the left charge and keeps the right one ready', () => {
    const { game, pilot, input, toggle, step } = duel('flux', 'flux')
    toggle()
    input.fire = input.altFire = true
    step(54)
    input.altFire = false
    toggle()
    expect(pilot.dual).toBe(false)
    expect(pilot.twinCell.charge).toBe(0)
    expect(pilot.flux.charge).toBe(1)
    input.fire = false
    step()
    expect(game.shots).toHaveLength(1)
    expect(game.shots[0]).toMatchObject({ kind: 'flux', charged: true })
    expect(pilot.slots.map((s) => s.ammo)).toEqual([16, 20])
  })

  it('spins up the left Aurora while the right one is venting, then cools both when stowed', () => {
    const { pilot, input, toggle, step } = duel('aurora', 'aurora')
    toggle()
    input.fire = true
    for (let i = 0; i < 320 && !pilot.aurora.vent; i++) step()
    expect(pilot.aurora.vent).toBeGreaterThan(2)
    expect(pilot.twinCell.heat).toBe(0)
    const remaining = pilot.slots[0].ammo
    input.altFire = true
    step(48)
    expect(pilot.aurora.charge).toBe(0)
    expect(pilot.twinCell.charge).toBe(1)
    expect(pilot.twinCell.heat).toBeGreaterThan(0)
    expect(pilot.slots[0].ammo).toBe(remaining)
    expect(pilot.slots[1].ammo).toBeLessThan(40)
    input.altFire = input.fire = false
    toggle()
    step(160)
    expect(pilot.twinCell).toEqual({ heat: 0, vent: 0, charge: 0 })
    expect(pilot.aurora).toEqual({ heat: 0, vent: 0, charge: 0 })
  })

  it.each(['flux', 'aurora'] as const)(
    'moves %s venting with its slot through Q, duplicate E and a replacement',
    (kind) => {
      const { game, pilot, input, toggle, step } = duel(kind, kind)
      toggle()
      pilot[kind].vent = 1.2
      pilot[kind].heat = 1
      pilot.slots[0].ammo = 3
      pilot.slots[1].ammo = 4
      input.swap = true
      step(16)
      expect(pilot.slot).toBe(1)
      expect(pilot[kind].vent).toBe(0)
      expect(pilot.twinCell.vent).toBeCloseTo(1.2 - 16 / 60)
      game.state.pads = [{ kind, p: pt(), wait: 0 }]
      input.take = true
      step(18)
      expect(pilot.slot).toBe(1)
      expect(pilot.slots[1]).toEqual(equip(kind))
      expect(pilot.slots[0].ammo).toBe(3)
      expect(pilot.twinCell.vent).toBeCloseTo(1.2 - 34 / 60)
      toggle()
      game.state.pads = [{ kind: 'pulse', p: pt(), wait: 0 }]
      input.take = true
      step(18)
      expect(pilot.dual).toBe(true)
      expect(pilot.slots[1].kind).toBe('pulse')
      expect(handCell(pilot, kind, true)).toBe(pilot[kind])
      expect(pilot[kind].vent).toBeCloseTo(1.2 - 53 / 60)
      expect(pilot.twinCell.vent).toBe(0)
      input.altTap = true
      step()
      expect(pilot.slots[0].ammo).toBe(3)
      step(24)
      input.altTap = true
      step()
      expect(pilot.slots[0].ammo).toBe(2)
    },
  )
})
