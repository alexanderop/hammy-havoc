import { describe, expect, it } from 'vitest'
import { Game, joinPlayer, pt } from '../src/game'
import { equip, gear, heated, type Heated } from '../src/equipment'
import { underSight } from '../src/combat'

function range(kind: Heated, distance = 6) {
  const game = new Game({
    players: 2,
    map: 0,
    mode: 0,
    level: 1,
    skin: 0,
    name: 'Pip',
    online: false,
    room: '',
  })
  game.blocks = []
  game.state.vehicles = []
  joinPlayer(game.state, 1, 1, 'Bean')
  const [pilot, target] = game.state.players
  pilot.p = pt()
  target.p = pt(0, 0, -distance)
  pilot.immune = target.immune = 0
  pilot.slots[0] = equip(kind)
  const input = game.inputs[0]
  input.first = true
  input.pitch = 0
  function step(frames = 1) {
    for (let frame = 0; frame < frames; frame++) game.step(1 / 60)
  }
  return { game, pilot, target, input, step }
}

const wall = { x: 0, z: -3, w: 6, d: 0.6, h: 4 }

describe('heat and equipment', () => {
  it.each(['aurora', 'meteor', 'dragon'] as const)(
    'restocks a duplicate %s without replacing the other slot or inheriting heat',
    (kind) => {
      const { game, pilot, input, step } = range(kind)
      const pad = { kind, p: pt(), wait: 0 }
      game.state.pads = [pad]
      pilot.slots[0].ammo = 1
      pilot[kind].vent = 1
      pilot[kind].heat = 1
      pilot.slot = 1
      input.take = true
      step()
      expect(pilot.slot).toBe(0)
      expect(pilot.slots).toEqual([equip(kind), equip('pistol')])
      expect(pilot[kind]).toEqual({ charge: 0, heat: 0, vent: 0 })
      expect(pad.wait).toBe(16)
    },
  )

  it.each([
    ['aurora', 28, 174],
    ['meteor', 5, 116],
    ['dragon', 54, 212],
  ] as const)(
    'vents %s after %i launches, cooling independently through a swap',
    (kind, shots, frame) => {
      const { pilot, input, step } = range(kind)
      input.fire = true
      step(frame)
      expect(pilot[kind].vent).toBe(0)
      step()
      expect(pilot[kind].vent).toBe(heated[kind].ventTime)
      step(36)
      expect(pilot.slots[0].ammo).toBe(gear[kind].size - shots)
      input.fire = false
      input.swap = true
      step(16)
      expect(pilot[kind].vent).toBeGreaterThan(0)
      input.fire = true
      step()
      expect(pilot.slots[1].ammo).toBe(gear.pistol.size - 1)
      input.fire = false
      step(240)
      expect(pilot[kind]).toEqual({ charge: 0, heat: 0, vent: 0 })
    },
  )

  it.each(['aurora', 'meteor', 'dragon'] as const)(
    'accepts a quick %s tap and leaves teammates unharmed',
    (kind) => {
      const { pilot, target, game, input, step } = range(kind)
      target.team = pilot.team = 0
      input.fireTap = true
      step(150)
      expect(game.shots.filter((shot) => !shot.extra)).toHaveLength(1)
      expect(target.shield).toBe(90)
      expect(game.state.orbs).toHaveLength(0)
    },
  )
})

describe('Aurora Blaster', () => {
  it('spins up, breaks a shield in five hits and deals less damage to health', () => {
    const { game, input, step, target } = range('aurora')
    input.fire = true
    const timings = []
    for (let frame = 0; frame < 48; frame++) {
      const count = game.shots.length
      step()
      if (game.shots.slice(count).some((shot) => !shot.extra)) timings.push(frame)
    }
    expect(timings).toEqual([0, 11, 21, 29, 36, 42])
    expect(game.shots.filter((shot) => shot.crack)).toHaveLength(1)
    expect(target.shield).toBe(0)
    input.fire = false
    step(10)
    expect(target.life).toBe(52)
  })

  it('lets an opponent dodge after launch and blocks bolts at cover', () => {
    const { game, input, step, target } = range('aurora', 16)
    input.fireTap = true
    step()
    target.p.x = 2
    step(30)
    expect(target.shield).toBe(90)
    target.p.x = 0
    game.blocks = [wall]
    input.fireTap = true
    step(30)
    expect(game.shots.at(-1)).toMatchObject({ kind: 'aurora', hit: -1, extra: true })
    expect(target.shield).toBe(90)
  })
})

describe('Meteor Lobber', () => {
  it('arcs, skips once at a near wall, then bursts exactly once on the next wall', () => {
    const { game, input, step, target } = range('meteor')
    game.blocks = [wall, { ...wall, z: 2 }]
    input.fireTap = true
    step(8)
    const orb = game.state.orbs[0]
    expect(orb.attached).toBe(-2)
    expect(orb.v.y).toBeLessThan(0)
    expect(orb.v.z).toBeGreaterThan(0)
    step(26)
    expect(game.state.orbs).toHaveLength(0)
    expect(game.shots.filter((shot) => shot.extra && shot.hit === -1)).toHaveLength(1)
    expect(target.shield).toBe(90)
  })

  it('bursts at a distant wall, protecting the opponent behind it', () => {
    const { game, target, input, step } = range('meteor', 13)
    game.blocks = [{ ...wall, z: -12 }]
    input.fireTap = true
    step(30)
    expect(game.state.orbs).toHaveLength(0)
    expect(game.shots.at(-1)).toMatchObject({ kind: 'meteor', extra: true, hit: -1 })
    expect(target.shield).toBe(90)
  })

  it('bursts on a direct hit and credits the follow-up', () => {
    const { game, pilot, target, input, step } = range('meteor')
    input.fireTap = true
    step(20)
    expect(target.life).toBe(38)
    expect(pilot.shield).toBe(90)
    input.fire = true
    step(27)
    expect(pilot.kos).toBe(1)
    expect(game.shots.filter((shot) => shot.ko)).toHaveLength(1)
  })
})

describe('Dragonfruit', () => {
  it('refreshes one moving ember and stops after four delayed ticks', () => {
    const { game, input, step, target } = range('dragon', 4)
    input.fire = true
    step(9)
    input.fire = false
    step(13)
    expect(game.state.orbs).toHaveLength(1)
    expect(game.state.orbs[0].attached).toBe(target.id)
    expect(target.shield).toBe(60)
    target.p.x = 4
    step()
    expect(game.state.orbs[0].p.x).toBe(4)
    step(70)
    expect(target.shield).toBe(44)
    expect(game.state.orbs).toHaveLength(0)
  })

  it('attributes a delayed knockout exactly once', () => {
    const { game, input, step, pilot, target } = range('dragon', 4)
    target.shield = 0
    target.life = 24
    target.sinceHit = 0
    input.fireTap = true
    step(22)
    expect(target.dead).toBe(0)
    step(60)
    expect(pilot.kos).toBe(1)
    expect(game.shots.filter((shot) => shot.ko)).toHaveLength(1)
  })

  it('does not highlight or reach a distant target or reach behind a wall', () => {
    const { game, input, step, pilot, target } = range('dragon', 12)
    input.fire = true
    step(30)
    expect(underSight(pilot, game.state.players, game.blocks)).toBe(false)
    expect(target.shield).toBe(90)
    input.fire = false
    step(35)
    target.p.z = -4
    game.blocks = [wall]
    input.fire = true
    step(35)
    expect(target.shield).toBe(90)
  })
})

it('applies each burn tick once and clears the ember with the final hit', () => {
  const { game, target, step } = range('dragon')
  game.state.orbs.push({
    id: 1,
    kind: 'dragon',
    owner: 0,
    p: pt(),
    v: pt(),
    time: heated.dragon.scorch,
    attached: target.id,
  })
  for (let hit = 1; hit <= 4; hit++) {
    step(hit === 1 ? 11 : 10)
    const before = 90 - (hit - 1) * heated.dragon.burn
    expect(target.shield).toBe(before)
    step()
    expect(target.shield).toBe(before - heated.dragon.burn)
    expect(game.state.orbs.length).toBe(hit === 4 ? 0 : 1)
    step()
    expect(target.shield).toBe(before - heated.dragon.burn)
  }
})
