import { botLooks } from '../botLooks.ts'
import { bendAt, exposed, gap, gates, lanes, length, pads, ramps, width } from './course.ts'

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
    description: 'Heavy armor · steady handling',
  },
  skimmer: {
    name: 'Manta',
    max: 51,
    acceleration: 33,
    grip: 1.15,
    armor: 88,
    description: 'Hover drive · quick recovery',
  },
  interceptor: {
    name: 'Vortex',
    max: 54,
    acceleration: 23,
    grip: 0.91,
    armor: 96,
    description: 'Twin turbines · high top speed',
  },
}
export type Car = (typeof chassis)[number]
export const powers = ['Surge', 'Aegis', 'Nova'] as const
export type Power = (typeof powers)[number]
export const powerText = { Surge: 'Turbo burst', Aegis: 'Shield bubble', Nova: 'Shockwave' }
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
    power: emptyPower(),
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
export type Race = { time: number; drivers: Driver[]; bolts: Bolt[]; level: number }
export function race(level = 1, hostSkin = 0): Race {
  const skins = botLooks(hostSkin)
  return {
    time: -3.2,
    drivers: Array.from({ length: gridSize }, (_, i) => driver(i, botEntry(i, skins[i]))),
    bolts: [],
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
function tell(p: Driver, text: string, time = 0.85) {
  p.notice = text
  p.show = time
}
function boost(p: Driver, duration: number, label: string) {
  p.boost = Math.max(p.boost, duration)
  tell(p, label)
}
export function tier(p: Driver) {
  return p.charge >= 1.55 ? 2 : p.charge >= 0.62 ? 1 : 0
}
function impact(p: Driver, attacker: Driver, damage: number) {
  if (p.safe || p.finish || p.fall || p.bubble) return
  p.shield = Math.max(0, p.shield - damage)
  p.hit = 1
  attacker.hits++
  if (p.shield > 0) return
  p.stun = 0.74
  p.speed *= 0.47
  p.safe = 3.25
  p.boost = p.charge = p.drift = 0
  attacker.kos++
  boost(attacker, 0.65, 'Spun out ' + p.name)
  tell(p, 'Shield down')
}
function power(p: Driver, state: Race) {
  if (!p.power) return
  switch (p.power) {
    case 'Surge': {
      boost(p, 2.4, 'Surge')
      break
    }
    case 'Aegis': {
      p.bubble = 4.2
      p.shield = specs[p.car].armor
      tell(p, 'Aegis online')
      break
    }
    case 'Nova': {
      p.wave = 0.62
      tell(p, 'Nova pulse')
      for (const q of state.drivers) {
        if (p !== q && Math.hypot(gap(p.d, q.d), p.x - q.x) < 28) impact(q, p, 68)
      }
    }
  }
  p.power = ''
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

function botInput(p: Driver, state: Race) {
  const bend = bendAt(p.d + 13)
  let line = 5.8 * Math.sin(p.id * 4 + p.d / 83) + 1.4 * Math.cos(p.d / 26 + p.id)
  for (const pad of pads) {
    const ahead = gap(p.d, pad.d)
    if (ahead > 0 && ahead < 56 && Math.abs(pad.x - line) < 8 + state.level * 2) line = pad.x
  }
  const drift = Math.abs(bend) > 0.006 && Math.sin(p.d / 24 + p.id) > -0.15
  const steer = clamp((line - p.x) * 0.27 - p.side * 0.055 + bend * 24, 1)
  const fire =
    state.time > 1.5 &&
    Math.sin(state.time * 2.7 + p.id) > 0.8 - state.level * 0.24 &&
    !!targetFor(p, state)
  return {
    gas: true,
    brake: false,
    drift,
    steer,
    fire,
    use: !!p.power && Math.sin(state.time * 4 + p.id) > 0.25,
  }
}
const timers = ['boost', 'stun', 'safe', 'bubble', 'hit', 'cool', 'vent', 'show', 'wave'] as const

function drive(p: Driver, input: Controls, state: Race, dt: number, leader: number) {
  for (const key of timers) p[key] = Math.max(0, p[key] - dt)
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
  if (!p.hit && !p.stun) p.shield = Math.min(car.armor, p.shield + dt * (p.safe ? 80 : 32))
  p.heat = Math.max(0, p.heat - dt * (p.vent ? 0.8 : p.cool ? 0.11 : 0.6))
  if (input.use && !p.used && !p.stun) power(p, state)
  p.used = input.use
  if (input.fire && !p.cool && !p.vent && !p.stun) fire(p, state)

  const bend = bendAt(p.d)
  const steer = p.stun ? 0 : input.steer
  p.steer += (steer - p.steer) * Math.min(1, dt * 11)
  const slide = !p.air && input.drift && !p.stun && p.speed > 18 && !input.brake
  if (slide) {
    if (!p.drift && (Math.abs(steer) > 0.25 || Math.abs(bend) > 0.004))
      p.drift = Math.sign(steer || bend)
    if (p.drift && !p.air)
      p.charge = Math.min(2, p.charge + dt * (0.62 + Math.min(0.65, Math.abs(bend) * 65)))
  } else if (p.drift) {
    if (tier(p) && !p.stun)
      boost(p, tier(p) === 2 ? 1.56 : 0.82, tier(p) === 2 ? 'Hyper drift' : 'Drift boost')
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
  const max = car.max * pace + (p.boost ? 20 : 0)
  const gas = input.gas && !p.stun && !input.brake
  const accel = gas ? (p.boost ? 48 : car.acceleration) : input.brake ? 56 : 15
  p.speed += clamp((gas ? max : 0) - p.speed, (p.speed > max ? 23 : accel) * dt)
  // Lateral inertia, tyre grip and outward force in the local road frame.
  const speed = p.speed
  const lateral =
    p.steer * speed * 0.32 * car.grip - bend * speed * speed * 0.155 + p.drift * speed * 0.064
  p.side += (lateral - p.side) * Math.min(1, dt * (p.air ? 2.4 : p.drift ? 4.1 : 7.6) * car.grip)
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
  if (p.air || p.vy) {
    p.vy -= 26 * dt
    p.air += p.vy * dt
    if (p.air <= 0) {
      p.air = p.vy = 0
      boost(p, p.trick ? 1.95 : 0.75, p.trick ? 'Stunt boost' : 'Touchdown')
      p.trick = false
    }
  }
  if (ramps.some((d) => crossed(d)) && speed > 15) {
    p.vy = 13 + speed * 0.065
    boost(p, 1.05, 'Liftoff')
  }
  for (const pad of pads)
    if (crossed(pad.d) && Math.abs(p.x - pad.x) < 3.6 && p.air < 1) boost(p, 1.18, 'Boost pad')
  for (const [i, d] of gates.entries()) {
    if (!p.power && crossed(d) && lanes.some((x) => Math.abs(p.x - x) < 2.7)) {
      p.power = powers[(i + p.id + p.lapTimes.length) % powers.length]
      tell(p, powerText[p.power])
    }
  }
  if (p.d >= (p.lapTimes.length + 1) * length) {
    const time = state.time - ((p.d - (p.lapTimes.length + 1) * length) * dt) / travel
    p.lapTimes.push(time - p.lastLap)
    p.lastLap = time
    if (p.lapTimes.length === laps) {
      p.finish = time
      p.d = length * laps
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
      p.fall = 1.24
      p.boost = p.charge = p.drift = 0
      p.speed = 0
      tell(p, 'Recovering', 1.22)
    }
  } else if (Math.abs(p.x) > width - 1.35) {
    p.x = Math.sign(p.x) * (width - 1.35)
    if (Math.abs(p.side) > 2) {
      p.speed *= 0.79
      p.boost = p.charge = 0
      p.side = -Math.sign(p.x) * 6
      tell(p, 'Rail hit', 0.45)
    }
  }
}
function bump(a: Driver, b: Driver) {
  const z = gap(a.d, b.d)
  if (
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
export function step(state: Race, inputs: Controls[]) {
  state.time += tick
  const leader = Math.max(...state.drivers.map((p) => p.d))
  for (const p of state.drivers) {
    if (p.finish) continue
    const input = p.bot ? botInput(p, state) : (inputs[p.id] ?? controls())
    if (state.time < 0) {
      p.launch = input.gas ? p.launch + tick : 0
      continue
    }
    if (state.time < tick && p.launch > 0.15 && p.launch < 1.04) boost(p, 1.45, 'Perfect start')
    drive(p, input, state, tick, leader)
  }
  if (state.time < 0) return
  for (const [i, p] of state.drivers.entries()) {
    for (let j = i + 1; j < state.drivers.length; j++) bump(p, state.drivers[j])
    boundaries(p)
  }
  updateBolts(state, tick)
}
