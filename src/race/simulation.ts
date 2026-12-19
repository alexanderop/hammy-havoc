import { countdown, snapSecond } from '../sim/time.ts'
import {
  cards,
  drawPower,
  sharedDelay,
  sharedPower,
  type sharedPowers,
  type Power,
} from './powerDeck.ts'
import {
  activate,
  spend,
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
import { chargeJump, keepOnDeck, racingLine, catchRide, riding, springTime } from './lines.ts'
import { currentLane, grid, pressHeight, surfaceSpeed } from './tracks/definition.ts'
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
export const boxRespawnTicks = 54
export const rollTime = 1
export { starTime, peelLife, maxPeels } from './racePowers.ts'
export type { Power } from './powerDeck.ts'

export function controls() {
  return { gas: false, brake: false, steer: 0, drift: false, use: false }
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
type DriverTiming = {
  // Seat control can change after the line. The crossing stays with its original driver.
  finish: { readonly by: 'human' | 'bot'; readonly time: number } | null
  lapTimes: number[]
  lastLap: number
}

export function driver(id: number, entry: Entry = botEntry(id), bot = true) {
  const timing: DriverTiming = { finish: null, lapTimes: [], lastLap: 0 }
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
    coins: 0,
    coinKick: 0,
    power: emptyPower(),
    reserve: emptyPower(),
    doubleRoll: false,
    rollPlace: 1,
    rollGap: 0,
    roll: 0,
    star: 0,
    comet: 0,
    ink: 0,
    shock: 0,
    ghost: 0,
    chomp: 0,
    fever: 0,
    spent: 0,
    spring: 0,
    ride: 0,
    stunts: 0,
    blocks: 0,
    rides: 0,
    splits: new Array<number>(),
    orbit: 0,
    used: false,
    wave: 0,
    notice: '',
    show: 0,
    kos: 0,
    hits: 0,
    ...timing,
    draft: 0,
    launch: 0,
  }
}
function emptyPower(): Power | '' {
  return ''
}
export type Driver = ReturnType<typeof driver>
type Peel = { owner: number; d: number; x: number; life: number }
export type Race = {
  track: string
  fingerprint: string
  cup: { round: number; points: number[]; awarded: boolean } | null
  time: number
  drivers: Driver[]
  peels: Peel[]
  orbs: Orb[]
  loose: { d: number; x: number; life: number }[]
  coinTimers: number[]
  boxTimers: number[]
  readyAt: Record<(typeof sharedPowers)[number], number>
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
    peels: [],
    orbs: [],
    loose: [],
    coinTimers: track.coins.map(() => 0),
    boxTimers: track.boxes.map(() => 0),
    readyAt: { Crown: sharedDelay, Ink: sharedDelay, Orbit: sharedDelay, Storm: sharedDelay },
    level,
  }
}
export function standings(state: Race) {
  return [...state.drivers].sort((a, b) =>
    a.finish && b.finish ? a.finish.time - b.finish.time : b.d - a.d || a.id - b.id,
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

export function canTrick(p: Driver, { ramps, kickers, gap, stripAt }: Course) {
  return (
    !p.trick &&
    !p.ride &&
    !p.comet &&
    !p.fall &&
    !p.stun &&
    p.speed > 15 &&
    (p.air > 0
      ? p.vy > 5
      : stripAt(p.d, p.x)?.kind !== 'shortcut' &&
        (kickers.some(
          (k) =>
            (!k.final || lap(p) === laps) &&
            Math.abs(p.x - k.x) < 3.6 &&
            gap(p.d, k.d) > 0 &&
            gap(p.d, k.d) <= p.speed * trickBuffer,
        ) ||
          ramps.some((d) => {
            const ahead = gap(p.d, d)
            return ahead > 0 && ahead <= p.speed * trickBuffer
          })))
  )
}

// Resolve pickups after movement so the earliest crossing wins, independent of seat order.
function firstAcross(
  state: Race,
  starts: number[],
  d: number,
  x: number,
  kind: 'coin' | 'box',
  aerial = false,
) {
  const { gap } = course(state.track)
  let winner: Driver | undefined
  let first = Infinity
  for (const p of state.drivers) {
    if (p.stun || p.fall || p.finish) continue
    if (
      kind === 'coin'
        ? p.air > 2 || Math.abs(p.x - x) > 2
        : p.reserve || p.roll || Math.abs(p.x - x) > 2.25
    )
      continue
    if (aerial && p.air < 2.1) continue
    const travel = p.d - starts[p.id]
    const distance = gap(starts[p.id], d)
    if (distance <= 0 || distance > travel || distance / travel >= first) continue
    first = distance / travel
    winner = p
  }
  return winner
}

function collectCoin(winner: Driver) {
  if (winner.coins === coinLimit)
    winner.shield = Math.min(specs[winner.car].armor, winner.shield + 8)
  winner.coins = Math.min(coinLimit, winner.coins + 1)
  winner.coinKick = coinKickTime
}
function collectPickups(state: Race, starts: number[]) {
  const { coins, boxes } = course(state.track)
  for (const [i, { d, x, stacked, aerial }] of boxes.entries()) {
    if (state.boxTimers[i] > 0) state.boxTimers[i]--
    if (state.boxTimers[i] > 0) continue
    const winner = firstAcross(state, starts, d, x, 'box', aerial)
    if (!winner) continue
    state.boxTimers[i] = boxRespawnTicks
    const order = standings(state)
    winner.rollPlace = order.indexOf(winner) + 1
    winner.rollGap = order[0].d - winner.d
    winner.roll = rollTime
    winner.doubleRoll = !winner.power && stacked
  }
  for (const [i, coin] of coins.entries()) {
    if (state.coinTimers[i] > 0) state.coinTimers[i]--
    if (state.coinTimers[i] > 0) continue
    const winner = firstAcross(state, starts, coin.d, coin.x, 'coin')
    if (winner) {
      collectCoin(winner)
      state.coinTimers[i] = coinRespawnTicks
    }
  }
  for (let i = state.loose.length - 1; i >= 0; i--) {
    const coin = state.loose[i]
    coin.life = countdown(coin.life, tick)
    const winner = firstAcross(state, starts, coin.d, coin.x, 'coin')
    if (winner) collectCoin(winner)
    if (winner || coin.life <= 0) state.loose.splice(i, 1)
  }
}

function updatePeels(state: Race) {
  const { gap } = course(state.track)
  for (let i = state.peels.length - 1; i >= 0; i--) {
    const peel = state.peels[i]
    peel.life = countdown(peel.life, tick)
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
      impact(state, victim, state.drivers[peel.owner], victim.shield, 'Banana slip')
    }
    state.peels.splice(i, 1)
  }
}

function botUse(p: Driver, state: Race, bend: number) {
  const { length, gates, gap } = course(state.track)
  if (!p.power || p.used || p.stun || p.fall || p.comet) return false
  if (incomingCrown(state, p) && (p.power === 'Star' || p.power === 'Aegis' || p.power === 'Ghost'))
    return true
  if (length * laps - p.d < 75) return true
  // Leave time after the spin to react, even when the opening pad boosts the entire pack.
  if (
    gates.some(({ d }) => {
      const since = gap(d, p.d)
      return since > 0 && since < 105
    })
  )
    return false
  switch (p.power) {
    case 'Bunch':
    case 'Banana': {
      return (
        !p.air &&
        state.drivers.some((q) => {
          const behind = gap(q.d, p.d)
          return !q.finish && !q.fall && behind > 4 && behind < 42 && Math.abs(q.x - p.x) < 3.5
        })
      )
    }
    case 'Nova': {
      return (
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
      return state.drivers.some((q) => !q.finish && q.d > p.d)
    }
    case 'Chomp':
    case 'Skipper':
    case 'Echo':
    case 'Volley':
    case 'Bloom': {
      return state.drivers.some((q) => !q.finish && gap(p.d, q.d) > 0 && gap(p.d, q.d) < 95)
    }
    case 'Orbit':
    case 'Fever': {
      return !p.orbit && !p.fever && !p.star
    }
    case 'Trio': {
      return !p.boost && Math.abs(bend) < 0.012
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

function botLine(p: Driver, state: Race) {
  const { gates, coins, gap, pads, boxes } = course(state.track)
  // Fan out from the grid instead of having the entire pack cut across to the double.
  if (p.d < gates[0].d) return [-4.5, 4.5, -9, 9, -9, 4.5, 9, 0][p.id]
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
    let best = Infinity
    let target = line
    for (const [i, { d, x, stacked }] of boxes.entries()) {
      const ahead = gap(p.d, d)
      if (ahead <= 0 || ahead > 45 || state.boxTimers[i]) continue
      const cost = Math.abs(line - x) - (stacked && !p.power ? 2 + state.level : 0)
      if (cost < best) {
        best = cost
        target = x
      }
    }
    return target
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
  const track = course(state.track)
  let line = racingLine(p, track, state.time, botLine(p, state))
  if (p.id % 3 === 2 && !p.boost && !p.drift && !p.air && !track.dividerAt(p.d)) {
    const tow = state.drivers.find(
      (q) =>
        q !== p &&
        !q.finish &&
        !q.fall &&
        q.d - p.d > 6 &&
        q.d - p.d < 24 &&
        Math.abs(q.x - line) < 5,
    )
    if (tow) line = tow.x
  }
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
  const challenger = contender(p, state)
  const hard = state.level === 2 || challenger
  const attempt =
    challenger || Math.sin(p.id * 3 + Math.floor(p.d / 150) * 7) < state.level * 0.46 - 0.18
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
  return {
    gas: true,
    brake: p.gliding && p.vy < 0 && p.x > 2 && line > 0,
    drift: p.ride ? false : drift,
    steer,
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
  if (
    !p.comet &&
    !p.ride &&
    p.spring < springTime &&
    !p.air &&
    !p.vy &&
    input.drift &&
    !p.stun &&
    p.speed > 18 &&
    (!input.brake || feather)
  ) {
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
function contender(p: Driver, state: Race) {
  if (!state.level || (p.id !== 3 && p.id !== 7)) return false
  if (state.level === 2) return true
  // Let two rivals answer a fast field without putting beginners on Hard.
  return state.time > 8 && state.drivers.some((q) => !q.bot && !q.finish && q.d > state.time * 64)
}
function botPace(p: Driver, state: Race, leader: number) {
  const { gates, split } = course(state.track)
  const profile = (p.id % 4) - 1.5
  const cruise =
    0.535 + state.level * 0.113 + profile * 0.073 - (state.level === 1 && split ? 0.037 : 0)
  const rhythm = 0.04 * Math.sin(p.id * 7 + state.time * 0.55)
  const chase = Math.min(0.14 + 0.065 * state.level, (leader - p.d) / 410)
  // Let both starting columns clear the first row of boxes before slower
  // drivers ease off, so a clean launch preserves the player's chosen lane.
  if (p.d >= gates[0].d && contender(p, state)) {
    const gap = Math.max(0, leader - p.d)
    return Math.min(1, cruise + rhythm + gap / (state.level === 2 ? 80 : 105))
  }
  const gridPace = p.d < gates[0].d ? 0.77 : 0
  return Math.min(1, Math.max(gridPace, cruise + rhythm + chase))
}

function drive(p: Driver, input: Controls, state: Race, dt: number, leader: number) {
  const track = course(state.track)
  const { bendAt, gap, ramps, gliders, pads, length, stripAt, presses, breakAt } = track
  if (p.fall) {
    p.fall = countdown(p.fall, dt)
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

  const bend = bendAt(p.d)
  const tapped = input.drift && !p.driftHeld
  p.driftHeld = input.drift
  if (tapped && !p.air && !p.vy && !p.stun && !p.comet && p.speed > 12 && !p.hop) {
    p.hop = hopTime
    p.trickSide = Math.sign(input.steer)
  }
  chargeJump(p, input, dt)
  const onRide = riding(p, track, tapped, input.brake, dt)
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
  const local = track.wrap(p.d)
  const surf =
    track.current &&
    local >= track.current[0] &&
    local < track.current[1] &&
    !p.air &&
    Math.abs(p.x - currentLane(state.time)) < 3.1
  const factor = onRide ? 1.24 : surf ? 1.19 : surfaceSpeed(surface?.kind, !!p.boost)
  const max =
    topSpeed * factor * pace * (p.shock ? 0.68 : 1) + (p.boost ? 20 : 0) + (p.coinKick ? 3 : 0)
  const gas = input.gas && !p.stun && (!input.brake || p.gliding)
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
  if (!p.comet && !onRide) cornering(p, bend, dt, feather)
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
      loseCoins(state, p)
      tell(p, 'Crushed!')
    }
  }
  if (p.air && tapped && canTrick(p, track)) {
    p.trickSide = Math.sign(input.steer)
    startTrick(p)
  }
  if (!p.comet && !onRide && (p.air || p.vy)) {
    if (p.gliding && p.vy <= 0 && !input.brake && !p.stun) {
      // The sail carries speed over the high crossing. Braking trades height
      // for an earlier landing, without locking the steering.
      p.vy += clamp(-4.3 - p.vy, 8 * dt)
    } else p.vy -= (p.gliding && input.brake && p.vy <= 0 ? 42 : 26) * dt
    p.air += p.vy * dt
    if (p.air <= 0) {
      p.air = p.vy = 0
      p.gliding = false
      if (p.trick) {
        p.stunts++
        p.speed = Math.max(p.speed, Math.min(topSpeed + 24, p.speed + 9))
      }
      boost(p, p.trick ? 1.95 : 0.75, p.trick ? 'Stunt boost' : 'Touchdown')
      p.trick = false
      p.trickSide = 0
    }
  }
  const kicker = track.kickers.find(
    (k) => (!k.final || lap(p) === laps) && crossed(k.d) && Math.abs(p.x - k.x) < 3.6,
  )
  if (
    !p.comet &&
    !p.ride &&
    surface?.kind !== 'shortcut' &&
    (ramps.some((d) => crossed(d)) || kicker) &&
    speed > 15
  ) {
    p.gliding = gliders.some((d) => crossed(d))
    p.vy = kicker ? (kicker.final ? 11 : 9.5) : 13 + speed * 0.065
    boost(p, 1.05, 'Liftoff')
    if (p.hop >= hopTime - trickBuffer && !p.stun) startTrick(p)
    p.hop = 0
  }
  if (!p.ride) {
    catchRide(p, track, before)
    if (p.ride) p.rides++
  }
  for (const pad of pads)
    if (crossed(pad.d) && Math.abs(p.x - pad.x) < 3.6 && p.air < 1) {
      p.speed = Math.max(p.speed, Math.min(topSpeed + 20, p.speed + 12))
      boost(p, 1.18, 'Boost pad')
    }
  for (const section of track.sections) {
    if (section.d > 0 && crossed(section.d))
      p.splits.push(state.time - ((p.d - before - gap(before, section.d)) * dt) / travel)
  }
  if (p.d >= (p.lapTimes.length + 1) * length) {
    const time = state.time - ((p.d - (p.lapTimes.length + 1) * length) * dt) / travel
    p.lapTimes.push(time - p.lastLap)
    p.lastLap = time
    if (p.lapTimes.length === laps) {
      p.finish = { by: p.bot ? 'bot' : 'human', time }
      p.air = p.vy = p.trickSide = 0
      p.gliding = p.trick = false
      p.d = length * laps
      p.power = p.reserve = ''
      p.doubleRoll = false
      for (const key of timers) p[key] = 0
      p.ride = p.spring = p.spent = p.orbit = p.fever = p.chomp = p.roll = 0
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
        p.wave =
          0
    } else tell(p, lap(p) === laps ? 'Final lap' : 'Lap ' + lap(p), 1.5)
  }
}
function boundaries(state: Race, p: Driver, track: Course) {
  const width = track.widthAt(p.d)
  if (p.fall || p.finish) return
  keepOnDeck(p, track)
  const missingDeck =
    !p.air && !p.comet && track.breakAt(p.d) && track.stripAt(p.d, p.x)?.kind !== 'shortcut'
  if (missingDeck || track.exposed(p.d, p.x)) {
    if (missingDeck || Math.abs(p.x) > width + 0.6) {
      loseCoins(state, p)
      p.fall = recoveryTime
      p.gliding = p.trick = false
      p.trickSide = p.hop = p.flux = p.draft = 0
      p.star = p.ride = p.spring = p.fever = p.orbit = p.chomp = 0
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
function bump(state: Race, a: Driver, b: Driver, { gap, inFlux }: Course) {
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
    if (a.comet) impact(state, b, a, b.shield, 'Comet strike')
    if (b.comet) impact(state, a, b, a.shield, 'Comet strike')
    return
  }
  if (a.star || b.star) {
    if (a.star) impact(state, b, a, b.shield, 'Star strike')
    if (b.star) impact(state, a, b, a.shield, 'Star strike')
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
  if (a.boost && !b.boost && !b.hit) impact(state, b, a, 45)
  if (b.boost && !a.boost && !a.hit) impact(state, a, b, 45)
}

export const tick = 1 / 60
export function step(state: Race, inputs: Controls[], random = Math.random) {
  const track = course(state.track)
  state.time = snapSecond(state.time + tick)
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
    for (const key of timers) p[key] = countdown(p[key], tick)
    if (automatic && !p.comet) {
      p.speed = Math.min(68, p.speed)
      p.safe = Math.max(0.7, p.safe)
      tell(p, 'Take the wheel')
    }
    if (p.roll) {
      p.roll = countdown(p.roll, tick)
      if (!p.roll) {
        const draw = (held: Driver['power']) =>
          drawPower(p.rollPlace, p.rollGap, random(), held, state)
        const first = draw(p.power)
        if (p.power) p.reserve = first
        else p.power = first
        if (p.doubleRoll) p.reserve = draw(first)
        p.doubleRoll = false
        p.rollPlace = 1
        p.rollGap = 0
        tell(p, p.reserve ? p.power + ' + ' + p.reserve : cards[first][0])
      }
    }
    if (input.use && p.power && !p.used && !p.stun && !p.fall) {
      const move = p.power
      spend(p)
      if (sharedPower(move)) state.readyAt[move] = state.time + sharedDelay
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
  collectPickups(state, starts)
  updatePeels(state)
  updateOrbs(state, tick)
  for (const [i, p] of state.drivers.entries()) {
    for (let j = i + 1; j < state.drivers.length; j++) bump(state, p, state.drivers[j], track)
    boundaries(state, p, track)
  }
}
