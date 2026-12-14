import { describe, expect, it } from 'vitest'
import { Game, pt } from '../src/game'
import { rescueId } from '../src/encounters'
import { gates, sling, type Core } from '../src/starfall'
import { maxShield } from '../src/vitals'

function boarding(stage: number, core?: Core) {
  const game = new Game({
    players: 4,
    mode: 0,
    level: 1,
    skin: 5,
    name: 'Pip',
    map: -1,
    room: '',
    online: false,
    campaign: { mission: rescueId, stage, core },
  })
  const s = game.state,
    c = s.campaign!,
    hero = s.players[0],
    control = game.inputs[0]
  const step = (frames = 1) => {
    for (let i = 0; i < frames; i++) game.step(1 / 60)
  }
  return { game, s, c, hero, control, step }
}

describe('Starfall boarding actions', () => {
  it('lets a forward dash take out the first scout and earn a quick second dash', () => {
    const { hero, control, step, c } = boarding(0)
    control.dash = true
    control.forward = 1
    step()
    control.dash = false
    step(21)
    expect(hero.kos).toBeGreaterThan(0)
    expect(c.reward?.text).toBe('Dash hit')
    expect(hero.dash).toBeLessThan(0.3)
    expect(hero.p.z).toBeLessThan(81)
  })
  it('reflects a plasma bolt toward the speaker, once', () => {
    const { hero, control, step, c, s } = boarding(0)
    const p = pt(0, 1.3, 85.6)
    c.bolts.push({ owner: 1, p, start: s.players[1].p, v: pt(0, 0, 14), kind: 'skitter', life: 2 })
    hero.immune = 0
    control.dash = true
    step(5)
    expect(hero.shield).toBe(maxShield)
    expect(hero.kos).toBe(1)
    expect(c.bolts).toHaveLength(0)
    expect(c.reward?.text).toBe('Plasma parry')
  })
  it.each(gates)('chooses $core by route and carries it into the next checkpoint', (g) => {
    const { hero, control, step, c } = boarding(1)
    control.forward = 1
    step(62)
    expect(c.core).toBeUndefined()
    hero.p = pt(g.x, 0, 51)
    step(13)
    expect(c.core).toBe(g.core)
    hero.p = pt(5, 0, 31)
    step(15)
    expect(c.stage).toBe(2)
    expect(c.core).toBe(g.core)
    hero.dead = 0.01
    step()
    expect(c.core).toBe(g.core)
    expect(c.reward).toBeUndefined()
  })
  it.each(['arc', 'guard'] as const)('applies %s on a hit after loading a save', (core) => {
    const { hero, control, step, s } = boarding(2, core)
    hero.p = pt(0, 0, 25)
    hero.shield = 40
    hero.sinceHit = 0
    control.yaw = 0
    control.dash = true
    const [one, two] = [s.players[2], s.players[3]]
    one.p = pt(0, 0, 23)
    two.p = pt(4, 0, 23)
    step()
    expect(one.dead).toBeGreaterThan(0)
    expect(two.dead > 0).toBe(core === 'arc')
    expect(hero.shield).toBe(core === 'guard' ? 78 : 40)
  })
  it('discharges each relay only once, without reaching distant targets', () => {
    const { s, c, step } = boarding(2)
    const near = s.players[1]
    near.p = pt(5, 2.4, 18)
    const hidden = s.players[2]
    hidden.p = pt(7.5, 0, 25.9)
    c.relays[1] = 0
    step(5)
    expect(near.life + near.shield).toBe(50)
    expect(hidden.life).toBe(48)
  })
  it('carries a pilot through the gap on one boost and refills shields', () => {
    const { hero, c, step } = boarding(3)
    hero.p = pt(sling.x, 3.8, sling.z)
    hero.shield = 5
    step(28)
    expect(c.launched).toBe(true)
    expect(hero.shield).toBe(maxShield)
    expect(hero.p.z).toBeLessThan(-20)
  })
  it('turns the security pulse back on its source', () => {
    const { s, c, hero, step, control } = boarding(4)
    const titan = s.players.find((p) => p.species === 'titan')!
    titan.shield = 0
    hero.immune = 0
    c.pulse = { source: { ...titan.p }, age: 1.41, passed: false }
    control.yaw = Math.atan2(titan.p.x - hero.p.x, hero.p.z - titan.p.z)
    control.dash = true
    step(2)
    expect(hero.shield).toBe(maxShield)
    expect(titan.life).toBe(270)
    expect(c.pulse?.passed).toBe(true)
  })
  it.each([true, false])(
    'locks the strike to the deck and hits anyone still there (dodge %s)',
    (move) => {
      const { s, c, hero, step } = boarding(5)
      hero.p = pt(0, 0, -66)
      for (const a of s.players.slice(1)) a.dead = 2
      step(265)
      expect(c.strike).toBeDefined()
      const { center, until } = c.strike!
      const boss = s.players.find((p) => p.species === 'titan')!
      boss.p = { ...center }
      if (move) hero.p = pt(8, 0, -66)
      for (const a of s.players.slice(1)) a.cool = 10
      while (c.roomTime < until) step()
      step()
      expect(hero.shield).toBe(move ? 90 : 65)
      expect(boss.life + boss.shield).toBe(365)
      expect(c.strike).toBeUndefined()
      expect(c.pulse).toBeUndefined()
    },
  )
})
