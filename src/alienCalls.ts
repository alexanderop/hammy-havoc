import { len, sub, type Pilot, type State } from './arena.ts'
import { spatialMix } from './soundscape.ts'

export const alienLines = {
  s0: ["It's the furball!", 1500],
  s1: ['Hey! I found it!', 1900],
  s2: ['Hey! That was my good arm!', 2400],
  s3: ['Ow! That stings!', 2000],
  s4: ["It's gonna blow!", 1500],
  s5: ['Scatter!', 950],
  s6: ['The boss is toast!', 1250],
  s7: ['I quit! I quit!', 1500],
  s8: ['I lost the little pest!', 1700],
  s9: ["I'm going around!", 1300],
  s10: ['I am not in charge!', 2000],
  s11: ['Wait for me!', 1200],
  w0: ['I see you, little one.', 2200],
  w1: ['Eyes above.', 1400],
  w2: ['My veil is broken!', 1900],
  w3: ['You clipped my wing!', 2100],
  w4: ['Lost in the shadows?', 1700],
  w5: ['Switching sides.', 2350],
  w6: ['Catch me if you can!', 1550],
  w7: ['Look behind you.', 1300],
  t0: ['Face me, intruder!', 1600],
  t1: ['The little beast is mine!', 2150],
  t2: ['Feel the ground shake!', 2100],
  t3: ['Kneel!', 1000],
  t4: ["Now I'm angry!", 1450],
  t5: ['No more games!', 2100],
} as const
type Line = keyof typeof alienLines
export type AlienCall = {
  speaker: Pilot
  key: Line
  text: string
  until: number
  pan: number
  volume: number
}

// Decisions are sampled on the render clock. A short reaction never queues up
// behind a radio message or plays after its speaker has already gone down.
export class AlienCalls {
  private seen = new WeakSet<Pilot>()
  private last = new Map<Line, number>()
  private previous = new WeakMap<Pilot, Pilot['intent']>()
  private next = 0
  private lastSpeaker?: Pilot
  choose(s: State, now: number, blocked: boolean): AlienCall | undefined {
    const hero = s.players[0]
    if (!s.campaign || hero.dead || s.winner !== -1 || s.campaign.rescued) return
    let best: { speaker: Pilot; key: Line; score: number } | undefined
    const leaderLost = s.players.some((p) => p.species && p.species !== 'skitter' && p.dead)
    for (const a of s.players) {
      const kind = a.species
      if (!kind || a.dead) continue
      const changed = this.previous.get(a) !== a.intent
      this.previous.set(a, a.intent)
      if (blocked || !a.intent || now < this.next || s.campaign.roomTime < 0.2) continue
      const delta = sub(a.p, hero.p),
        distance = len(delta)
      if (distance > 32) continue
      const offer = (priority: number, ...choices: Line[]) => {
        const keys = choices.filter((key) => (this.last.get(key) ?? -Infinity) + 11_000 < now)
        if (keys.length === 0) return
        const score = priority - distance * 0.045 - (this.lastSpeaker === a ? 1.3 : 0)
        if (best && best.score >= score) return
        const key = keys[Math.floor(Math.random() * keys.length)]
        best = { speaker: a, key, score }
      }
      const first = !this.seen.has(a) && a.intent !== 'search'
      if (kind === 'skitter') {
        if (a.intent === 'panic') {
          if (leaderLost) offer(10, 's6', 's7', 's10')
          else offer(8, 's7', 's11')
        }
        if (
          a.intent === 'evade' &&
          s.orbs.some((o) => o.kind !== 'bloom' && o.kind !== 'flux' && len(sub(a.p, o.p)) < 6)
        )
          offer(11, 's4', 's5')
        if (a.sinceHit < 0.32) offer(7, 's2', 's3')
        if (first) offer(3, 's0', 's1')
        if (changed && a.intent === 'flank') offer(2, 's9')
        if (a.intent === 'search' && this.seen.has(a)) offer(2, 's8')
      } else if (kind === 'wraith') {
        if (a.broken) offer(9, 'w2')
        if (a.sinceHit < 0.32) offer(7, 'w3')
        if (first) offer(3, 'w0', 'w1')
        if (a.intent === 'search' && this.seen.has(a)) offer(2, 'w4')
        if (changed && a.intent === 'veer') offer(2, 'w5')
        if (changed && a.intent === 'swoop') offer(2, 'w6')
        if (
          delta.x * Math.sin(hero.yaw) - delta.z * Math.cos(hero.yaw) < -2 &&
          a.intent !== 'search'
        )
          offer(4, 'w7')
      } else {
        if (first) offer(5, 't0', 't1')
        if (a.intent === 'pulse' && a.charge < 0.5) offer(12, 't2', 't3')
        if (a.broken || a.sinceHit < 0.35) offer(8, 't4', 't5')
      }
    }
    if (!best) return
    const { speaker, key } = best
    const [text, duration] = alienLines[key]
    this.seen.add(speaker)
    this.lastSpeaker = speaker
    this.last.set(key, now)
    this.next = now + duration + 1400
    return { speaker, key, text, ...voicePosition(speaker, hero), until: now + duration }
  }
}

export function voicePosition(speaker: Pilot, hero: Pilot) {
  const { pan, volume } = spatialMix(
    speaker.p.x - hero.p.x,
    speaker.p.z - hero.p.z,
    hero.yaw,
    false,
  )
  return { pan, volume: 0.22 + volume * 2.35 }
}
