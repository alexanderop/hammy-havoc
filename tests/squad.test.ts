import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { Game, pilot, pt } from '../src/game'
import { rescueId } from '../src/encounters'
import { AlienGait } from '../src/alienGait'
import { AlienCalls, alienLines, voicePosition } from '../src/alienCalls'

function aboard(stage = 0) {
  const game = new Game({
    players: 4,
    mode: 0,
    level: 1,
    skin: 5,
    name: 'Pip',
    map: -1,
    room: '',
    online: false,
    campaign: { mission: rescueId, stage },
  })
  const s = game.state
  const frames = (n: number) => {
    for (let j = 0; j < n; j++) game.step(1 / 60)
  }
  return { s, frames, hero: s.players[0], bug: s.players[1] }
}

describe('squad movement', () => {
  it('turns to reacquire the player before charging', () => {
    const { hero, bug, frames } = aboard()
    hero.p = pt(-1, 0, 71)
    const start = bug.yaw
    bug.cool = 0
    frames(1)
    expect(Math.abs(bug.yaw - start)).toBeLessThan(0.14)
    expect(bug.charge).toBe(0)
    frames(31)
    expect(bug.charge).toBeGreaterThan(0)
  })
  it('breaks formation on a leader loss and regroups without a permanent fear loop', () => {
    const { s, frames, bug } = aboard()
    frames(20)
    s.players[3].dead = 2
    frames(20)
    expect(bug.intent).toBe('panic')
    expect(bug.v.z).toBeLessThan(-1)
    expect(bug.charge).toBe(0)
    frames(112)
    expect(bug.intent).not.toBe('panic')
  })
  it('evades an approaching orb without the player speed burst', () => {
    const { s, bug, frames } = aboard()
    s.orbs.push({
      id: 9,
      owner: 0,
      kind: 'pop',
      p: pt(bug.p.x + 2, 1.3, bug.p.z),
      v: pt(),
      time: 1,
      attached: -1,
    })
    frames(6)
    expect(bug.intent).toBe('evade')
    expect(bug.v.x).toBeLessThan(-1)
    expect(bug.dash).toBe(0)
  })
  it('telegraphs off-angle bounds one at a time and waits for landing to fire', () => {
    const { s, frames } = aboard()
    const starts = new Map<number, number>()
    let landed = false
    let arcHeight = 0
    for (let n = 0; n < 170; n++) {
      frames(1)
      const moving = s.players.filter((p) => p.intent === 'bound' || p.intent === 'coil')
      expect(moving.length).toBeLessThanOrEqual(1)
      const mover = moving[0]
      if (!mover) continue
      expect(mover.charge).toBe(0)
      if (mover.intent === 'coil') {
        if (!starts.has(mover.id)) starts.set(mover.id, mover.p.x)
        continue
      }
      expect(starts.has(mover.id)).toBe(true)
      arcHeight = Math.max(arcHeight, mover.p.y)
      if (mover.p.y === 0 && Math.abs(starts.get(mover.id)! - mover.p.x) > 1) landed = true
    }
    expect(arcHeight).toBeGreaterThan(0.5)
    expect(landed).toBe(true)
  })
  it('allows a hit to interrupt the crouch before the Skitter leaves the deck', () => {
    const { s, frames } = aboard()
    for (let n = 0; n < 140 && !s.players.some((p) => p.intent === 'coil'); n++) frames(1)
    const winding = s.players.find((p) => p.intent === 'coil')!
    winding.life -= 20
    frames(19)
    expect(winding.p.y).toBe(0)
    expect(winding.intent).toBe('evade')
  })
  it('hands off the low pass between fliers while their escorts climb', () => {
    const { s, frames } = aboard(3)
    const divers = new Set<number>()
    let split = 0
    for (let n = 0; n < 238; n++) {
      frames(1)
      const active = s.players.filter((p) => p.intent === 'swoop')
      expect(active.length).toBeLessThanOrEqual(1)
      if (active.length === 0) continue
      divers.add(active[0].id)
      const high = s.players.filter((p) => p.intent === 'veer')
      for (const wing of high) split = Math.max(split, wing.p.y - active[0].p.y)
    }
    expect(divers.size).toBeGreaterThan(1)
    expect(split).toBeGreaterThan(2)
  })
  it('banks between passes without hard switches in vertical speed', () => {
    const { s, frames } = aboard(3)
    const w = s.players[1]
    const actions = new Set()
    for (let f = 0; f < 250; f++) {
      const before = w.v.y
      frames(1)
      expect(Math.abs(w.v.y - before)).toBeLessThan(0.4)
      actions.add(w.intent)
    }
    expect(actions.has('swoop')).toBe(true)
    expect(actions.has('veer')).toBe(true)
  })
  it('keeps feet unplanted until landing even when interrupted in midair', () => {
    const gait = new AlienGait(false)
    const p = pilot(1, 0, 'Scout', true)
    p.v.x = 5
    p.intent = 'bound'
    p.v.y = 3
    gait.update(p, 1 / 30)
    p.intent = 'evade'
    p.v.y = -5
    gait.update(p, 1 / 30)
    expect(gait.foot(p, 0, 0.4, 0.1)).toEqual({ x: 0.4, z: 0.1, lift: 0, impact: false })
    p.v.y = 0
    gait.update(p, 1 / 30)
    expect(gait.landed).toBe(true)
    gait.update(p, 1 / 30)
    expect(gait.landed).toBe(false)
  })
  it.each([true, false])(
    'keeps a stance foot at its plant point while the body advances (heavy %s)',
    (heavy) => {
      const g = new AlienGait(heavy)
      const p = pilot(1, 0, 'Test', true)
      p.yaw = 0
      p.v.z = -3
      g.update(p, 0.05)
      const start = p.p.z + g.foot(p, 1, 0.32, 0).z * (heavy ? 1.77 : 1)
      for (let i = 0; i < 6; i++) {
        p.p.z -= 0.05
        g.update(p, 1 / 60)
        expect(p.p.z + g.foot(p, 1, 0.32, 0).z * (heavy ? 1.77 : 1)).toBeCloseTo(start)
      }
    },
  )
})
describe('alien chatter', () => {
  it('bundles a local clip for every caption', () => {
    for (const id of Object.keys(alienLines))
      expect(
        readFileSync(new URL('../public/aliens/' + id + '.mp3', import.meta.url)).length,
      ).toBeGreaterThan(4000)
  })
  it('waits for the radio, chooses a nearby speaker and respects cooldowns', () => {
    const { s, frames, bug } = aboard()
    const director = new AlienCalls()
    frames(30)
    expect(director.choose(s, 500, true)).toBeUndefined()
    const intro = director.choose(s, 800, false)!
    expect(intro.speaker).toBe(bug)
    expect(intro.pan).toBeLessThan(0)
    expect(voicePosition(bug, { ...s.players[0], yaw: Math.PI }).pan).toBeGreaterThan(0)
    expect(director.choose(s, 1000, false)).toBeUndefined()
    bug.dead = 2
    const other = director.choose(s, 5800, false)!
    expect(other.speaker).not.toBe(bug)
    expect(other.key).not.toBe(intro.key)
  })
  it('gives a Titan pulse priority over ordinary sightings', () => {
    const { s, frames } = aboard(4)
    const boss = s.players.find((p) => p.species === 'titan')!
    boss.shield = 0
    frames(18)
    const call = new AlienCalls().choose(s, 500, false)!
    expect(call.speaker).toBe(boss)
    expect(['t2', 't3']).toContain(call.key)
  })
})
