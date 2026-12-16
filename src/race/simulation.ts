import { cards, drawPower, type Power } from './powerDeck.ts'
import {
  activate,
  advancePowers,
  boost,
  impact,
  loseCoins,
  incomingCrown,
  protectedDriver,
  updateOrbs,
  resolvePowers,
  tell,
  type Cast,
  type Orb,
} from './racePowers.ts'
import { botLooks } from '../botLooks.ts'
import { bendAt, coins, exposed, gap, gates, length, pads, ramps, width } from './course.ts'

export const laps = 3
export const gridSize = 8
export const chassis = ['buggy', 'skimmer', 'interceptor'] as const
export const specs = {
  buggy: {
    name: 'Riptide',
    max: 50,
    acceleration: 26,
    grip: 1,
    armor: 120,
    description: 'Wide fenders · steady handling',
  },
  skimmer: {
    name: 'Manta',
    max: 51,
    acceleration: 33,
    grip: 1.15,
    armor: 88,
    description: 'Folding wheels · quick recovery',
  },
  interceptor: {
    name: 'Vortex',
    max: 54,
    acceleration: 23,
    grip: 0.91,
    armor: 96,
    description: 'High wing · top speed',
  },
}
export type Car = (typeof chassis)[number]
export const coinLimit = 10
export const coinKickTime = 0.32
export const coinRespawnTicks = 150
export const rollTime = 0.65
export { starTime, peelLife, maxPeels } from './racePowers.ts'
export type { Power } from './powerDeck.ts'

export function controls() {
  return { gas: false, brake: false, steer: 0, drift: false, fire: false, use: false }
}
export type Controls = ReturnType<typeof controls>
export type Entry = { name: string; skin: number; car: Car }
export function botEntry(i: number, skin = botLooks()[i]): Entry {
  return {
    car: chassis[(i + 1) % 3],
    skin,
    name: ['Fizz', 'Orbit', 'Pepper', 'Cosmo', 'Bubbles', 'Jet', 'Echo', 'Ziggy'][i],
  }
}
export function driver(id: number, entry: Entry = botEntry(id), bot = true) {
  // The host starts in the middle of the action. IDs stay stable in a room.
  const slot = [4, 3, 2, 5, 0, 7, 1, 6][id]
  return {
    ...entry,
    id,
    bot,
    d: -5 - 7 * Math.floor(slot / 2) - (slot % 2) * 2,
    x: slot % 2 ? 3.5 : -3.5,
    speed: 0,
    side: 0,
    steer: 0,
    drift: 0,
    charge: 0,
    boost: 0,
    air: 0,
    vy: 0,
    trick: false,
    driftHeld: false,
    stun: 0,
    fall: 0,
    shield: specs[entry.car].armor,
    safe: 0,
    bubble: 0,
    hit: 0,
    heat: 0,
    cool: 0,
    vent: 0,
    flash: 0,
    coins: 0,
    coinKick: 0,
    power: emptyPower(),
    reserve: emptyPower(),
    doubleRoll: false,
    roll: 0,
    star: 0,
    comet: 0,
    ink: 0,
    shock: 0,
    ghost: 0,
    chomp: 0,
    fever: 0,
    trio: 0,
    orbit: 0,
    used: false,
    wave: 0,
    notice: '',
    show: 0,
    kos: 0,
    hits: 0,
    finish: 0,
    lapTimes: new Array<number>(),
    lastLap: 0,
    draft: 0,
    launch: 0,
  }
}
function emptyPower(): Power | '' {
  return ''
}
export type Driver = ReturnType<typeof driver>
export type Bolt = {
  d: number
  x: number
  h: number
  vx: number
  vy: number
  owner: number
  life: number
}
type Peel = { owner: number; d: number; x: number; life: number }
export type Race = {
  time: number
  drivers: Driver[]
  bolts: Bolt[]
  peels: Peel[]
  orbs: Orb[]
  coinTimers: number[]
  level: number
}
export function race(level = 1, hostSkin = 0): Race {
  const skins = botLooks(hostSkin)
  return {
    time: -3.2,
    drivers: Array.from({ length: gridSize }, (_, i) => driver(i, botEntry(i, skins[i]))),
    bolts: [],
    peels: [],
    orbs: [],
    coinTimers: coins.map(() => 0),
    level,
  }
}
export function standings(state: Race) {
  return [...state.drivers].sort((a, b) =>
    a.finish && b.finish ? a.finish - b.finish : b.d - a.d || a.id - b.id,
  )
}
export function lap(p: Driver) {
  return Math.min(laps, 1 + p.lapTimes.length)
}
export function clock(t: number) {
  const n = Math.max(0, Math.floor(t * 100))
  return (
    Math.floor(n / 6000) +
    ':' +
    String(Math.floor(n / 100) % 60).padStart(2, '0') +
    '.' +
    String(n % 100).padStart(2, '0')
  )
}
function clamp(x: number, limit: number) {
  return Math.max(-limit, Math.min(x, limit))
}
export function tier(p: Driver) {
  return p.charge >= 1.55 ? 2 : p.charge >= 0.62 ? 1 : 0
}
// Compare crossing times within the tick so a lower seat number can't steal a coin.
function collectCoins(state: Race, starts: number[]) {
  for (const [i, coin] of coins.entries()) {
    if (state.coinTimers[i] > 0) {
      state.coinTimers[i]--
      continue
    }
    let winner: Driver | undefined
    let first = Infinity
    for (const p of state.drivers) {
      if (p.stun || p.fall || p.finish || p.air > 2 || Math.abs(p.x - coin.x) > 2) continue
      const travel = p.d - starts[p.id]
      const distance = gap(starts[p.id], coin.d)
      if (distance <= 0 || distance > travel || distance / travel >= first) continue
      first = distance / travel
      winner = p
    }
    if (winner) {
      winner.coins = Math.min(coinLimit, winner.coins + 1)
      winner.coinKick = coinKickTime
      state.coinTimers[i] = coinRespawnTicks
    }
  }
}

function updatePeels(state: Race) {
  for (let i = state.peels.length - 1; i >= 0; i--) {
    const peel = state.peels[i]
    peel.life -= tick
    if (peel.life > 0) {
      const victim = state.drivers.find(
        (q) =>
          q.id !== peel.owner &&
          !q.finish &&
          !q.fall &&
          q.air < 1 &&
          Math.abs(gap(peel.d, q.d)) < 2.2 &&
          Math.abs(peel.x - q.x) < 1.95,
      )
      if (!victim) continue
      impact(victim, state.drivers[peel.owner], victim.shield, 'Banana slip')
    }
    state.peels.splice(i, 1)
  }
}

export function targetFor(p: Driver, state: Race) {
  let best: Driver | undefined,
    score = Infinity
  for (const q of state.drivers) {
    const distance = gap(p.d, q.d)
    if (q.finish || q.fall || q.safe || distance < 2 || distance > 80) continue
    const off = Math.abs(q.x - p.x)
    if (off > 3.6 + distance * 0.14 || off * 4 + distance >= score) continue
    best = q
    score = off * 4 + distance
  }
  return best
}
function fire(p: Driver, state: Race) {
  const q = targetFor(p, state)
  const t = q ? gap(p.d, q.d) / (145 - q.speed) : 0
  const x = p.x + (p.flash > 0 ? 0.65 : -0.65)
  const h = p.air + 1.25
  const vx = q ? clamp((q.x - x) / Math.max(t, 0.06) + q.side, 42) : p.side * 0.52
  const vy = q ? clamp((q.air + 1.25 - h) / Math.max(0.06, t), 25) : 0
  state.bolts.push({ d: p.d + 1.4, x, h, vx, vy, owner: p.id, life: 0.85 })
  p.flash = p.flash > 0 ? -1 : 1
  p.cool = 0.135
  p.heat += 0.148
  if (p.heat >= 1) {
    p.vent = 1.35
    p.heat = 1
    tell(p, 'Cooling down', 1.25)
  }
}

function updateBolts(state: Race, dt: number) {
  for (const b of state.bolts) {
    b.life -= dt
    b.d += 145 * dt
    b.x += b.vx * dt
    b.h += b.vy * dt
    for (const q of state.drivers) {
      if (q.id === b.owner || q.finish || q.fall || q.safe || Math.abs(gap(b.d, q.d)) > 2.25)
        continue
      if (Math.abs(b.x - q.x) > 1.75 || Math.abs(b.h - q.air - 1.25) > 1.55) continue
      b.life = 0
      const shooter = state.drivers[b.owner]
      impact(q, shooter, shooter.bot ? 12 + state.level * 3 : 22)
      break
    }
  }
  state.bolts = state.bolts.filter((b) => b.life > 0 && Math.abs(b.x) < width + 1 && b.h > 0)
}

function botUse(p: Driver, state: Race, bend: number) {
  if (!p.power || p.used || p.stun || p.fall || p.comet) return false
  if (incomingCrown(state, p) && (p.power === 'Star' || p.power === 'Aegis' || p.power === 'Ghost'))
    return true
  if (p.reserve && (p.reserve === 'Comet' || p.reserve === 'Star')) return true
  if (length * laps - p.d < 75) return true
  // Give the pack a chance to see the draw before the bot acts on it.
  if (
    gates.some(({ d }) => {
      const since = gap(d, p.d)
      return since > 0 && since < 68
    })
  )
    return false
  switch (p.power) {
    case 'Bunch':
    case 'Banana': {
      return (
        !!p.reserve ||
        (!p.air &&
          state.drivers.some((q) => {
            const behind = gap(q.d, p.d)
            return !q.finish && !q.fall && behind > 4 && behind < 42 && Math.abs(q.x - p.x) < 3.5
          }))
      )
    }
    case 'Nova': {
      return (
        !!p.reserve ||
        state.orbs.some((o) => o.target === p.id && Math.abs(o.d - p.d) < 24) ||
        state.drivers.some(
          (q) =>
            q !== p &&
            !q.finish &&
            !q.fall &&
            !protectedDriver(q) &&
            Math.hypot(gap(p.d, q.d), p.x - q.x) < 28,
        )
      )
    }
    case 'Aegis': {
      return (
        !p.bubble && !p.star && (p.reserve !== '' || p.shield < specs[p.car].armor * 0.8 || !!p.hit)
      )
    }
    case 'Surge': {
      return !p.boost && Math.abs(bend) < 0.009
    }
    case 'Star': {
      return !p.star && !p.bubble && !p.safe
    }
    case 'Comet': {
      return !p.star && !p.ghost
    }
    case 'Crown':
    case 'Tracker':
    case 'Swarm': {
      return !!p.reserve || state.drivers.some((q) => !q.finish && q.d > p.d)
    }
    case 'Chomp':
    case 'Skipper':
    case 'Echo':
    case 'Volley':
    case 'Bloom': {
      return (
        !!p.reserve ||
        state.drivers.some((q) => !q.finish && gap(p.d, q.d) > 0 && gap(p.d, q.d) < 95)
      )
    }
    case 'Orbit':
    case 'Trio':
    case 'Fever': {
      return !p.orbit && !p.trio && !p.fever && !p.star
    }
    case 'Ghost':
    case 'Ink':
    case 'Storm':
    case 'Vault':
    case 'Mine': {
      return true
    }
  }
}

function nearestLane(lanes: number[], target: number) {
  let nearest = lanes[0]
  for (const x of lanes) {
    if (Math.abs(x - target) < Math.abs(nearest - target)) nearest = x
  }
  return nearest
}

function botLine(p: Driver, state: Race) {
  // Fan out from the grid instead of having the entire pack cut across to the double.
  if (p.d < gates[0].d) return [-4.5, 9, -9, 4.5, -4.5, 9, 4.5, 0][p.id]
  let line = 5.8 * Math.sin(p.id * 4 + p.d / 83) + 1.4 * Math.cos(p.d / 26 + p.id)
  if (p.coins < coinLimit) {
    let closest = 34
    for (const [i, coin] of coins.entries()) {
      if (state.coinTimers[i] || Math.abs(coin.x - line) > 5) continue
      const ahead = gap(p.d, coin.d)
      if (ahead <= 0 || ahead >= closest) continue
      closest = ahead
      line = coin.x
    }
  }
  for (const pad of pads) {
    const ahead = gap(p.d, pad.d)
    if (ahead > 0 && ahead < 56 && Math.abs(pad.x - line) < 8 + state.level * 2) line = pad.x
  }
  if (!p.reserve && !p.roll) {
    for (const { d, lanes, double } of gates) {
      const ahead = gap(p.d, d)
      if (ahead <= 0 || ahead > 45) continue
      if (!p.power && Math.abs(line - double) < 4 + state.level) return double
      return nearestLane(lanes, line)
    }
  }
  return line
}

function botInput(p: Driver, state: Race) {
  const bend = bendAt(p.d + (p.ink ? 3 : 13))
  let line = botLine(p, state)
  if (!p.star && !p.bubble && !p.safe && !p.air) {
    for (const peel of state.peels) {
      const ahead = gap(p.d, peel.d)
      if (
        peel.owner === p.id ||
        ahead < 0 ||
        ahead > 12 + state.level * 9 ||
        Math.abs(line - peel.x) > 2.7
      )
        continue
      const side = Math.abs(peel.x) > 7 ? -Math.sign(peel.x) : Math.sign(p.x - peel.x) || 1
      line = peel.x + side * 3.6
      break
    }
  }
  const drift = Math.abs(bend) > 0.006 && Math.sin(p.d / 24 + p.id) > -0.15
  const steer = clamp((line - p.x) * 0.27 - p.side * 0.055 + bend * 24, 1)
  const fire =
    !p.ink &&
    state.time > 1.5 &&
    Math.sin(state.time * 2.7 + p.id) > 0.8 - state.level * 0.24 &&
    !!targetFor(p, state)
  return {
    gas: true,
    brake: false,
    drift,
    steer,
    fire,
    use: botUse(p, state, bend),
  }
}
const timers = [
  'coinKick',
  'comet',
  'ghost',
  'shock',
  'ink',
  'star',
  'boost',
  'stun',
  'safe',
  'bubble',
  'hit',
  'cool',
  'vent',
  'show',
  'wave',
] as const

function drive(p: Driver, input: Controls, state: Race, dt: number, leader: number) {
  if (p.fall) {
    p.fall = Math.max(0, p.fall - dt)
    if (!p.fall) {
      p.x = 0
      p.safe = 2
      p.speed = 25
      p.side = 0
      p.air = 0
      p.vy = 0
      p.trick = false
    }
    return
  }
  const car = specs[p.car]
  const topSpeed = car.max * (1 + p.coins / 100)
  if (!p.hit && !p.stun) p.shield = Math.min(car.armor, p.shield + dt * (p.safe ? 80 : 32))
  p.heat = Math.max(0, p.heat - dt * (p.vent ? 0.8 : p.cool ? 0.11 : 0.6))
  if (input.fire && !p.comet && !p.cool && !p.vent && !p.stun) fire(p, state)

  const bend = bendAt(p.d)
  const steer = p.stun || p.comet ? 0 : input.steer
  // Quick countersteering keeps a tap useful even at boost speed.
  const response = p.steer * steer < 0 ? 20 : steer ? 14 : 18
  p.steer += (steer - p.steer) * Math.min(1, dt * response)
  const slide = !p.comet && !p.air && input.drift && !p.stun && p.speed > 18 && !input.brake
  if (slide) {
    if (!p.drift && (Math.abs(steer) > 0.25 || Math.abs(bend) > 0.004))
      p.drift = Math.sign(steer || bend)
    if (p.drift) {
      const commitment = Math.max(0, p.steer * p.drift)
      p.charge = Math.min(
        2,
        p.charge + dt * (0.56 + commitment * 0.28 + Math.min(0.65, Math.abs(bend) * 65)),
      )
    }
  } else if (p.drift) {
    if (tier(p) && !p.stun && !input.brake) {
      const hyper = tier(p) === 2
      boost(p, hyper ? 1.56 : 0.82, hyper ? 'Hyper drift' : 'Drift boost')
      p.side *= 0.5
      p.speed = Math.min(topSpeed + 20, p.speed + (hyper ? 13 : 8))
    }
    p.drift = 0
    p.charge = 0
  }
  const drafting = state.drivers.some((q) => {
    const distance = gap(p.d, q.d)
    return distance > 5 && distance < 21 && !q.finish && !q.fall && Math.abs(q.x - p.x) < 3
  })
  p.draft = Math.max(0, p.draft + dt * (drafting && p.speed > 24 ? 1 : -2))
  if (p.draft > 1.18) {
    p.draft = 0
    boost(p, 0.95, 'Slipstream')
  }
  const pace = p.bot
    ? 0.739 +
      state.level * 0.087 +
      0.026 * Math.sin(p.id * 7 + state.time * 0.55) +
      Math.min(0.078, (leader - p.d) / 980)
    : 1
  const max = topSpeed * pace * (p.shock ? 0.68 : 1) + (p.boost ? 20 : 0) + (p.coinKick ? 3 : 0)
  const gas = input.gas && !p.stun && !input.brake
  const acceleration = (p.boost ? 48 : car.acceleration) + (p.coinKick ? 8 : 0)
  const accel = gas ? acceleration : input.brake ? 56 : 15
  if (p.comet) {
    p.speed += clamp(98 - p.speed, 140 * dt)
    p.air = Math.max(0, p.air - 15 * dt)
    p.side = 0
    p.x *= Math.exp(-5 * dt)
    if (p.d >= leader) p.comet = Math.min(p.comet, 0.65)
  } else p.speed += clamp((gas ? max : 0) - p.speed, (p.speed > max ? 23 : accel) * dt)
  // Lateral inertia, tyre grip and outward force in the local road frame.
  const speed = p.speed
  // In a slide, countersteer opens the line while the rear continues to swing out.
  const turn = p.drift ? p.steer * 0.22 + p.drift * 0.133 : p.steer * 0.32
  const lateral = turn * speed * car.grip - bend * speed * speed * (p.drift ? 0.125 : 0.155)
  if (!p.comet)
    p.side += (lateral - p.side) * Math.min(1, dt * (p.air ? 2.4 : p.drift ? 5.3 : 9.4) * car.grip)
  p.x += p.side * dt
  const travel = speed * dt * (1 + clamp(p.x * bend, 0.105))
  const before = p.d
  p.d += travel
  const crossed = (d: number) => {
    const delta = gap(before, d)
    return delta > 0 && delta <= travel
  }
  if (p.air > 0 && p.vy > 5 && !p.driftHeld && input.drift && !p.stun) {
    p.trick = true
    tell(p, 'Barrel roll')
  }
  p.driftHeld = input.drift
  if (!p.comet && (p.air || p.vy)) {
    p.vy -= 26 * dt
    p.air += p.vy * dt
    if (p.air <= 0) {
      p.air = p.vy = 0
      boost(p, p.trick ? 1.95 : 0.75, p.trick ? 'Stunt boost' : 'Touchdown')
      p.trick = false
    }
  }
  if (!p.comet && ramps.some((d) => crossed(d)) && speed > 15) {
    p.vy = 13 + speed * 0.065
    boost(p, 1.05, 'Liftoff')
  }
  for (const pad of pads)
    if (crossed(pad.d) && Math.abs(p.x - pad.x) < 3.6 && p.air < 1) boost(p, 1.18, 'Boost pad')
  if (!p.reserve && !p.roll) {
    for (const { d, lanes, double } of gates) {
      if (!crossed(d)) continue
      const nearest = nearestLane(lanes, p.x)
      if (Math.abs(nearest - p.x) < 2.7) {
        p.roll = rollTime
        p.doubleRoll = !p.power && nearest === double
      }
    }
  }
  if (p.d >= (p.lapTimes.length + 1) * length) {
    const time = state.time - ((p.d - (p.lapTimes.length + 1) * length) * dt) / travel
    p.lapTimes.push(time - p.lastLap)
    p.lastLap = time
    if (p.lapTimes.length === laps) {
      p.finish = time
      p.d = length * laps
      p.power = p.reserve = ''
      p.doubleRoll = false
      for (const key of timers) p[key] = 0
      p.trio = p.orbit = p.fever = p.chomp = p.roll = 0
      p.speed =
        p.steer =
        p.side =
        p.boost =
        p.charge =
        p.drift =
        p.stun =
        p.hit =
        p.safe =
        p.bubble =
        p.cool =
        p.wave =
          0
    } else tell(p, lap(p) === laps ? 'Final lap' : 'Lap ' + lap(p), 1.5)
  }
}
function boundaries(p: Driver) {
  if (p.fall || p.finish) return
  if (exposed(p.d)) {
    if (Math.abs(p.x) > width + 0.6) {
      loseCoins(p)
      p.fall = 1.24
      p.star = p.trio = p.fever = p.orbit = p.chomp = 0
      p.boost = p.charge = p.drift = 0
      p.speed = 0
      tell(p, 'Recovering', 1.22)
    }
  } else if (Math.abs(p.x) > width - 1.35) {
    p.x = Math.sign(p.x) * (width - 1.35)
    if (Math.abs(p.side) > 2) {
      p.speed *= 0.79
      if (!p.star) p.boost = p.charge = 0
      p.side = -Math.sign(p.x) * 6
      tell(p, 'Rail hit', 0.45)
    }
  }
}
function bump(a: Driver, b: Driver) {
  const z = gap(a.d, b.d)
  if (
    a.ghost ||
    b.ghost ||
    a.finish ||
    b.finish ||
    a.fall ||
    b.fall ||
    Math.abs(z) > 4.1 ||
    Math.abs(a.air - b.air) > 1.7
  )
    return
  const dx = b.x - a.x
  const overlap = 2.95 - Math.abs(dx)
  if (overlap <= 0) return
  if (a.comet || b.comet) {
    if (a.comet) impact(b, a, b.shield, 'Comet strike')
    if (b.comet) impact(a, b, a.shield, 'Comet strike')
    return
  }
  if (a.star || b.star) {
    if (a.star) impact(b, a, b.shield, 'Star strike')
    if (b.star) impact(a, b, a.shield, 'Star strike')
    return
  }
  const sign = Math.sign(dx) || 1
  const force = sign * Math.min(0.46, overlap / 2)
  a.x -= force
  b.x += force
  const kick = Math.min(7, Math.max(0, (a.side - b.side) * sign) * 0.62 + overlap)
  a.side -= sign * kick
  b.side += sign * kick
  if (a.boost && !b.boost && !b.hit) impact(b, a, 45)
  if (b.boost && !a.boost && !a.hit) impact(a, b, 45)
}

export const tick = 1 / 60
export function step(state: Race, inputs: Controls[], random = Math.random) {
  state.time += tick
  const commands = state.drivers.map((p) =>
    p.bot && !p.finish ? botInput(p, state) : (inputs[p.id] ?? controls()),
  )
  // Resolve defensive items for everyone before applying any same-tick pulses.
  const casts: Cast[] = []
  for (const p of state.drivers) {
    if (p.finish) continue
    const input = commands[p.id]
    if (state.time < 0) {
      p.launch = input.gas ? p.launch + tick : 0
      continue
    }
    if (state.time < tick && p.launch > 0.15 && p.launch < 1.04) boost(p, 1.45, 'Perfect start')
    const automatic = p.comet
    for (const key of timers) p[key] = Math.max(0, p[key] - tick)
    if (automatic && !p.comet) {
      p.speed = Math.min(68, p.speed)
      p.safe = Math.max(0.7, p.safe)
      tell(p, 'Take the wheel')
    }
    if (p.roll) {
      p.roll = Math.max(0, p.roll - tick)
      if (!p.roll) {
        const order = standings(state)
        const place = order.indexOf(p) + 1
        const draw = (held: Driver['power']) =>
          drawPower(place, order[0].d - p.d, random(), held, state.time < 8)
        const first = draw(p.power)
        if (p.power) p.reserve = first
        else p.power = first
        if (p.doubleRoll) p.reserve = draw(first)
        p.doubleRoll = false
        tell(p, p.reserve ? p.power + ' + ' + p.reserve : cards[first][0])
      }
    }
    if (input.use && p.power && !p.used && !p.stun && !p.fall) {
      const move = p.power
      p.power = p.reserve
      p.reserve = ''
      activate(p, move, state, specs[p.car].armor, casts)
    }
    advancePowers(p, state, specs[p.car].armor, tick, casts)
    p.used = input.use
  }
  if (state.time < 0) return
  resolvePowers(state, casts)
  const starts = state.drivers.map((p) => p.d)
  const leader = Math.max(...starts)
  for (const p of state.drivers) {
    if (!p.finish) drive(p, commands[p.id], state, tick, leader)
  }
  collectCoins(state, starts)
  updatePeels(state)
  updateOrbs(state, tick)
  for (const [i, p] of state.drivers.entries()) {
    for (let j = i + 1; j < state.drivers.length; j++) bump(p, state.drivers[j])
    boundaries(p)
  }
  updateBolts(state, tick)
}
