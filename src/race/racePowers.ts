import { course } from './tracks/registry.ts'
import { cards, type Power } from './powerDeck.ts'
import type { Driver, Race } from './simulation.ts'

export const starTime = 4
export const cometTime = 5
export const peelLife = 9
export const maxPeels = 32
export const maxOrbs = 64
export const orbKinds = ['Tracker', 'Crown', 'Echo', 'Skipper', 'Bloom', 'Mine'] as const
export type Orb = {
  kind: (typeof orbKinds)[number]
  owner: number
  target: number
  d: number
  x: number
  side: number
  age: number
}
export type Cast = { p: Driver; move: Power }
export function protectedDriver(p: Driver) {
  return !!(p.safe || p.finish || p.fall || p.bubble || p.star || p.ghost || p.comet)
}
export function tell(p: Driver, text: string, time = 0.85) {
  p.notice = text
  p.show = time
}
export function boost(p: Driver, duration: number, label: string) {
  p.boost = Math.max(p.boost, duration)
  tell(p, label)
}
export function loseCoins(p: Driver) {
  p.coins = 0
  p.coinKick = 0
}

export function impact(p: Driver, attacker: Driver, damage: number, notice = 'Shield down') {
  if (protectedDriver(p)) return
  p.shield = Math.max(0, p.shield - damage)
  p.hit = 1
  attacker.hits++
  if (p.shield > 0) return
  loseCoins(p)
  p.stun = 0.74
  p.speed *= 0.47
  p.safe = 3.25
  p.boost = p.charge = p.drift = 0
  attacker.kos++
  if (!attacker.finish) boost(attacker, 0.65, 'Spun out ' + p.name)
  tell(p, notice)
}
function aheadOf(p: Driver, state: Race) {
  return state.drivers.filter((q) => q.d > p.d && !q.finish && !q.fall).sort((a, b) => a.d - b.d)
}
function launch(p: Driver, state: Race, kind: Orb['kind'], side = 0, target = -1) {
  if (state.orbs.length >= maxOrbs) state.orbs.shift()
  state.orbs.push({ kind, owner: p.id, d: p.d + 2, x: p.x, side, target, age: 0 })
}
function peel(p: Driver, state: Race, offset: number) {
  if (state.peels.length >= maxPeels) state.peels.shift()
  state.peels.push({
    owner: p.id,
    d: p.d - 4,
    x: Math.max(-11, Math.min(11, p.x + offset)),
    life: peelLife,
  })
}

// Apply self effects first. Resolve effects on rivals only after all inputs for this tick.
export function activate(p: Driver, move: Power, state: Race, armor: number, casts: Cast[]) {
  tell(p, cards[move][0])
  switch (move) {
    case 'Surge': {
      boost(p, 2.4, 'Surge')
      break
    }
    case 'Aegis': {
      p.bubble = 4.2
      p.shield = armor
      tell(p, 'Aegis online')
      break
    }
    case 'Star': {
      p.star = starTime
      p.shock = p.ink = 0
      boost(p, starTime, 'Star rush')
      break
    }
    case 'Comet': {
      const lead = Math.max(...state.drivers.map((q) => q.d))
      p.comet = Math.min(cometTime, 2.8 + (lead - p.d) / 110)
      p.shock = p.ink = p.drift = p.charge = p.vy = 0
      p.gliding = p.trick = false
      p.trickSide = p.hop = 0
      break
    }
    case 'Ghost': {
      p.ghost = 3
      casts.push({ p, move })
      break
    }
    case 'Nova': {
      p.wave = 0.62
      casts.push({ p, move })
      break
    }
    case 'Storm':
    case 'Ink': {
      casts.push({ p, move })
      break
    }
    case 'Chomp': {
      p.chomp = 4
      break
    }
    case 'Fever': {
      p.fever = 5
      break
    }
    case 'Trio': {
      p.trio = 3.6
      break
    }
    case 'Orbit': {
      p.orbit = 5.6
      break
    }
    case 'Vault': {
      p.vy = 12
      boost(p, 1.15, 'Vault')
      break
    }
    case 'Banana':
    case 'Bunch': {
      peel(p, state, 0)
      if (move === 'Bunch') {
        peel(p, state, -3.6)
        peel(p, state, 3.6)
      }
      break
    }
    case 'Skipper':
    case 'Volley': {
      launch(p, state, 'Skipper', p.steer * 19)
      if (move === 'Volley') {
        launch(p, state, 'Skipper', -13)
        launch(p, state, 'Skipper', 13)
      }
      break
    }
    case 'Bloom': {
      for (let i = -2; i <= 2; i++) launch(p, state, 'Bloom', i * 6)
      break
    }
    case 'Mine':
    case 'Echo': {
      launch(p, state, move)
      break
    }
    case 'Crown':
    case 'Tracker':
    case 'Swarm': {
      const targets = aheadOf(p, state)
      const leader = targets.at(-1)
      if (!leader) {
        boost(p, 1.15, 'Clear road')
        break
      }
      if (move === 'Crown') launch(p, state, 'Crown', 0, leader.id)
      else
        for (let i = 0; i < (move === 'Swarm' ? 3 : 1); i++)
          launch(p, state, 'Tracker', 0, targets[i % targets.length].id)
      break
    }
  }
}

const sequence: Power[] = [
  'Surge',
  'Banana',
  'Tracker',
  'Nova',
  'Skipper',
  'Bloom',
  'Aegis',
  'Star',
]
export function advancePowers(p: Driver, state: Race, armor: number, dt: number, casts: Cast[]) {
  if (p.stun || p.fall) return
  // Count down in fixed steps, including the first beat immediately on activation.
  for (const key of ['trio', 'fever', 'chomp', 'orbit'] as const) {
    if (!p[key]) continue
    const interval = key === 'trio' ? 1.2 : key === 'orbit' ? 0.7 : key === 'chomp' ? 0.8 : 0.5
    const before = Math.round(p[key] / dt)
    p[key] = Math.max(0, (before - 1) * dt)
    if (!before || before % Math.round(interval / dt)) continue
    if (key === 'orbit')
      activate(
        p,
        sequence[sequence.length - before / Math.round(interval / dt)],
        state,
        armor,
        casts,
      )
    else if (key === 'chomp') {
      casts.push({ p, move: 'Chomp' })
      p.boost = Math.max(p.boost, 0.42)
    } else {
      p.boost = Math.max(p.boost, key === 'trio' ? 0.94 : 0.54)
      p.speed = Math.max(p.speed, Math.min(72, p.speed + (key === 'trio' ? 13 : 5)))
    }
  }
}

export function resolvePowers(state: Race, casts: Cast[]) {
  const { gap } = course(state.track)
  for (const { p, move } of casts) {
    if (move === 'Nova') {
      state.orbs = state.orbs.filter((o) => o.owner === p.id || Math.abs(gap(p.d, o.d)) > 28)
      state.peels = state.peels.filter((o) => Math.abs(gap(p.d, o.d)) > 28)
      state.bolts = state.bolts.filter((o) => o.owner === p.id || Math.abs(gap(p.d, o.d)) > 28)
    }
    if (move === 'Ghost') {
      const victim = aheadOf(p, state).find((q) => q.power && !protectedDriver(q))
      // Don't overwrite an item already rolling into the second slot.
      if (victim && !p.reserve && !p.doubleRoll && !(p.power && p.roll)) {
        const stolen = victim.reserve || victim.power
        if (victim.reserve) victim.reserve = ''
        else victim.power = ''
        if (p.power) p.reserve = stolen
        else p.power = stolen
        tell(victim, 'Ghost theft')
        tell(p, 'Stole ' + stolen)
      } else boost(p, 1.5, 'Phase dash')
      continue
    }
    for (const q of state.drivers) {
      if (q === p || protectedDriver(q)) continue
      const d = gap(p.d, q.d)
      if (move === 'Nova' && Math.hypot(d, p.x - q.x) < 28) impact(q, p, 68)
      if (move === 'Chomp' && d > 0 && d < 12 && Math.abs(p.x - q.x) < 4) impact(q, p, 70, 'Chomp')
      if (move === 'Ink' && q.d > p.d) {
        q.ink = 3.4
        tell(q, 'Ink splash')
      }
      if (move === 'Storm') {
        q.shock = q.d > p.d ? 3.2 : 1.6
        q.speed *= 0.72
        q.boost = 0
        tell(q, 'Storm')
      }
    }
  }
}

export function incomingCrown(state: Race, p: Driver) {
  return state.orbs.some(
    (o) => o.kind === 'Crown' && o.target === p.id && Math.abs(o.d - p.d) < 170,
  )
}

const trackerSpeed = 105
const trackerLife = 4

export function incomingPower(state: Race, p: Driver) {
  if (protectedDriver(p)) return ''
  if (incomingCrown(state, p)) return 'Crown'
  const closingSpeed = Math.max(1, trackerSpeed - p.speed)
  for (const o of state.orbs) {
    if (o.kind !== 'Tracker' || o.target !== p.id) continue
    const eta = (p.d - o.d) / closingSpeed
    if (eta <= Math.min(1.24, trackerLife - o.age)) return 'Tracker'
  }
  return ''
}

function interceptTracker(o: Orb, state: Race) {
  const { gap } = course(state.track)
  // A peel occupies a lane on every lap. One peel absorbs one seeker.
  const index = state.peels.findIndex(
    (peel) => Math.abs(peel.x - o.x) < 1.9 && Math.abs(gap(peel.d, o.d)) < 1.6,
  )
  if (index === -1) return false
  const [peel] = state.peels.splice(index, 1)
  const defender = state.drivers[peel.owner]
  if (!defender.finish && !defender.fall) tell(defender, 'Tracker blocked')
  return true
}

function moveOrb(o: Orb, state: Race, dt: number) {
  const { gap, widthAt } = course(state.track)
  const owner = state.drivers[o.owner]
  o.age += dt
  if (o.kind === 'Crown' || o.kind === 'Tracker') {
    const crown = o.kind === 'Crown'
    const target = state.drivers[o.target]
    if (target.finish || target.fall) return false
    const distance = target.d - o.d
    o.d += Math.min(distance, (crown ? 235 : trackerSpeed) * dt)
    o.x += Math.max(-1, Math.min(1, target.x - o.x))
    if (!crown && interceptTracker(o, state)) return false
    if (o.d >= target.d && Math.abs(target.x - o.x) < 2) {
      // The crown circles overhead before diving. Even a close launch is counterable.
      if (crown && o.age < 1.35) return true
      if (crown || target.air < 2)
        impact(target, owner, target.shield, crown ? 'Crown strike' : 'Tracked')
      return false
    }
    return o.age < (crown ? 12 : trackerLife)
  }
  if (o.kind === 'Mine') {
    o.d += Math.max(0, 100 - 75 * o.age) * dt
    if (
      o.age < 1.32 &&
      !state.drivers.some(
        (q) => q !== owner && !q.finish && !q.fall && Math.hypot(gap(o.d, q.d), o.x - q.x) < 4,
      )
    )
      return true
    if (o.age - dt < 1.32) {
      for (const q of state.drivers) {
        if (q !== owner && Math.hypot(gap(o.d, q.d), o.x - q.x) < 14)
          impact(q, owner, q.shield, 'Mine blast')
      }
      o.age = 1.34
    }
    return o.age < 1.65
  }
  const returning = o.kind === 'Echo' && o.age > 0.85
  if (returning) {
    o.d -= 94 * dt
    o.x += (owner.x - o.x) * 0.14
    if (o.d <= owner.d) return false
  } else {
    o.d += 112 * dt
    o.x += o.side * dt
    if (Math.abs(o.x) > widthAt(o.d) - 1) o.side = -Math.sign(o.x) * Math.abs(o.side)
  }
  for (const q of state.drivers) {
    if (
      q === owner ||
      q.finish ||
      q.fall ||
      q.air > 2 ||
      Math.abs(gap(o.d, q.d)) > 2.3 ||
      Math.abs(q.x - o.x) > 2
    )
      continue
    const flame = o.kind === 'Bloom'
    if (flame && !protectedDriver(q)) q.speed *= 0.77
    impact(q, owner, flame ? 34 : q.shield, o.kind + ' hit')
    if (o.kind !== 'Echo') return false
  }
  return o.age < (o.kind === 'Bloom' ? 1.1 : 2.6)
}

export function updateOrbs(state: Race, dt: number) {
  for (let i = state.orbs.length - 1; i >= 0; i--) {
    if (!moveOrb(state.orbs[i], state, dt)) state.orbs.splice(i, 1)
  }
}
