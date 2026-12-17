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
import { characters, type Character } from './characters.ts'
import { botLooks } from '../botLooks.ts'
import { grid, pressHeight, surfaceSpeed } from './tracks/definition.ts'
import { course, defaultCourse } from './tracks/registry.ts'
import type { Course } from './tracks/compiler.ts'
export const laps = 3
export const gridSize = grid.length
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
export type Entry = { name: string; skin: number; character: Character; car: Car }
export function botEntry(i: number, skin = botLooks()[i]): Entry {
  return {
    car: chassis[(i + 1) % 3],
    skin,
    character: characters[i % characters.length],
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
    ...grid[slot],
    speed: 0,
    side: 0,
    steer: 0,
    heading: 0,
    hop: 0,
    flux: 0,
    trickSide: 0,
    drift: 0,
    charge: 0,
    boost: 0,
    air: 0,
    vy: 0,
    trick: false,
    gliding: false,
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
  track: string
  fingerprint: string
  cup: { round: number; points: number[]; awarded: boolean } | null
  time: number
  drivers: Driver[]
  bolts: Bolt[]
  peels: Peel[]
  orbs: Orb[]
  coinTimers: number[]
  level: number
}
export function race(level = 1, hostSkin = 0, track = defaultCourse): Race {
  const skins = botLooks(hostSkin)
  return {
    track: track.id,
    fingerprint: track.fingerprint,
    cup: null,
    time: -3.2,
    drivers: Array.from({ length: gridSize }, (_, i) => driver(i, botEntry(i, skins[i]))),
    bolts: [],
    peels: [],
    orbs: [],
    coinTimers: track.coins.map(() => 0),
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
export const driftStages = [0.62, 1.55, 2.45] as const
export const draftTime = 1.18
export const recoveryTime = 1.24
export const headingLimit = 0.49
export const fluxTime = 1.2
const trickBuffer = 0.16
export const hopTime = 0.24
export function tier(p: Driver) {
  return p.charge >= driftStages[2]
    ? 3
    : p.charge >= driftStages[1]
      ? 2
      : p.charge >= driftStages[0]
        ? 1
        : 0
}

export function hopHeight(p: Driver) {
  const phase = p.hop / hopTime
  return 1.86 * phase * (1 - phase)
}

export function canTrick(p: Driver, { ramps, gap, stripAt }: Course) {
  return (
    !p.trick &&
    !p.comet &&
    !p.fall &&
    !p.stun &&
    p.speed > 15 &&
    (p.air > 0
      ? p.vy > 5
      : stripAt(p.d, p.x)?.kind !== 'shortcut' &&
        ramps.some((d) => {
          const ahead = gap(p.d, d)
          return ahead > 0 && ahead <= p.speed * trickBuffer
        }))
  )
}

// Compare crossing times within the tick so a lower seat number can't steal a coin.
function collectCoins(state: Race, starts: number[]) {
  const { coins, gap } = course(state.track)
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
  const { gap } = course(state.track)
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
          hopHeight(q) < 0.28 &&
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
  const { gap } = course(state.track)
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
  const { gap } = course(state.track)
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
  const { gap, widthAt } = course(state.track)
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
  state.bolts = state.bolts.filter((b) => b.life > 0 && Math.abs(b.x) < widthAt(b.d) + 1 && b.h > 0)
}

function botUse(p: Driver, state: Race, bend: number) {
  const { length, gates, gap } = course(state.track)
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
  const { gates, coins, gap, pads } = course(state.track)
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

// Vary launch timing across the grid. Even the quickest rivals must earn
// the boost through the same countdown window as a human.
function botReaction(id: number, level: number) {
  if (level === 2) return 0.32 + 0.094 * id
  if (level === 1 && id === 6) return 0.8
  if (level === 1 && id === 3) return 0.41
  return 1.4
}

function botInput(p: Driver, state: Race) {
  const { bendAt, gap, presses, widthAt } = course(state.track)
  if (state.time < 0) return { ...controls(), gas: state.time >= -botReaction(p.id, state.level) }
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
  for (const press of presses) {
    const ahead = gap(p.d, press.d)
    if (ahead > 0 && ahead < 55 && Math.abs(line - press.x) < 6) line = -Math.sign(press.x) * 4
  }
  line = clamp(line, widthAt(p.d + 20) - 2)
  const apex = bendAt(p.d + 27)
  const hard = state.level === 2
  const attempt = Math.sin(p.id * 3 + Math.floor(p.d / 150) * 7) < state.level * 0.46 - 0.18
  const corner = Math.abs(bend) > 0.006 && bend * apex > 0
  const stunt = p.air > 0 && canTrick(p, course(state.track)) && (hard || attempt)
  const drift =
    p.air || p.vy
      ? stunt && !p.driftHeld
      : p.drift
        ? p.drift * bend > 0.003 && p.drift * p.x < 8 && tier(p) < (hard ? 3 : 2)
        : corner && attempt && Math.sign(bend) * (line - p.x) > -1
  const demand = (line - p.x) * 0.115 - p.side * 0.031 + bend * p.speed * 0.55
  const steer = clamp(p.drift && drift ? (demand - 0.37 * p.drift) / 0.75 : demand, 1)
  const fire =
    !p.ink &&
    state.time > 1.5 &&
    Math.sin(state.time * 2.7 + p.id) > 0.97 - state.level * 0.11 &&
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
  'hop',
  'flux',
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

function updateDrift(
  p: Driver,
  input: Controls,
  dt: number,
  bend: number,
  topSpeed: number,
  feather: boolean,
) {
  const steer = p.stun || p.comet ? 0 : input.steer
  const response = p.steer * steer < 0 ? 24 : steer ? 15 : 21
  p.steer += (steer - p.steer) * (1 - Math.exp(-dt * response))
  if (!p.comet && !p.air && input.drift && !p.stun && p.speed > 18 && (!input.brake || feather)) {
    if (!p.drift && Math.abs(steer) > 0.2) p.drift = Math.sign(steer)
    if (p.drift) {
      const commitment = Math.max(0, p.steer * p.drift)
      const corner = Math.max(0, Math.min(0.65, p.drift * bend * 65))
      p.charge = Math.min(driftStages[2], p.charge + dt * (0.46 + commitment * 0.45 + corner))
    }
  } else if (p.drift) {
    const level = tier(p)
    if (level && !p.stun && !input.brake && !p.comet && !input.drift) {
      boost(
        p,
        [0, 0.82, 1.48, 2.18][level],
        ['', 'Drift boost', 'Hyper drift', 'Aurora drift'][level],
      )
      p.side *= 0.52
      p.heading *= 0.48
      p.speed = Math.min(topSpeed + 20, p.speed + [0, 8, 13, 19][level])
    }
    p.drift = 0
    p.charge = 0
  }
}

// Heading is relative to the moving road tangent. The chassis turns first,
// then the tyres pull the velocity around. Opposite lock widens a slide.
function cornering(p: Driver, bend: number, dt: number, feather: boolean) {
  const grip = specs[p.car].grip
  const speed = p.speed
  const lock = p.drift ? p.steer * 0.75 + p.drift * 0.37 : p.steer
  const turn = lock * (feather ? 2.16 : 1.84) * grip * Math.min(1, speed / 12)
  const align = p.air ? 4.6 : p.drift ? 4.95 : 5.65
  const rotation = turn - bend * speed * (p.air ? 0.54 : 0.92)
  p.heading += (clamp(rotation / align, headingLimit) - p.heading) * (1 - Math.exp(-align * dt))
  const traction = (p.gliding ? 6.4 : p.air ? 4.5 : p.drift ? 9 : 16) * grip
  p.side += (Math.sin(p.heading) * speed - p.side) * (1 - Math.exp(-dt * traction))
  p.x += p.side * dt
}

export function roadSpeed(p: Driver, bend: number) {
  return p.speed * Math.cos(p.heading) * (1 + clamp(p.x * bend, 0.105))
}

function startTrick(p: Driver) {
  p.trick = true
  tell(p, p.trickSide ? 'Corkscrew' : 'Barrel roll')
}

// Four throttle profiles spread the field. A trailing bot can open the
// throttle further, always within the same kart and coin limits as a human.
function botPace(p: Driver, state: Race, leader: number) {
  const { gates } = course(state.track)
  const profile = (p.id % 4) - 1.5
  const cruise = 0.535 + state.level * 0.113 + profile * 0.073
  const rhythm = 0.04 * Math.sin(p.id * 7 + state.time * 0.55)
  const chase = Math.min(0.14 + 0.065 * state.level, (leader - p.d) / 410)
  // Let both starting columns clear the first row of boxes before slower
  // drivers ease off, so a clean launch preserves the player's chosen lane.
  const gridPace = p.d < gates[0].d ? 0.77 : 0
  return Math.min(1, Math.max(gridPace, cruise + rhythm + chase))
}

function drive(p: Driver, input: Controls, state: Race, dt: number, leader: number) {
  const { bendAt, gap, ramps, gliders, pads, gates, length, stripAt, presses, breakAt } = course(
    state.track,
  )
  if (p.fall) {
    p.fall = Math.max(0, p.fall - dt)
    if (!p.fall) {
      const hole = breakAt(p.d)
      // Place the kart fully on solid decking, even after lap-distance rounding.
      if (hole) p.d += hole[1] + 2 - course(state.track).wrap(p.d)
      p.x = 0
      p.safe = 2
      p.speed = 25
      p.heading = p.side = 0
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
  const tapped = input.drift && !p.driftHeld
  p.driftHeld = input.drift
  if (tapped && !p.air && !p.vy && !p.stun && !p.comet && p.speed > 12 && !p.hop) {
    p.hop = hopTime
    p.trickSide = Math.sign(input.steer)
  }
  const feather = !!p.drift && input.drift && input.brake && input.gas && p.speed > 18
  updateDrift(p, input, dt, bend, topSpeed, feather)
  const drafting = state.drivers.some((q) => {
    const distance = gap(p.d, q.d)
    return distance > 5 && distance < 21 && !q.finish && !q.fall && Math.abs(q.x - p.x) < 3
  })
  p.draft = Math.max(0, p.draft + dt * (drafting && p.speed > 24 ? 1 : -2))
  if (p.draft >= draftTime) {
    p.draft = 0
    boost(p, 0.95, 'Slipstream')
  }
  const pace = p.bot ? botPace(p, state, leader) : 1
  const surface = p.air ? undefined : stripAt(p.d, p.x)
  const factor = surfaceSpeed(surface?.kind, !!p.boost)
  const max =
    topSpeed * factor * pace * (p.shock ? 0.68 : 1) + (p.boost ? 20 : 0) + (p.coinKick ? 3 : 0)
  const gas = input.gas && !p.stun && !input.brake
  const acceleration = (p.boost ? 48 : car.acceleration) + (p.coinKick ? 8 : 0)
  const accel = gas ? acceleration : feather ? 22 : input.brake ? 56 : 15
  if (p.comet) {
    p.speed += clamp(98 - p.speed, 140 * dt)
    p.air = Math.max(0, p.air - 15 * dt)
    p.heading = p.side = 0
    p.x *= Math.exp(-5 * dt)
    if (p.d >= leader) p.comet = Math.min(p.comet, 0.65)
  } else p.speed += clamp((gas ? max : 0) - p.speed, (p.speed > max ? 23 : accel) * dt)
  const speed = p.speed
  if (!p.comet) cornering(p, bend, dt, feather)
  const travel = roadSpeed(p, bend) * dt
  const before = p.d
  p.d += travel
  const crossed = (d: number) => {
    const delta = gap(before, d)
    return delta > 0 && delta <= travel
  }
  for (const press of presses) {
    if (
      crossed(press.d) &&
      Math.abs(p.x - press.x) < 5.3 &&
      pressHeight(state.time, press.phase) < p.air + 2.6 &&
      !protectedDriver(p)
    ) {
      p.stun = 0.56
      p.speed *= 0.34
      p.boost = p.charge = p.drift = 0
      p.hit = 1
      loseCoins(p)
      tell(p, 'Crushed!')
    }
  }
  if (p.air && tapped && canTrick(p, course(state.track))) {
    p.trickSide = Math.sign(input.steer)
    startTrick(p)
  }
  if (!p.comet && (p.air || p.vy)) {
    if (p.gliding && p.vy <= 0 && !input.brake && !p.stun) {
      // The sail carries speed over the high crossing. Braking trades height
      // for an earlier landing, without locking the steering.
      p.vy += clamp(-4.3 - p.vy, 8 * dt)
    } else p.vy -= 26 * dt
    p.air += p.vy * dt
    if (p.air <= 0) {
      p.air = p.vy = 0
      p.gliding = false
      boost(p, p.trick ? 1.95 : 0.75, p.trick ? 'Stunt boost' : 'Touchdown')
      p.trick = false
      p.trickSide = 0
    }
  }
  if (!p.comet && surface?.kind !== 'shortcut' && ramps.some((d) => crossed(d)) && speed > 15) {
    p.gliding = gliders.some((d) => crossed(d))
    p.vy = 13 + speed * 0.065
    boost(p, 1.05, 'Liftoff')
    if (p.hop >= hopTime - trickBuffer && !p.stun) startTrick(p)
    p.hop = 0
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
      p.air = p.vy = p.trickSide = 0
      p.gliding = p.trick = false
      p.d = length * laps
      p.power = p.reserve = ''
      p.doubleRoll = false
      for (const key of timers) p[key] = 0
      p.trio = p.orbit = p.fever = p.chomp = p.roll = 0
      p.speed =
        p.heading =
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
function boundaries(p: Driver, track: Course) {
  const width = track.widthAt(p.d)
  if (p.fall || p.finish) return
  const missingDeck =
    !p.air && !p.comet && track.breakAt(p.d) && track.stripAt(p.d, p.x)?.kind !== 'shortcut'
  if (missingDeck || track.exposed(p.d, p.x)) {
    if (missingDeck || Math.abs(p.x) > width + 0.6) {
      loseCoins(p)
      p.fall = recoveryTime
      p.gliding = p.trick = false
      p.trickSide = p.hop = p.flux = p.draft = 0
      p.star = p.trio = p.fever = p.orbit = p.chomp = 0
      p.boost = p.charge = p.drift = 0
      p.speed = 0
      tell(p, 'Recovering', recoveryTime)
    }
  } else if (Math.abs(p.x) > width - 1.35) {
    p.x = Math.sign(p.x) * (width - 1.35)
    if (Math.sign(p.x) * p.side > 2) {
      p.heading = -Math.sign(p.x) * 0.12
      p.speed *= 0.84
      if (!p.star) p.boost = p.charge = 0
      p.side = -Math.sign(p.x) * 6
      tell(p, 'Rail hit', 0.45)
    }
  }
}
function bump(a: Driver, b: Driver, { gap, inFlux }: Course) {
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
  if (inFlux(a.d) && inFlux(b.d) && !a.stun && !b.stun) {
    for (const p of [a, b]) {
      if (p.flux || p.speed < 18) continue
      p.flux = fluxTime
      boost(p, 0.86, 'Flux bump')
    }
    return
  }
  if (a.boost && !b.boost && !b.hit) impact(b, a, 45)
  if (b.boost && !a.boost && !a.hit) impact(a, b, 45)
}

export const tick = 1 / 60
export function step(state: Race, inputs: Controls[], random = Math.random) {
  const track = course(state.track)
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
      p.launch = input.gas && !input.brake ? p.launch + tick : 0
      continue
    }
    if (state.time < tick && input.gas && !input.brake && p.launch > 0.15 && p.launch < 1.04) {
      const perfect = p.launch >= 0.56
      boost(p, perfect ? 1.45 : 0.92, perfect ? 'Perfect start' : 'Quick start')
    }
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
    for (let j = i + 1; j < state.drivers.length; j++) bump(p, state.drivers[j], track)
    boundaries(p, track)
  }
  updateBolts(state, tick)
}
