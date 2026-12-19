import type { Pilot, Shot, State } from './arena.ts'

// Stable IDs double as storage keys. Send only the counters over the wire.
export const medals = {
  first: ['First blood', 'Land the first KO of the round'],
  double: ['Double KO', 'Earn two KOs within five seconds'],
  triple: ['Triple KO', 'Chain three KOs within five seconds of each other'],
  spree: ['On a roll', 'Earn five KOs in one life'],
  revenge: ['Payback', 'KO the last rival who knocked you out'],
  shutdown: ['Shutdown', 'End a streak of five or more'],
  airborne: ['Airborne', 'Earn a KO while jetting'],
  clutch: ['Last stand', 'Earn a KO with 15 health or less'],
  grave: ['Parting gift', 'Earn a KO while waiting to respawn'],
  driver: ['Wheelman', 'Drive while a crewmate earns a KO'],
  assist: ['Wingmate', 'Help a teammate earn a KO within six seconds'],
  capture: ['Flag runner', 'Bring home a flag'],
  critical: ['Dead center', 'Finish a rival with a critical hit'],
  noscope: ['No scope', 'Land an unscoped Comet KO'],
  long: ['Long shot', 'Finish a rival from 40 metres with a rifle'],
  stick: ['Stick', 'Finish a rival with an attached Sticky'],
  sky: ['Sky strike', 'Land an airborne critical KO'],
  quick: ['Quickdraw', 'Finish a rival within one second of switching weapons'],
  reversal: ['Reversal', 'Return fire for a KO with a broken shield'],
} as const
export type Medal = keyof typeof medals
// SAFETY: the literal above contains only these own enumerable string keys.
export const medalIds = Object.keys(medals) as Medal[]
export function newReport() {
  return {
    deaths: 0,
    assists: 0,
    dealt: 0,
    taken: 0,
    streak: 0,
    best: 0,
    shots: 0,
    hits: 0,
    awards: medalIds.map(() => 0),
  }
}
export type Report = ReturnType<typeof newReport>
export function award(p: Pilot, medal: Medal) {
  p.report.awards[medalIds.indexOf(medal)]++
}
export function earned(report: Report) {
  return medalIds.filter((_, index) => report.awards[index] > 0)
}
export function accuracy(r: Report) {
  return r.shots ? Math.round((100 * r.hits) / r.shots) + '%' : '—'
}
export function ratio(p: Pilot) {
  return (p.kos / Math.max(1, p.report.deaths)).toFixed(2)
}
export const achievements = {
  debut: ['On the board', 'Complete a match'],
  victor: ['Champion', 'Win a match'],
  flawless: ['Flawless', 'Win with 3+ KOs and no deaths'],
  veteran: ['Veteran', 'Complete 10 matches'],
  century: ['Century', 'Reach 100 lifetime KOs'],
  support: ['Team player', 'Make three assists in one round'],
  ...medals,
} as const
export function unlocks(p: Pilot, won: boolean, matches: number, kos: number) {
  const ids: string[] = ['debut', ...earned(p.report)]
  if (won) ids.push('victor')
  if (won && p.kos >= 3 && !p.report.deaths) ids.push('flawless')
  if (matches >= 10) ids.push('veteran')
  if (kos >= 100) ids.push('century')
  if (p.report.assists >= 3) ids.push('support')
  return ids
}

// Keep attribution on the simulation side. Pilot identity survives a respawn,
// whereas replacing a bot with a new player must not transfer its assists.
export class CombatLog {
  private previous = new WeakMap<Pilot, Pilot>()
  private contributors = new WeakMap<Pilot, Map<Pilot, number>>()
  private first = true
  private elapsed = 0
  private draws = new WeakMap<Pilot, number>()
  drew(p: Pilot) {
    this.draws.set(p, this.elapsed)
  }
  advance(dt: number) {
    this.elapsed += dt
  }
  damage(victim: Pilot, attacker: Pilot | undefined, amount: number) {
    victim.report.taken += amount
    if (!attacker || attacker === victim) return
    attacker.report.dealt += amount
    const helpers = this.contributors.get(victim) ?? new Map<Pilot, number>()
    helpers.set(attacker, this.elapsed)
    this.contributors.set(victim, helpers)
  }
  knockout(s: State, victim: Pilot, attacker: Pilot | undefined, shot?: Shot) {
    const streak = victim.report.streak
    victim.report.streak = 0
    victim.report.deaths++
    const helpers = this.contributors.get(victim)
    this.contributors.delete(victim)
    this.previous.delete(victim)
    this.draws.delete(victim)
    if (!attacker || attacker === victim || !shot) return
    const p = attacker
    this.previous.set(victim, p)
    if (s.teamScores && !s.ball) s.teamScores[p.team]++
    if (this.first) award(p, 'first')
    this.first = false
    if (shot.chain === 2) award(p, 'double')
    if (shot.chain === 3) award(p, 'triple')
    if (shot.critical) award(p, 'critical')
    if (shot.stuck) award(p, 'stick')
    if (
      !shot.mount &&
      (shot.kind === 'sniper' || shot.kind === 'pulse' || shot.kind === 'striker')
    ) {
      if (shot.kind === 'sniper' && !p.zoom) award(p, 'noscope')
      if (Math.hypot(p.p.x - victim.p.x, p.p.z - victim.p.z) >= 40) award(p, 'long')
    }
    if (!p.dead) {
      if (shot.critical && (p.jet || Math.abs(p.v.y) > 1)) award(p, 'sky')
      if (
        shot.kind === p.slots[p.slot].kind &&
        !shot.mount &&
        this.elapsed - (this.draws.get(p) ?? -Infinity) <= 1
      )
        award(p, 'quick')
      if (!p.shield && this.elapsed - (this.contributors.get(p)?.get(victim) ?? -Infinity) < 3)
        award(p, 'reversal')
    }
    if (this.previous.get(p) === victim) {
      this.previous.delete(p)
      award(p, 'revenge')
    }
    if (streak >= 5) award(p, 'shutdown')
    if (p.dead) award(p, 'grave')
    else {
      p.report.streak++
      p.report.best = Math.max(p.report.best, p.report.streak)
      if (p.report.streak === 5) award(p, 'spree')
      if (p.jet) award(p, 'airborne')
      if (p.life <= 15) award(p, 'clutch')
    }
    for (const helper of s.players) {
      if (p === helper || p.team < 0 || helper.team !== p.team) continue
      const drove = p.ride >= 0 && helper.ride === p.ride && helper.seat === 'driver'
      const recent = helpers?.get(helper)
      if (drove) award(helper, 'driver')
      if (drove || (recent !== undefined && this.elapsed - recent <= 6)) {
        helper.report.assists++
        award(helper, 'assist')
      }
    }
  }
}
