import { respawns, standardRules } from '../src/customRules'
import { dropLife, spillWeapon } from '../src/sim/drops'
import { atDeadline } from './deadline'
import { pilot } from '../src/arena'
import { chompHealth, majorChomp, hatchTime, eggFlight } from '../src/chomp'
import { rangerFit } from '../src/rangerFit'
import { earned } from '../src/report'
import { underSight } from '../src/combat'
import { it, expect, describe } from 'vitest'
import { Game, joinPlayer, pt, type Block } from '../src/game'
import { charging, healing, applyHit } from '../src/vitals'
import {
  equip,
  gear,
  weapons,
  grenade,
  flux,
  heated,
  bash,
  dualDelay,
  type Weapon,
} from '../src/equipment'

const wall: Block = { x: 0, z: -2, w: 6, d: 0.6, h: 4 }
function duel(kind: Weapon = 'pulse', distance = 4) {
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
  game.state.players.length = 2
  joinPlayer(game.state, 1, 1, 'Bean')
  const [a, b] = game.state.players
  a.p = pt()
  b.p = pt(0, 0, -distance)
  if (distance <= 2.55) game.inputs[1].yaw = Math.PI
  a.immune = b.immune = 0
  a.slots[0] = equip(kind)
  const i = game.inputs[0]
  i.first = true
  i.pitch = 0
  const tick = (frames = 1) => {
    for (let n = 0; n < frames; n++) game.step(1 / 60)
  }
  function tapEveryTick(ticks: number) {
    for (let n = 0; n < ticks; n++) {
      i.fireTap = true
      tick()
    }
  }
  return { game, a, b, i, tick, tapEveryTick }
}
describe('equipment', () => {
  it('knocks out a fully shielded opponent from behind', () => {
    const { game, i, b, tick } = duel('pulse', 2)
    game.inputs[1].yaw = 0
    i.melee = true
    tick(11)
    expect(b.dead).toBeGreaterThan(0)
  })
  it('widens rapid Pip fire and recenters after a pause', () => {
    const { game, i, tick } = duel('pistol', 25)
    i.fireTap = true
    tick(18)
    i.fireTap = true
    tick(60)
    i.fireTap = true
    tick()
    expect(game.shots.map((s) => Math.abs(s.end.x) > 0.01)).toEqual([false, true, false])
  })
  it('credits a quick reversal against the rival who broke the shield in free for all', () => {
    const { game, a, b, i, tick } = duel()
    game.combat.damage(b, a, 93, {
      id: b.id,
      kind: 'sniper',
      start: b.p,
      end: a.p,
      hit: a.id,
      ko: false,
    })
    i.swap = true
    tick(16)
    game.combat.damage(a, b, 150, {
      id: a.id,
      kind: 'pistol',
      start: a.p,
      end: b.p,
      hit: b.id,
      ko: false,
    })
    expect(earned(a.report)).toEqual(['first', 'quick', 'reversal'])
  })
  it('boosts a surviving pilot away from a blast only with a clear path', () => {
    for (const blocked of [true, false]) {
      const { game, a, tick } = duel()
      if (blocked) game.blocks = [{ ...wall, z: 1 }]
      game.state.orbs.push({
        id: 1,
        owner: 0,
        kind: 'pop',
        p: pt(0, 0.3, 1.9),
        v: pt(),
        time: 0.001,
        attached: -1,
      })
      tick(4)
      expect(a.dead).toBe(0)
      if (blocked) expect(a.p).toEqual(pt())
      else {
        expect(a.shield).toBe(0)
        expect(a.p.y).toBeGreaterThan(0.2)
        expect(a.p.z).toBeLessThan(0)
      }
    }
  })
  it('fires the drawn Pip immediately without resetting the holstered Comet', () => {
    const { a, i, tick } = duel('sniper')
    i.fire = true
    tick()
    i.fire = false
    i.swap = true
    tick(15)
    i.fireTap = true
    tick()
    expect(a.slots[1].ammo).toBe(9)
    i.swap = true
    tick(15)
    i.fire = true
    tick(10)
    expect(a.slots[0].ammo).toBe(3)
    tick(15)
    expect(a.slots[0].ammo).toBe(2)
  })
  it('buffers a fresh tap or reload only near the end of a draw', () => {
    for (const reload of [false, true]) {
      const { a, i, tick } = duel()
      a.slots[1].ammo = 6
      i.swap = true
      tick(11)
      i.fireTap = !reload
      i.reload = reload
      tick(6)
      if (reload) expect(a.reload).toBeGreaterThan(0)
      else expect(a.slots[1].ammo).toBe(5)
    }
  })
  it('tracks a new aim ray for every Striker round and requires another press', () => {
    const { a, b, i, tick } = duel('striker')
    i.fire = true
    tick()
    expect(a.slots[0].ammo).toBe(26)
    const shield = b.shield
    i.yaw = Math.PI
    tick(36)
    expect(a.slots[0].ammo).toBe(24)
    expect(b.shield).toBe(shield)
    i.fire = false
    tick()
    i.fireTap = true
    tick(10)
    expect(a.slots[0].ammo).toBe(21)
  })
  it('finishes a short Striker magazine without skipping the second round', () => {
    const { game, a, i, tick } = duel('striker')
    game.state.pads = []
    a.slots[0].ammo = 2
    i.fireTap = true
    tick()
    i.dual = i.take = true
    tick(10)
    expect(game.shots.map((s) => s.round)).toEqual([1, 2])
    expect(a.reload).toBeGreaterThan(0)
  })
  it('drops the actual magazine once and lets the survivor recover it', () => {
    const { game, a, b, i, tick } = duel('sniper')
    game.state.pads = []
    b.slots[0] = equip('striker')
    b.slots[0].ammo = 8
    b.slots[0].reserve = 31
    i.fire = true
    tick(56)
    i.fire = false
    const item = game.state.drops![0]
    expect(item.slot).toMatchObject({ kind: 'striker', ammo: 8, reserve: 31 })
    tick(58)
    a.p = { ...item.p }
    i.take = true
    tick()
    expect(a.slots[a.slot]).toEqual(item.slot)
    expect(game.state.drops).toHaveLength(0)
  })
  it('tracks a standing helmet but ignores the space above it even at range', () => {
    for (const distance of [10, 40]) {
      const { a, b } = duel('pulse', distance)
      a.first = true
      a.pitch = Math.atan2(rangerFit.helmet - rangerFit.camera, distance)
      expect(underSight(a, [a, b], [])).toBe(true)
      a.pitch = Math.atan2(rangerFit.height + 0.12 - rangerFit.camera, distance)
      expect(underSight(a, [a, b], [])).toBe(false)
    }
  })
  it('exchanges just the active slot and locks the shared pad until respawn', () => {
    const { a, i, game, tick } = duel()
    const pad = game.state.pads.find((p) => p.kind === 'sniper')!
    a.p = { ...pad.p }
    i.take = true
    tick(30)
    expect(a.slots.map((s) => s.kind)).toEqual(['sniper', 'pistol'])
    expect(pad.wait).toBeGreaterThan(15)
    i.swap = true
    tick(90)
    expect(a.slot).toBe(1)
    tick(900)
    expect(pad.wait).toBe(0)
  })
  it('keeps magazine and reserve through swaps, reloads without creating ammo', () => {
    const { a, i, tick } = duel()
    i.fire = true
    tick()
    i.fire = false
    i.reload = true
    tick()
    expect(a.reload).toBeGreaterThan(0)
    i.swap = true
    tick(30)
    expect(a.reload).toBe(0)
    expect(a.slots[0].ammo).toBe(23)
    i.swap = true
    tick(30)
    i.reload = true
    tick(90)
    expect(a.slots[0]).toEqual({ kind: 'pulse', ammo: 24, reserve: 95 })
  })
  it('restarts fast recovery after a light hit but gives a heavy hit the full delay', () => {
    const { b, tick } = duel()
    applyHit(b, 28)
    tick(160)
    applyHit(b, 14)
    tick(179)
    expect(charging(b)).toBe(false)
    expect(b.shield).toBe(48)
    tick(21)
    expect(b.shield).toBeCloseTo(63)
    applyHit(b, 18)
    tick(299)
    expect(b.shield).toBe(45)
    expect(charging(b)).toBe(false)
    tick(61)
    expect(b.shield).toBe(90)
  })
  it('lets shield damage overflow and restores health separately', () => {
    const { b, tick } = duel()
    expect(applyHit(b, 98)).toBe(true)
    expect([b.shield, b.life]).toEqual([0, 52])
    tick(299)
    expect(charging(b)).toBe(false)
    tick()
    expect(charging(b)).toBe(true)
    expect(b.shield).toBe(0)
    tick(60)
    expect(b.shield).toBeCloseTo(45)
    tick(60)
    expect([b.shield, b.life]).toEqual([90, 52])
    tick(179)
    expect(healing(b)).toBe(false)
    tick()
    expect(healing(b)).toBe(true)
    tick(30)
    expect(b.life).toBeCloseTo(58)
    tick(10)
    expect([b.shield, b.life]).toEqual([90, 60])
    expect(healing(b)).toBe(false)
  })
  it('restarts both timers even for a shield-only hit during healing', () => {
    const { b, tick } = duel()
    applyHit(b, 140)
    tick(660)
    expect(b.life).toBeCloseTo(22)
    applyHit(b, 14)
    tick(299)
    expect(b.shield).toBe(76)
    tick(301)
    expect(b.shield).toBe(90)
    expect(b.life).toBeCloseTo(22)
    tick(300)
    expect(b.life).toBe(60)
  })
  it.each([0, 1])('cancels the first recharge tick when pilot %i is hit', (id) => {
    const { game, tick } = duel()
    const victim = game.state.players[id]
    applyHit(victim, 90)
    tick(300)
    Object.assign(game.inputs[1 - id], { fire: true, pitch: 0, yaw: id ? 0 : Math.PI, first: true })
    tick()
    expect([victim.shield, victim.life, victim.sinceHit]).toEqual([0, 46, 0])
    expect(game.shots.at(-1)?.crack).toBe(false)
  })
  it('interrupts a partially recharged shield and keeps the zoom lock short', () => {
    const { b, game, tick } = duel()
    const input = game.inputs[1]
    input.zoom = true
    applyHit(b, 98)
    tick(22)
    expect(b.zoom).toBe(false)
    tick(2)
    expect(b.zoom).toBe(true)
    tick(336)
    expect(b.shield).toBeCloseTo(45)
    applyHit(b, 14)
    tick(300)
    expect(b.shield).toBeCloseTo(31)
    expect(b.life).toBe(52)
    tick(120)
    expect(b.shield).toBe(90)
  })
  it('scopes, distinguishes a precision hit, and loses zoom when hit', () => {
    const { i, a, b, game, tick } = duel('sniper', 14)
    i.zoom = true
    i.fire = true
    tick()
    expect(a.zoom).toBe(true)
    expect(b.life).toBe(45)
    i.fire = false
    game.inputs[1].first = true
    game.inputs[1].yaw = Math.PI
    game.inputs[1].pitch = 0
    game.inputs[1].fire = true
    tick()
    expect(a.zoom).toBe(false)
    const other = duel('sniper', 14)
    other.i.pitch = 0.026
    other.i.fire = true
    other.tick()
    expect(other.b.dead).toBeGreaterThan(0)
    expect(other.game.shots[0].critical).toBe(true)
  })
  it('produces a shotgun spread and cuts it off at range', () => {
    for (const distance of [2, 18]) {
      const { i, b, game, tick } = duel('shotgun', distance)
      i.fire = true
      tick()
      expect(game.shots).toHaveLength(9)
      expect(b.dead > 0).toBe(distance === 2)
    }
  })
  it('highlights only reachable enemies and does not track a sidestep after launch', () => {
    const { game, a, b, i, tick } = duel('sword', 5)
    const ready = () => underSight({ ...a }, game.state.players, game.blocks)
    expect(ready()).toBe(true)
    b.p.x = 3
    expect(ready()).toBe(false)
    b.p.x = 0
    game.blocks = [wall]
    expect(ready()).toBe(false)
    game.blocks = []
    a.slots[0].ammo = 0
    expect(ready()).toBe(false)
    a.slots[0].ammo = 6
    i.fire = true
    tick(4)
    i.fire = false
    expect(ready()).toBe(false)
    b.p.x = 4
    tick(16)
    expect(a.p.x).toBe(0)
    expect(b.dead).toBe(0)
    expect(a.slots[0].ammo).toBe(6)
    expect(game.shots).toHaveLength(1)
    expect(game.shots[0].hit).toBe(-1)
  })
  it('keeps the approach inside player collision and drops a blocked contact', () => {
    const { game, a, b, i, tick } = duel('sword', 5)
    i.fire = true
    tick(3)
    game.blocks = [wall]
    i.swap = true
    tick(18)
    expect(a.p.z).toBeGreaterThan(-1.3)
    expect(a.slot).toBe(0)
    expect(b.dead).toBe(0)
    expect(a.slots[0].ammo).toBe(6)
  })
  it('rebounds a pair of opposed Nova swings once, without crossing or spending charge', () => {
    const { game, a, b, i, tick } = duel('sword', 5)
    b.slots[0] = equip('sword')
    const j = game.inputs[1]
    j.yaw = Math.PI
    j.pitch = 0
    i.fire = j.fire = true
    tick(1)
    i.fire = j.fire = false
    tick(13)
    expect(a.p.z - b.p.z).toBeGreaterThan(1.2)
    expect(game.shots).toHaveLength(1)
    expect(game.shots[0].clash).toBe(true)
    for (const pilot of [a, b]) {
      expect(pilot.nova?.clash).toBe(true)
      expect(pilot.slots[0].ammo).toBe(6)
      expect(pilot.shield).toBe(90)
    }
    tick(45)
    expect([a.nova, b.nova]).toEqual([undefined, undefined])
    expect(underSight(a, [a, b], [])).toBe(true)
  })
  it('lunges only toward a visible opponent and spends one charge per hit', () => {
    const { a, b, i, game, tick } = duel('sword')
    game.blocks = [wall]
    i.fire = true
    tick()
    expect(a.p.z).toBe(0)
    expect(a.slots[0].ammo).toBe(6)
    game.blocks = []
    tick(56)
    expect(a.p.z).toBeLessThan(0)
    expect(a.p.z).toBeGreaterThan(-2)
    expect(b.dead).toBe(0)
    tick(12)
    expect(a.p.z).toBeLessThan(-2)
    expect(a.slots[0].ammo).toBe(5)
    expect(b.dead).toBeGreaterThan(0)
    expect(a.kos).toBe(1)
  })
  it.each(weapons)('lands one timed strike with %s even when empty', (kind) => {
    const { game, a, b, i, tick } = duel(kind, 2)
    a.slots[0].ammo = 0
    i.melee = i.zoom = true
    tick()
    i.swap = i.grenade = i.fire = true
    tick(8)
    expect(a.zoom).toBe(false)
    expect(a.reload).toBe(0)
    expect(a.slot).toBe(0)
    expect(b.shield).toBe(90)
    tick()
    expect(b.shield).toBe(kind === 'thorn' ? 0 : 12)
    expect(b.life).toBe(kind === 'thorn' ? 50 : 60)
    tick(16)
    expect(game.shots.map((s) => s.kind)).toEqual(['melee'])
    expect(a.slots[0].ammo).toBe(0)
  })
  it('checks reach, facing and cover at contact instead of locking a hit on press', () => {
    for (const obstacle of ['cover', 'distance', 'turn']) {
      const { game, b, i, tick } = duel('pistol', 2)
      i.melee = true
      tick(5)
      if (obstacle === 'cover') game.blocks = [{ ...wall, z: -1 }]
      if (obstacle === 'distance') b.p.z = -4
      if (obstacle === 'turn') i.yaw = Math.PI
      tick(10)
      expect(game.shots[0]).toMatchObject({ kind: 'melee', hit: -1 })
      expect(b.shield).toBe(90)
    }
  })
  it('quick melee interrupts a reload and respects cooldown', () => {
    const { a, b, i, tick } = duel('pulse', 2)
    a.reload = 1
    i.melee = true
    tick()
    expect(a.reload).toBe(0)
    expect(b.shield).toBe(90)
    tick(9)
    expect([b.shield, b.life]).toEqual([12, 60])
    i.melee = true
    tick()
    expect([b.shield, b.life]).toEqual([12, 60])
    tick(50)
    i.melee = true
    tick(10)
    expect(b.dead).toBeGreaterThan(0)
  })
  it('bounces off walls and blocks damage behind cover', () => {
    const { i, game, b, tick } = duel()
    game.blocks = [wall]
    i.grenade = true
    tick(10)
    const o = game.state.orbs[0]
    expect(o.v.z).toBeGreaterThan(0)
    o.time = 0.01
    tick()
    expect(game.state.orbs).toHaveLength(0)
    expect(b.shield).toBe(90)
  })
  it('sticks to a moving player, detonates once and attributes the KO', () => {
    const { a, b, i, game, tick } = duel('pulse', 6)
    i.changeBomb = true
    i.grenade = true
    i.pitch = -0.12
    tick(25)
    expect(a.bombs).toEqual({ pop: 2, jelly: 0 })
    expect(game.state.orbs[0].attached).toBe(1)
    b.p.x = 7
    tick(60)
    expect(game.state.orbs).toHaveLength(0)
    expect(a.score).toBe(1)
    expect(b.dead).toBeGreaterThan(0)
    expect(earned(a.report)).toContain('stick')
  })
})

describe('60 Hz duels from full health and shields', () => {
  it.each([
    ['pulse', false, 10, 15, 2.1],
    ['pistol', false, 6, 9, 2.4],
    ['pistol', true, 6, 7, 1.8],
    ['striker', false, 8, 12, 95 / 60],
    ['striker', true, 8, 9, 66 / 60],
    ['sniper', false, 1, 2, 53 / 60],
    ['sniper', true, 1, 1, 0],
  ] as const)('%s, high hit %s', (kind, high, crack, hits, seconds) => {
    const { game, i, b, tick } = duel(kind, 10)
    i.fire = true
    i.pitch = high ? 0.05 : 0
    let frame = 0
    for (; frame < 180 && !b.dead; frame++) {
      if (kind === 'pistol' || kind === 'striker') i.fireTap = true
      tick()
    }
    expect(b.dead).toBeGreaterThan(0)
    expect(game.shots).toHaveLength(hits)
    expect(game.shots.findIndex((s) => s.crack) + 1).toBe(crack)
    expect(game.shots.filter((s) => s.critical)).toHaveLength(high ? 1 : 0)
    expect((frame - 1) / 60).toBeCloseTo(seconds)
  })
  it.each([0, 1, 2])('uses the player carbine damage and cadence on bot level %i', (level) => {
    const { game, i, a, b, tick } = duel('pulse', 10)
    game.options.level = level
    a.bot = true
    // Isolate equipment from decisions by holding identical input for both.
    i.fire = true
    game.bot = () => i
    tick()
    expect(b.shield).toBe(81)
    tick(80)
    expect(b.shield).toBe(9)
    tick()
    expect([b.shield, b.life]).toEqual([0, 60])
    tick(44)
    expect(b.dead).toBe(0)
    tick()
    expect(b.dead).toBeGreaterThan(0)
    expect(game.shots).toHaveLength(15)
  })
  it.each(['pulse', 'pistol'] as const)(
    'absorbs the entire last %s hit even on a partial shield',
    (kind) => {
      const { game, a, b } = duel(kind, 10)
      a.first = true
      a.pitch = 0.05
      b.shield = 1
      game.fire(a)
      expect([b.shield, b.life]).toEqual([0, 60])
      expect(game.shots[0]).toMatchObject({ crack: true, critical: false })
      game.fire(a)
      expect(b.life).toBe(kind === 'pistol' ? 0 : 46)
    },
  )
  it('responds sooner at higher difficulties but never fires on first sight', () => {
    const reactions = [0, 1, 2].map((level) => {
      const { game, a } = duel('pulse', 10)
      game.options.level = level
      a.bot = true
      for (let f = 0; f < 60; f++) {
        game.step(1 / 60)
        if (game.inputs[a.id].fire) return f
      }
      return 60
    })
    expect(reactions[0]).toBeLessThan(60)
    expect(reactions[0]).toBeGreaterThan(reactions[1])
    expect(reactions[1]).toBeGreaterThan(reactions[2])
    expect(reactions[2]).toBeGreaterThan(0)
  })
  it('requires eight carbine hits to set up a quick melee knockout', () => {
    for (const count of [7, 8]) {
      const { game, i, tick, b } = duel('pulse', 2)
      i.fire = true
      tick(1 + 9 * (count - 1))
      i.fire = false
      i.melee = true
      tick(10)
      expect(game.shots.at(-1)?.ko).toBe(count === 8)
      if (count === 7) expect(b.life).toBe(9)
    }
  })
})

describe('shield break responses', () => {
  it('lets a bot dash away and wait behind cover until it has partial protection', () => {
    const { game, a, tick } = duel('pulse', 10)
    a.bot = true
    applyHit(a, 90)
    tick()
    expect(a.dash).toBeGreaterThan(2)
    expect(a.v.z).toBeGreaterThan(0)
    game.blocks = [wall]
    tick(280)
    expect(a.shield).toBe(0)
    expect(Math.hypot(a.v.x, a.v.z)).toBeLessThan(0.01)
    tick(105)
    expect(a.shield).toBeGreaterThan(45)
    expect(Math.hypot(a.v.x, a.v.z)).toBeGreaterThan(1)
  })
  it('handles a nonlethal blast, then a precision finish on a depleted shield', () => {
    const { game, i, b, tick } = duel('pistol', 10)
    game.state.orbs.push({
      id: 0,
      owner: 0,
      kind: 'pop',
      p: pt(0, 1.18, -7),
      v: pt(),
      time: 0.001,
      attached: -2,
    })
    tick()
    expect([b.shield, b.life]).toEqual([0, 52])
    expect(game.shots.some((s) => s.crack)).toBe(true)
    i.pitch = 0.05
    i.fire = true
    tick()
    expect(game.shots.at(-1)?.critical).toBe(true)
    expect(b.dead).toBeGreaterThan(0)
  })
})

describe('aim feedback and trigger timing', () => {
  it('lights the reticle only for a valid unobstructed opponent', () => {
    const { game, a, b, i, tick } = duel()
    tick()
    const aimed = () =>
      underSight({ ...a, yaw: i.yaw, pitch: i.pitch }, game.state.players, game.blocks)
    expect(aimed()).toBe(true)
    b.immune = 1
    expect(aimed()).toBe(false)
    b.immune = 0
    game.blocks = [wall]
    expect(aimed()).toBe(false)
    game.blocks = []
    i.yaw = Math.PI / 2
    expect(aimed()).toBe(false)
  })
  it('holds a short tap made just before recovery and respects the firing rate', () => {
    const { game, a, i, tick } = duel('pistol')
    i.fire = true
    tick()
    i.fire = false
    tick(14)
    i.fire = true
    tick()
    i.fire = false
    tick(2)
    expect(game.shots).toHaveLength(1)
    tick()
    expect(game.shots).toHaveLength(2)
    tick(40)
    expect(a.slots[0].ammo).toBe(8)
  })
  it('fires the Pip once per press and sees a second tap between room packets', () => {
    const { game, i, tick } = duel('pistol')
    i.fire = true
    tick(30)
    expect(game.shots).toHaveLength(1)
    i.fireTap = true
    tick(30)
    expect(game.shots).toHaveLength(2)
  })
  it('never sends an extra shot when automatic fire is released', () => {
    const { game, i, tick } = duel()
    i.fire = true
    tick(17)
    i.fire = false
    tick(20)
    expect(game.shots).toHaveLength(2)
  })
})

describe('announcer chains', () => {
  function blast(game: Game, owner: number, x: number) {
    game.state.orbs.push({
      id: 0,
      owner,
      kind: 'pop',
      p: pt(x, 1.18, 0),
      v: pt(),
      time: 0,
      attached: -1,
    })
    game.combat.tick(1 / 60, [])
    return game.shots
      .splice(0)
      .filter((s) => s.ko)
      .map((s) => s.chain)
  }
  it('counts simultaneous KOs and renews the window after every KO', () => {
    const { game, a, b } = duel()
    a.p.x = -12
    b.p = pt()
    joinPlayer(game.state, 2, 0, 'Bean 2')
    const c = game.state.players[2]
    c.p = pt(0.5)
    c.immune = 0
    expect(blast(game, 0, 0)).toEqual([1, 2])
    for (const [gap, expected] of [
      [5, 3],
      [4, 4],
      [5.1, 1],
    ]) {
      game.state.time -= gap
      joinPlayer(game.state, 1, 0, 'Bean')
      game.state.players[1].p = pt()
      game.state.players[1].immune = 0
      expect(blast(game, 0, 0)).toEqual([expected])
    }
    expect(a.kos).toBe(5)
  })
  it('ignores self KOs and clears the chain when the pilot dies', () => {
    const { game, a, b } = duel()
    a.p.x = -12
    b.p = pt()
    expect(blast(game, 0, 0)).toEqual([1])
    expect(blast(game, 0, -12)).toEqual([undefined])
    expect(a.kos).toBe(1)
    a.dead = b.dead = 0
    expect(blast(game, 0, 0)).toEqual([1])
  })
})

it.each(['bloom', 'flux'] as const)('puts a pair of shared %s pickups on every arena', (kind) => {
  for (const map of [0, 1, 2, 3, 4]) {
    const game = new Game({
      map,
      players: 4,
      mode: 0,
      level: 1,
      skin: 0,
      name: 'Pip',
      online: true,
      room: 'BLOOM',
    })
    const pads = game.state.pads.filter((d) => d.kind === kind)
    expect(pads).toHaveLength(2)
    const p = game.state.players[0]
    p.p = { ...pads[0].p }
    game.inputs[0].take = true
    game.step(1 / 60)
    expect(p.slots[p.slot]).toEqual(equip(kind))
    expect(pads[0].wait).toBeGreaterThan(15)
  }
})
describe('Starbloom', () => {
  it('curves in flight toward a moving pilot and follows them after impact', () => {
    const { game, a, b, i, tick } = duel('bloom', 16)
    i.fire = true
    tick()
    i.fire = false
    const shard = game.state.orbs[0]
    expect(shard.seek).toBe(b.id)
    expect(underSight(a, [a, b], [])).toBe(true)
    b.p.x = 2.2
    tick(16)
    expect(b.shield).toBe(90)
    expect(shard.p.x).toBeGreaterThan(0.5)
    tick(21)
    expect(b.shield).toBe(83)
    expect(shard.attached).toBe(b.id)
    b.p.x += 1
    tick()
    expect(shard.p.x).toBeCloseTo(b.p.x)
    tick(70)
    expect(game.state.orbs).toHaveLength(0)
    expect(b.shield).toBe(83)
  })
  it('detonates once on the eighth hit and consumes the entire cluster', () => {
    const { game, a, b, i, tick } = duel('bloom', 10)
    i.fire = true
    tick(43)
    i.fire = false
    expect(a.slots[0].ammo).toBe(13)
    tick(16)
    expect(b.shield).toBe(41)
    expect(b.dead).toBe(0)
    tick(6)
    expect(b.dead).toBeGreaterThan(0)
    expect(a.kos).toBe(1)
    expect(game.shots.filter((s) => s.extra).map((s) => s.crystals)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ])
    expect(game.shots.filter((s) => s.ko)).toHaveLength(1)
    expect(game.state.orbs).toHaveLength(0)
  })
  it('loses tracking behind cover, shatters on the wall and never acquires a second lock', () => {
    const { game, b, i, tick } = duel('bloom', 15)
    i.fire = true
    tick()
    i.fire = false
    game.blocks = [wall]
    tick()
    expect(game.state.orbs[0].seek).toBeUndefined()
    tick(8)
    expect(game.state.orbs).toHaveLength(0)
    expect(game.shots.at(-1)).toMatchObject({ extra: true, hit: -1, kind: 'bloom' })
    expect(b.shield).toBe(90)
  })
  it('leaves a missed shot straight and lets an opponent dodge late', () => {
    const { game, a, b, i, tick } = duel('bloom', 30)
    a.first = true
    expect(underSight(a, [a, b], [])).toBe(false)
    i.fire = true
    tick()
    i.fire = false
    expect(game.state.orbs[0].seek).toBeUndefined()
    b.p = pt(4, 0, -12)
    tick(85)
    b.p.x = 0
    i.fire = true
    tick()
    i.fire = false
    tick(19)
    b.p.x = 4
    tick(90)
    expect(b.shield).toBe(90)
    expect(game.state.orbs).toHaveLength(0)
  })
  it('combines on Major Chomp without crediting a player knockout', () => {
    const { game, a, i, tick } = duel('bloom', 25)
    const c = (game.state.chomp = majorChomp())
    a.p = pt(5, 0, 10)
    i.fire = true
    tick(43)
    i.fire = false
    tick(30)
    expect(c.life).toBe(chompHealth - 166)
    expect(game.shots.filter((s) => s.chomp)).toHaveLength(8)
    expect(a.kos).toBe(0)
    expect(game.state.orbs).toHaveLength(0)
  })
  it('keeps friendly Rangers free of crystals and refills after a held stream', () => {
    const { game, a, b, i, tick } = duel('bloom', 8)
    a.team = b.team = 0
    i.fire = true
    tick(126)
    i.fire = false
    expect(a.slots[0].ammo).toBe(0)
    tick(90)
    expect(a.slots[0]).toEqual({ kind: 'bloom', ammo: 21, reserve: 42 })
    expect(game.shots.some((s) => s.crystals)).toBe(false)
    expect(b.shield).toBe(90)
  })
})

describe('Flux Pistol', () => {
  it('fires quick taps on release, including a press and release between server ticks', () => {
    const { game, a, b, i, tick } = duel('flux', 8)
    i.fire = true
    tick(6)
    expect(game.shots).toHaveLength(0)
    i.fire = false
    tick()
    expect(game.state.orbs[0].seek).toBeUndefined()
    expect(b.shield).toBe(90)
    tick(16)
    expect(b.shield).toBe(66)
    for (const remaining of [42, 18, 0]) {
      i.fireTap = true
      tick(16)
      expect([b.shield, b.life]).toEqual([remaining, 60])
    }
    i.fireTap = true
    tick(16)
    expect(b.life).toBe(50)
    expect(a.slots[0].ammo).toBe(15)
  })
  it('holds a full charge until release and curves toward a moving shield', () => {
    const { game, a, b, i, tick } = duel('flux', 12)
    i.fire = true
    tick(95)
    expect(a.flux.charge).toBe(1)
    expect(a.slots[0].ammo).toBe(20)
    expect(game.state.orbs).toHaveLength(0)
    i.fire = false
    tick()
    expect(game.state.orbs[0]).toMatchObject({ kind: 'flux', charged: true, seek: b.id })
    expect(a.slots[0].ammo).toBe(16)
    b.p.x = 1.5
    tick(36)
    expect(b.shield).toBe(0)
    expect(b.life).toBe(60)
    expect(game.shots.at(-1)).toMatchObject({ charged: true, crack: true })
    expect(game.state.orbs).toHaveLength(0)
    i.fireTap = true
    tick()
    expect(a.slots[0].ammo).toBe(16)
    tick(45)
    expect(a.flux.vent).toBe(0)
    i.fireTap = true
    tick()
    expect(a.slots[0].ammo).toBe(15)
  })
  it('lets the Ranger switch to a follow-up during venting', () => {
    const { a, b, i, tick } = duel('flux', 6)
    b.shield = 4
    i.fire = true
    tick(51)
    i.fire = false
    tick()
    i.swap = true
    tick(16)
    expect(a.flux.vent).toBeGreaterThan(0)
    expect(b.shield).toBe(0)
    expect(b.life).toBe(60)
    i.fireTap = true
    tick()
    expect(b.life).toBe(37)
  })
  it.each(['swap', 'grenade', 'melee', 'reload'] as const)(
    'cancels charging on %s without spending energy',
    (action) => {
      const { a, game, i, tick } = duel('flux', 8)
      i.fire = true
      tick(56)
      i.fire = false
      i[action] = true
      tick(30)
      expect(a.flux.charge).toBe(0)
      expect(a.slots[0].ammo).toBe(20)
      expect(game.shots.some((s) => s.kind === 'flux')).toBe(false)
    },
  )
  it('vents after rapid taps and cannot overdraw a nearly empty cell', () => {
    const { a, b, i, tick } = duel('flux', 8)
    b.p.x = 9
    for (let n = 0; n < 6; n++) {
      i.fireTap = true
      tick(10)
    }
    expect(a.flux.vent).toBeGreaterThan(0)
    tick(80)
    a.slots[0].ammo = 2
    i.fire = true
    tick(70)
    expect(a.flux.charge).toBe(0)
    expect(a.slots[0].ammo).toBe(1)
  })
  it('shatters at cover without draining a shield behind it', () => {
    const { game, b, i, tick } = duel('flux', 10)
    i.fire = true
    tick(60)
    i.fire = false
    tick()
    game.blocks = [wall]
    tick(36)
    expect(b.shield).toBe(90)
    expect(game.state.orbs).toHaveLength(0)
  })
  it('briefly disables a Manta and restores both thrust and fire', () => {
    const { game, b, i, tick } = duel('flux', 10)
    const v = game.state.vehicles[1]
    v.p = pt(0, 0, -10)
    b.ride = 1
    const driver = game.inputs[1]
    i.fire = true
    tick(60)
    i.fire = false
    tick(30)
    expect(v.disabled).toBeGreaterThan(1)
    const pos = { ...v.p }
    driver.forward = 1
    driver.fire = true
    tick(30)
    expect(v.p).toEqual(pos)
    expect(v.heat).toBe(0)
    tick(85)
    expect(v.disabled).toBe(0)
    expect(v.p.z).toBeLessThan(pos.z)
    expect(v.heat).toBeGreaterThan(0)
  })
})

describe('field equipment', () => {
  it('pushes enemies back, then needs time to recharge', () => {
    const { a, b, i, tick } = duel('pulse', 5)
    i.repulse = true
    tick(6)
    expect(b.p.z).toBeLessThan(-7)
    expect(a.pushTime).toBeGreaterThan(7)
  })
  it('boosts a downward repulsor jump', () => {
    const { a, i, tick } = duel()
    i.jump = i.repulse = true
    i.pitch = -1.3
    tick(17)
    expect(a.p.y).toBeGreaterThan(4)
  })
  it('stops incoming rounds until the emitter is shot', () => {
    const { game, a, b, i, tick } = duel('pulse', 7)
    game.inputs[1].yaw = Math.PI
    game.inputs[1].wall = true
    i.fire = true
    tick(12)
    expect(b.shield).toBe(90)
    expect(game.state.walls?.[0].life).toBeLessThan(175)
    a.pitch = -0.34
    game.fire(a)
    expect(game.state.walls?.[0].life).toBe(0)
    a.pitch = 0
    game.fire(a)
    expect(b.shield).toBe(81)
  })
  it('collects a decaying overshield and strips it with one charged shot', () => {
    const { game, a, b, tick } = duel('flux', 6)
    game.state.supplies = [{ kind: 'shield', p: pt(0, 1, -6), wait: 0 }]
    tick(2)
    expect(b.shield).toBeGreaterThan(160)
    expect(b.shield).toBeLessThan(165)
    game.combat.fire(a, game.blocks, true)
    tick(22)
    expect(b.shield).toBe(0)
  })
  it('detonates a grenade on its stand before pickup', () => {
    const { game, b, i, tick } = duel('pulse', 8)
    game.state.supplies = [{ kind: 'grenade', p: pt(0, 0.85, -6), wait: 0 }]
    i.pitch = -0.2
    i.fire = true
    tick()
    expect(game.state.supplies[0].wait).toBeGreaterThan(0)
    expect(b.shield).toBeLessThan(90)
  })
})

describe('specialist weapons', () => {
  it('requires all three Arc pulses for a full-shield headshot finish', () => {
    const { b, i, tick } = duel('arc', 12)
    i.pitch = 0.05
    i.fireTap = true
    tick(5)
    expect(b.dead).toBe(0)
    tick(3)
    expect(b.dead).toBeGreaterThan(0)
  })
  it('conducts from a rack to a nearby player without consuming the gun', () => {
    const { game, b, i, tick } = duel('arc', 9)
    game.state.pads = [{ p: pt(0, 0, -8), kind: 'pistol', wait: 0 }]
    b.p.x = 3
    i.pitch = -0.13
    i.fireTap = true
    tick(8)
    expect(b.shield).toBe(54)
    expect(game.state.pads[0].wait).toBe(0)
  })
  it('lands a flying Thorn slug and a frontal heavy strike', () => {
    const { b, i, tick } = duel('thorn', 2)
    i.fireTap = true
    tick()
    expect(b.shield).toBe(90)
    tick(4)
    expect(b.shield).toBe(36)
    i.melee = true
    tick(11)
    expect(b.dead).toBeGreaterThan(0)
  })
  it('drops the current magazine, draws quickly and restores it without duplication', () => {
    const { game, a, i, tick } = duel('sniper')
    game.state.pads = []
    a.slots[0].ammo = 2
    i.drop = true
    tick(7)
    expect(a.slot).toBe(1)
    expect(a.swapTime).toBe(0)
    i.swap = true
    tick()
    expect(a.slot).toBe(1)
    i.take = true
    tick()
    expect(a.slots[a.slot]).toMatchObject({ kind: 'sniper', ammo: 2 })
    expect(game.state.drops).toHaveLength(0)
    expect(a.vacant).toBe(-1)
  })
  it('keeps the surviving Aurora hot when dropping its twin and filling the slot', () => {
    const { game, a, i, tick } = duel('aurora')
    a.slots[1] = equip('aurora')
    a.dual = true
    a.twinCell.heat = 0.8
    i.drop = true
    tick(7)
    expect(a.aurora.heat).toBeGreaterThan(0.7)
    game.state.pads = [{ p: pt(), kind: 'sniper', wait: 0 }]
    i.take = true
    tick()
    expect(a.slots[a.slot].kind).toBe('sniper')
    expect(a.aurora.heat).toBeGreaterThan(0.7)
  })
  it('blasts a gun off its stand into a recoverable drop', () => {
    const { game, tick } = duel()
    game.state.pads = [{ kind: 'sword', p: pt(0, 0, -6), wait: 0 }]
    game.state.orbs.push({
      id: 9,
      owner: 0,
      kind: 'pop',
      p: pt(0, 0.2, -7),
      v: pt(),
      time: 0.01,
      attached: -1,
    })
    tick(6)
    expect(game.state.pads[0].wait).toBeGreaterThan(0)
    expect(game.state.drops?.[0].p.z).toBeGreaterThan(-6)
  })
})

describe('combat properties', () => {
  it(
    'spends damage on shield first and never removes more than the remaining vitality',
    { repeats: 99, shrink: true },
    ({ random }) => {
      const shield = random.span('shield', () => random.int(0, 165, { edgeCases: true }))
      const hits = random.many('hits', () => random.int(0, 250, { edgeCases: true }), {
        min: 1,
        max: 12,
      })
      const p = pilot(0, 0, 'Pip', false)
      p.shield = shield
      let remaining = shield + p.life
      for (const hit of hits) {
        const previousShield = p.shield
        const cracked = applyHit(p, hit)
        remaining = Math.max(0, remaining - hit)
        expect(p.life + p.shield).toBe(remaining)
        expect(p.shield).toBe(Math.max(0, previousShield - hit))
        expect(cracked).toBe(previousShield > 0 && hit >= previousShield)
        if (!remaining) break
      }
    },
  )

  it(
    'conserves ammunition through swaps, pairing, reloads, drops and recovery',
    { repeats: 149, shrink: true },
    ({ random }) => {
      const main = random.span('main', () => random.pick(weapons))
      const other = random.span('other', () => random.pick(weapons))
      // Under 14 seconds so a drop cannot expire. There is no firing or resupply.
      const moves = random.many(
        'moves',
        () => ({
          action: random.pick(['swap', 'dual', 'drop', 'take', 'reload'] as const),
          ticks: random.pick([1, 6, 18, 90]),
        }),
        { min: 1, max: 9 },
      )
      const { game, a, i, tick } = duel(main)
      game.state.pads = []
      a.slots[1] = equip(other)
      for (const slot of a.slots) slot.ammo = Math.ceil(slot.ammo / 2)
      const inventory = () => {
        const counts = new Map<Weapon, number>()
        const slots = [...a.slots, ...(game.state.drops ?? []).map((drop) => drop.slot)]
        for (const slot of slots)
          counts.set(slot.kind, (counts.get(slot.kind) ?? 0) + slot.ammo + slot.reserve)
        return counts
      }
      const initial = inventory()
      for (const move of moves) {
        i[move.action] = true
        tick(move.ticks)
        expect(inventory()).toEqual(initial)
      }
    },
  )
})

describe('equipment deadlines', () => {
  it.each([479, 480, 481])('checks a repulsor jump %i ticks after use', (ticks) => {
    const { a, i, tick } = duel()
    i.repulse = true
    tick(ticks)
    i.pitch = -1.3
    i.repulse = true
    tick()
    expect(a.v.y > 0).toBe(ticks >= 480)
  })

  it('removes the wall at seven seconds', () => {
    const { game, i, tick } = duel()
    i.wall = true
    tick()
    expect(atDeadline(7, tick, () => game.state.walls?.length)).toEqual([1, 0, 0])
  })

  it.each([1139, 1140, 1141])('checks a new wall %i ticks after deployment', (ticks) => {
    const { game, i, tick } = duel()
    i.wall = true
    tick(ticks)
    i.wall = true
    tick()
    expect(game.state.walls?.length).toBe(ticks < 1140 ? 0 : 1)
  })

  it.each(weapons.filter((kind) => gear[kind].reload > 0))('refills %s exactly once', (kind) => {
    const { a, i, tick } = duel(kind)
    const slot = a.slots[0]
    const { size, reserve, reload } = gear[kind]
    slot.ammo--
    i.reload = true
    tick()
    expect(atDeadline(reload, tick, () => [slot.ammo, slot.reserve])).toEqual([
      [size - 1, reserve],
      [size, reserve - 1],
      [size, reserve - 1],
    ])
  })

  it.each(weapons)('allows the next %s attack on its first eligible tick', (kind) => {
    const { a, i, tick, tapEveryTick } = duel(kind, 25)
    const slot = a.slots[0]
    i.fireTap = true
    tick()
    if (kind === 'arc' || kind === 'striker') {
      const interval = kind === 'arc' ? 3 : 4
      tick(interval * 2)
      expect(slot.ammo).toBe(gear[kind].size - 3)
    }
    const ammo = slot.ammo
    const delay = kind === 'aurora' ? 0.17 : gear[kind].delay
    const attacked = () => (kind === 'sword' ? !!a.nova : slot.ammo < ammo)
    expect(atDeadline(delay, tapEveryTick, attacked)).toEqual([false, true, true])
  })

  it('fires and reloads the second hand independently', () => {
    const { a, i, tick } = duel()
    a.dual = true
    const pistol = a.slots[1]
    i.altTap = true
    tick()
    expect(atDeadline(gear.pistol.delay * dualDelay, tick, () => !a.offhand.cool)).toEqual([
      false,
      true,
      true,
    ])
    i.reload = true
    tick()
    expect(atDeadline(gear.pistol.reload, tick, () => pistol.ammo)).toEqual([9, 10, 10])
  })

  it.each(['flux', 'aurora', 'meteor', 'dragon'] as const)('unlocks %s after venting', (kind) => {
    const { a, tapEveryTick } = duel(kind)
    const { ventTime } = kind === 'flux' ? flux : heated[kind]
    a[kind].vent = ventTime
    expect(atDeadline(ventTime, tapEveryTick, () => a.slots[0].ammo < gear[kind].size)).toEqual([
      false,
      true,
      true,
    ])
  })

  it('removes a bouncing grenade at the end of its fuse', () => {
    const { game, i, tick } = duel()
    i.grenade = true
    tick()
    expect(atDeadline(grenade.fuse, tick, () => game.state.orbs.length)).toEqual([1, 0, 0])
  })

  it.each([
    ['melee', 'meleeTime', bash.duration],
    ['grenade', 'throwTime', grenade.duration],
    ['swap', 'swapTime', 0.23],
    ['dash', 'dash', 2.2],
  ] as const)('ends the %s cooldown', (action, field, duration) => {
    const { a, i, tick } = duel()
    i[action] = true
    tick()
    i[action] = false
    expect(atDeadline(duration, tick, () => !a[field])).toEqual([false, true, true])
  })

  it.each([
    ['melee', bash.recover],
    ['grenade', grenade.recovery],
  ] as const)('unlocks firing at the end of %s recovery', (action, duration) => {
    const { a, i, tick } = duel()
    i[action] = true
    tick()
    i.fire = true
    expect(atDeadline(duration, tick, () => a.slots[0].ammo)).toEqual([24, 23, 23])
  })

  it.each(respawns)('respawns after %s seconds and grants a full protection window', (respawn) => {
    const { a, b, game, tick } = duel()
    game.state.rules = { ...standardRules(0), respawn }
    game.combat.damage(a, b, 150, {
      kind: 'sniper',
      id: a.id,
      start: a.p,
      end: b.p,
      hit: b.id,
      ko: false,
    })
    expect(atDeadline(respawn, tick, () => b.life)).toEqual([0, 60, 60])
    // The sample after respawn already spent one tick of immunity.
    tick(88)
    expect(b.immune).toBeGreaterThan(0)
    tick()
    expect(b.immune).toBe(0)
    tick()
    expect(b.immune).toBe(0)
  })

  it('expires a loose weapon on the last tick of its lifetime', () => {
    const { a, game, tick } = duel()
    spillWeapon(game.state, a, pt(), 1)
    expect(atDeadline(dropLife, tick, () => game.state.drops?.length)).toEqual([1, 0, 0])
  })

  it.each([
    ['shield', 40],
    ['grenade', 14],
  ] as const)('respawns a %s supply', (kind, duration) => {
    const { a, game, tick } = duel()
    game.state.supplies = [{ kind, p: pt(0, 1), wait: 0 }]
    a.bombs.pop = 0
    tick()
    a.bombs.pop = 0
    a.shield = 90
    const collected = () => (kind === 'shield' ? a.shield > 90 : a.bombs.pop > 0)
    expect(atDeadline(duration, tick, collected)).toEqual([false, true, true])
  })

  it.each([
    ['sword', 25],
    ['sniper', 16],
  ] as const)('reopens the %s pickup pad', (kind, duration) => {
    const { game, a, i, tick } = duel()
    const pad = game.state.pads[0]
    pad.kind = kind
    a.p = { ...pad.p }
    i.take = true
    tick()
    expect(atDeadline(duration, tick, () => !pad.wait)).toEqual([false, true, true])
  })

  it('hatches Major Chomp on schedule', () => {
    const { game, tick } = duel()
    const chomp = majorChomp()
    game.state.chomp = chomp
    chomp.wait = hatchTime
    chomp.life = 0
    expect(atDeadline(hatchTime, tick, () => chomp.life)).toEqual([0, chompHealth, chompHealth])
  })

  it('finishes the egg flight before starting the next attack cooldown', () => {
    const { game, tick } = duel()
    const chomp = majorChomp()
    game.state.chomp = chomp
    chomp.flight = eggFlight
    chomp.mark = pt(18, 0, 18)
    expect(atDeadline(eggFlight, tick, () => !!chomp.flight)).toEqual([true, false, false])
    // The sample after the splat already consumed one tick of the cooldown.
    tick(127)
    expect(chomp.flight).toBe(0)
    tick()
    expect(chomp.flight).toBe(eggFlight)
    tick()
    expect(chomp.flight).toBeLessThan(eggFlight)
  })
})

describe('pilot deadlines', () => {
  it.each([0, 1])('gives pilot %i the full respawn delay after a lethal shot', (id) => {
    const { game, tick } = duel()
    const victim = game.state.players[id]
    applyHit(victim, 149)
    Object.assign(game.inputs[1 - id], {
      fireTap: true,
      pitch: 0,
      yaw: id ? 0 : Math.PI,
      first: true,
    })
    tick()
    expect(victim.life).toBe(0)
    expect(atDeadline(2.7, tick, () => victim.life)).toEqual([0, 60, 60])
  })

  it.each([0, 1])('removes spawn protection before resolving shots at pilot %i', (id) => {
    const { game, tick } = duel()
    const victim = game.state.players[id]
    victim.immune = 1.5
    tick(89)
    expect(victim.immune).toBeGreaterThan(0)
    Object.assign(game.inputs[1 - id], {
      fireTap: true,
      pitch: 0,
      yaw: id ? 0 : Math.PI,
      first: true,
    })
    tick()
    expect(victim.shield).toBe(81)
    tick()
    expect(victim.shield).toBe(81)
  })

  it.each([
    ['warp', 0.85],
    ['liftBypass', 0.8],
    ['spread', 0.46],
    ['pushedTime', 2.5],
    ['slideTime', 0.56],
  ] as const)('ends %s on time', (field, duration) => {
    const { a, i, tick } = duel()
    i.crouch = field === 'slideTime'
    a[field] = duration
    expect(atDeadline(duration, tick, () => !!a[field])).toEqual([true, false, false])
  })

  it('unlocks zoom after taking damage', () => {
    const { a, i, tick } = duel()
    applyHit(a, 30)
    i.zoom = true
    expect(atDeadline(0.38, tick, () => a.zoom)).toEqual([false, true, true])
  })

  it('ends the broken shield effect', () => {
    const { a, tick } = duel()
    applyHit(a, 90)
    expect(atDeadline(0.65, tick, () => !!a.broken)).toEqual([true, false, false])
  })
})

it.each([
  ['light hit', 30, 3],
  ['heavy hit', 90, 5],
  ['health damage', 100, 10],
] as const)('starts recovery after %s at the end of the delay', (_, amount, seconds) => {
  const { b, tick } = duel()
  applyHit(b, amount)
  const ready = () => (amount > 90 ? healing(b) : charging(b))
  expect(atDeadline(seconds, tick, ready)).toEqual([false, true, true])
})

it.each([8, 9, 10])('checks melee contact %i ticks after the swing starts', (ticks) => {
  const { b, i, tick } = duel('pulse', 2)
  i.melee = true
  tick(ticks + 1)
  expect(b.shield).toBe(ticks < 9 ? 90 : 12)
})

it.each([17, 18, 19])('checks a single buffered tap %i ticks after throwing a grenade', (ticks) => {
  const { a, i, tick } = duel()
  i.grenade = true
  tick(ticks)
  i.fireTap = true
  tick(12)
  expect(a.slots[0].ammo).toBe(ticks < 18 ? 24 : 23)
})
