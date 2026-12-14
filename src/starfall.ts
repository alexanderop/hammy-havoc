import {
  add,
  len,
  pt,
  sub,
  trace,
  type Block,
  type Pilot,
  type Point,
  type Shot,
  type State,
} from './arena.ts'
import type { CampaignState } from './campaign.ts'
import type { Combat } from './combat.ts'
import { dropTime, relays } from './shipLayout.ts'
import { maxShield } from './vitals.ts'

export type Core = 'arc' | 'guard'
export const gates = [
  { core: 'arc', x: -5.7, y: 1.65, z: 49.8, color: '#ffc14c' },
  { core: 'guard', x: 5.7, y: 1.65, z: 49.8, color: '#54ffdf' },
] as const
export const sling = pt(-1.1, 4.65, -14.5)
export const strikeRadius = 4.6
export const lockTime = 1.65
export type Strike = { center: Point; until: number }
export const rushing = (p: Pilot) => p.dash > 1.91
const center = (p: Pilot) => add(p.p, pt(0, p.species === 'titan' ? 1.95 : 1.08))

// Only the ship has powered dashes. Recreate this controller on checkpoint
// entry to discard hit lists, timed strikes and other per-encounter state.
export class Starfall {
  private contacts = new Set<number>()
  private discharged = new Set<number>()
  private nextLock = dropTime + 0.6
  private refund = false
  private wasDashing = false
  private c: CampaignState
  constructor(
    private state: State,
    private blocks: Block[],
    private combat: Combat,
  ) {
    this.c = state.campaign!
  }
  private cue(text: string) {
    this.c.reward = { text, until: this.c.elapsed + 1.3 }
  }
  private clear(from: Point, to: Point) {
    const delta = sub(to, from),
      d = len(delta)
    return d < 0.01 || trace(from, add(pt(), delta, 1 / d), this.blocks, d) >= d - 0.02
  }
  private zap(from: Point, enemy: Pilot, amount: number) {
    const event: Shot = {
      kind: 'jelly',
      extra: true,
      arc: true,
      start: from,
      end: center(enemy),
      id: 0,
      hit: -1,
      ko: false,
    }
    this.combat.damage(this.state.players[0], enemy, amount, event)
    this.combat.shots.push(event)
    enemy.charge = 0
    enemy.cool = Math.max(enemy.cool, 0.65)
  }
  private reward(hero: Pilot, label: string) {
    this.refund = true
    if (this.c.core === 'guard') {
      hero.shield = Math.min(maxShield, hero.shield + 38)
      hero.broken = 0
    }
    this.cue(label)
  }
  private rush(hero: Pilot) {
    const active = rushing(hero)
    if (!active) {
      // Wait until movement has finished before shortening the cooldown.
      if (this.refund) hero.dash = 0.26
      this.refund = this.wasDashing = false
      return
    }
    if (!this.wasDashing) this.contacts.clear()
    this.wasDashing = true
    const here = center(hero)
    for (const a of this.state.players) {
      if (!a.species || a.dead || this.contacts.has(a.id)) continue
      const at = center(a)
      if (len(sub(here, at)) > 2.45 || !this.clear(here, at)) continue
      this.contacts.add(a.id)
      this.zap(here, a, 64)
      this.reward(hero, 'Dash hit')
      if (this.c.core !== 'arc') continue
      const next = this.state.players
        .filter(
          (p) =>
            p.species &&
            !p.dead &&
            !this.contacts.has(p.id) &&
            len(sub(center(p), at)) < 8 &&
            this.clear(at, center(p)),
        )
        .sort((a, b) => len(sub(a.p, at)) - len(sub(b.p, at)))[0]
      if (next) {
        this.zap(at, next, 50)
        this.cue('Chain lightning')
      }
    }
    this.c.bolts = this.c.bolts.filter((b) => {
      if (len(sub(here, b.p)) > 2.35 || !this.clear(here, b.p)) return true
      const source = this.state.players[b.owner]
      if (source && !source.dead && this.clear(b.p, center(source))) this.zap(b.p, source, 56)
      this.reward(hero, 'Plasma parry')
      return false
    })
  }
  parry(titan: Pilot) {
    const hero = this.state.players[0]
    if (!rushing(hero)) return false
    this.zap(center(hero), titan, 120)
    this.reward(hero, 'Pulse reversed')
    return true
  }
  private bombard(hero: Pilot) {
    const c = this.c
    const boss = this.state.players.find((p) => p.species === 'titan' && !p.dead)
    if (!boss) {
      c.strike = undefined
      return
    }
    if (!c.strike && c.roomTime >= this.nextLock && hero.p.z < -60) {
      c.strike = { center: pt(hero.p.x, 0, hero.p.z), until: c.roomTime + lockTime }
      this.nextLock = c.roomTime + (boss.life < 195 ? 3.7 : 5.2)
    }
    if (!c.strike || c.roomTime < c.strike.until) return
    const at = c.strike.center
    c.strike = undefined
    const blast: Shot = {
      strike: true,
      kind: 'pop',
      start: add(at, pt(0, 14)),
      end: add(at, pt(0, 0.35)),
      id: boss.id,
      hit: -1,
      ko: false,
    }
    for (const a of this.state.players) {
      if (a.dead || Math.hypot(a.p.x - at.x, a.p.z - at.z) > strikeRadius) continue
      if (a === hero) {
        if (!hero.immune) this.combat.damage(boss, hero, 25, blast)
      } else {
        this.zap(blast.start, a, 145)
        this.cue(a === boss ? 'Titan caught in strike' : 'Strike redirected')
      }
    }
    this.combat.shots.push(blast)
  }
  update() {
    const c = this.c,
      hero = this.state.players[0]
    if (hero.dead) return
    if (c.stage === 1 && !c.core && hero.p.z <= gates[0].z) {
      c.core = hero.p.x < 0 ? 'arc' : 'guard'
      this.cue(c.core === 'arc' ? 'Arc online' : 'Guard online')
    }
    this.rush(hero)
    if (c.stage === 2) {
      c.relays.forEach((hp, i) => {
        if (hp || this.discharged.has(i)) return
        this.discharged.add(i)
        const origin = relays[i]
        // The relay casing is solid. Start each arc just outside its face.
        for (const a of this.state.players) {
          if (!a.species || a.dead) continue
          const d = sub(center(a), origin)
          if (len(d) > 8.5) continue
          const edge = add(
            origin,
            d,
            Math.min(1, 1.3 / Math.max(0.01, Math.abs(d.x), Math.abs(d.z))),
          )
          if (this.clear(edge, center(a))) this.zap(edge, a, 60)
        }
        this.cue('Relay overload')
      })
    }
    if (
      c.stage === 3 &&
      !c.launched &&
      Math.abs(hero.p.z - sling.z) < 0.6 &&
      Math.hypot(hero.p.x - sling.x, hero.p.y + 1 - sling.y) < 3.15
    ) {
      c.launched = true
      hero.shield = maxShield
      hero.broken = 0
      hero.dash = 2.2
      hero.v = pt(9, 0, -31)
      hero.warp = 0.55
      this.cue('Slingshot · Shield full')
    }
    if (c.stage === 5) this.bombard(hero)
  }
}
