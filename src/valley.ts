import { clamp, pt, type State, type Point, type Input, type Block } from './arena.ts'
import { basinHeight } from './basinLayout.ts'

import { passport, valleySites, liftHeight, syncLift } from './valleySites.ts'
import { basinRoads } from './basinRoads.ts'
import { gear, equip } from './equipment.ts'
import { newWave, tickWave } from './saucers.ts'
import { wildlife, tickWildlife, tickTractor } from './wildlife.ts'

type EventKind = 'gravity' | 'meteors' | 'eclipse' | 'sand' | 'tornado' | ''

type ValleyEvents = { event: EventKind; supplies: { p: Point; until: number }[] }

export function newValley(r: number, count: number, invasion = false) {
  const events: ValleyEvents = { event: '', supplies: [] }
  return {
    ...events,
    clock: 0,
    message: '',
    until: 0,
    serial: 0,
    herd: { start: -100, side: 1, chase: -1 },
    wave: invasion ? newWave(r) : [],
    wild: wildlife(r),
    chompTaken: false,
    start: -100,
    side: 1,
    passports: Array.from({ length: count }, passport),
    robot: { ...deliveryPath(r)[0], y: 0 },
    broken: Array.from({ length: 6 }, () => 0),
    vending: 0,
    wreck: 0,
    sky: [0, 0],
  }
}
export type Valley = ReturnType<typeof newValley>
export function broadcast(v: Valley, text: string) {
  v.message = text
  v.until = v.clock + 3.1
  v.serial++
}
export const near = (a: Point, b: Point, r: number) =>
  (a.x - b.x) ** 2 + (a.z - b.z) ** 2 + (a.y - b.y) ** 2 < r * r
export function crossing(s: State, side: number) {
  const x = side * s.radius * 0.9,
    z = -side * s.depth * 0.43
  return pt(x, basinHeight(x, z, s.radius), z)
}

function startHerd(s: State, v: Valley) {
  if (v.clock - v.herd.start < 30) return
  for (const side of [1, -1]) {
    const center = crossing(s, side)
    const chase = s.vehicles.findIndex(
      (a) => a.kind === 'buggy' && !a.wait && near(a.p, center, 26),
    )
    if (chase === -1 && !s.players.some((p) => !p.dead && near(p.p, center, 21))) continue
    v.herd = { start: v.clock, side, chase }
    broadcast(v, 'Please yield to prehistoric traffic!')
    break
  }
}

export function tickValley(s: State, inputs: Input[], blocks: Block[], mode: number, dt: number) {
  const v = s.valley
  if (!v) return
  v.clock += dt
  if (v.wave.length > 0) tickWave(s)
  weather(s, v, mode, dt)
  attractions(s, v, blocks, inputs, dt)
  startHerd(s, v)
  const call = (text: string) => broadcast(v, text)
  tickWildlife(s, blocks, dt, call)
  tickTractor(s, blocks, dt, call)
  const wait = s.chomp?.wait ?? 0
  if (wait && !v.chompTaken) {
    v.chompTaken = true
    broadcast(v, 'The mothership has collected Major Chomp.')
  }
  if (v.chompTaken && wait > 0 && wait <= 3 && wait + dt > 3)
    broadcast(v, 'Stand clear. That egg is ticking!')
  if (!wait) v.chompTaken = false
}

const forecast: [number, EventKind, number, string][] = [
  [12, 'meteors', 12, 'Meteor shower! Follow the smoke for supplies.'],
  [38, 'gravity', 12, 'Gravity on vacation. Watch your landing!'],
  [65, 'eclipse', 15, 'Solar eclipse. Runway lights on.'],
  [93, 'sand', 16, 'Dust front crossing the outer road.'],
  [121, 'tornado', 15, 'Twister approaching. Park at your own risk!'],
  [150, 'meteors', 12, 'Incoming rocks. Free delivery!'],
]
export function stormCenter(s: State) {
  const v = s.valley!,
    u = clamp((v.clock - v.start) / 16, 0, 1)
  return pt(v.side * 0.89 * s.radius, 0, v.side * (0.03 - u * 0.65) * s.depth)
}
export function inSand(s: State, p: Point) {
  return s.valley?.event === 'sand' && near(stormCenter(s), p, 19)
}
export function sandBlocks(s: State, a: Point, b: Point) {
  return s.valley?.event === 'sand' && !near(a, b, 13) && (inSand(s, a) || inSand(s, b))
}
function supply(v: Valley, p: Point) {
  v.supplies.push({ p: { ...p }, until: v.clock + 22 })
}
function weather(s: State, v: Valley, mode: number, dt: number) {
  const elapsed = v.clock % 180
  const event = forecast.find(
    ([at, kind, duration]) =>
      elapsed >= at && elapsed < at + duration && (kind !== 'gravity' || mode === 0),
  )
  const sites = valleySites(s.radius)
  if (!event) {
    v.event = ''
    return
  }
  if (v.event !== event[1]) {
    v.event = event[1]
    v.start = v.clock - elapsed + event[0]
    v.side = Math.floor(v.clock / 180) % 2 ? -1 : 1
    broadcast(v, event[3])
  }
  const age = v.clock - v.start
  if (v.event === 'meteors') {
    sites.meteors.forEach((point, i) => {
      const impact = 3 + i * 1.35
      if (age < impact || age - dt >= impact) return
      if (i === 2) supply(v, point)
      for (const p of s.players)
        if (!p.dead && !p.immune && p.ride < 0 && near(point, p.p, 5)) p.v.y = 12
    })
  }
}
const paths = new Map<number, ReturnType<typeof basinRoads>['outer']>()
function deliveryPath(radius: number) {
  let path = paths.get(radius)
  if (!path) {
    const road = basinRoads(radius).outer
    path = [...road, ...road.map(({ x, z }) => ({ x: -x, z: -z }))]
    paths.set(radius, path)
  }
  return path
}
function delivery(s: State, v: Valley, dt: number) {
  const path = deliveryPath(s.radius)
  const node = path[Math.floor(((v.clock % 90) / 90) * path.length)]
  v.robot.x = node.x
  v.robot.z = node.z
  v.robot.y = basinHeight(node.x, node.z, s.radius)
  if (v.clock % 23 < dt && v.clock > 1) {
    supply(v, v.robot)
    if (s.players.some((p) => !p.bot && near(p.p, v.robot, 35)))
      broadcast(v, 'Oops. Wrong address! Keep the supplies.')
  }
}
export const prizes = ['#fa75d5', '#4de3ff', '#f9dc59', '#b6ff53']
export const labLog =
  'Log 07. We sent a dinosaur egg into orbit. Major Chomp came back wearing a suit. He ate the airlock.'
export function attraction(s: State, p: State['players'][number]) {
  const v = s.valley
  if (!v || p.dead || p.ride >= 0 || p.bot) return
  const sites = valleySites(s.radius),
    card = v.passports[p.id]
  if (!card) return
  const close = (at: Point) => near(at, p.p, 2.4)
  for (const [i, island] of sites.sky.entries()) {
    if (close(island.foot) && !s.ctf?.flags.some((f) => f.carrier === p.id))
      return { key: 'up', label: 'Launch to sky island', i }
    if (close(island.back)) return { key: 'down', label: 'Return to valley', i }
    if (close(island.deck) && v.sky[i] <= v.clock)
      return { key: 'sky', label: 'Island resupply', i }
  }
  if (close(sites.lab)) return { key: 'log', label: 'Play lab log', i: 0 }
  if (close(sites.casino) && v.clock - card.spin >= 4)
    return { key: 'spin', label: 'Spin for a suit glow', i: 0 }
  if (close(sites.wreck) && v.clock >= v.wreck)
    return { key: 'wreck', label: 'Recover Comet Sniper', i: 0 }
  if (close(sites.gas) && v.clock >= v.vending)
    return { key: 'gas', label: 'Vending machine · Refill', i: 0 }
  const drop = v.supplies.findIndex((d) => close(d.p))
  if (drop !== -1) return { key: 'supply', label: 'Claim supply crate', i: drop }
  return undefined
}
function moveLift(s: State, v: Valley, blocks: Block[], dt: number) {
  const { mine } = valleySites(s.radius)
  const previous = liftHeight(mine.y, v.clock - dt),
    next = liftHeight(mine.y, v.clock)
  syncLift(blocks, v.clock, mine.y)
  if (previous === next) return
  for (const p of s.players) {
    if (
      p.ride >= 0 ||
      p.dead ||
      Math.abs(p.p.y - previous) > 0.015 ||
      p.v.y > 0 ||
      Math.abs(p.p.x - mine.x) > 2.5 ||
      Math.abs(p.p.z - mine.z) > 2.5
    )
      continue
    p.p.y = next
  }
}
function attractions(s: State, v: Valley, blocks: Block[], inputs: Input[], dt: number) {
  const sites = valleySites(s.radius)
  moveLift(s, v, blocks, dt)
  delivery(s, v, dt)
  while (v.supplies.length > 0 && v.supplies[0].until < v.clock) v.supplies.shift()
  for (const [i, sign] of sites.signs.entries()) {
    if (
      v.broken[i] <= v.clock &&
      s.vehicles.some(
        (car) => !car.wait && near(sign, car.p, 2.7) && Math.hypot(car.v.x, car.v.z) > 5,
      )
    )
      v.broken[i] = v.clock + 18
  }
  for (const p of s.players) {
    if (p.bot || p.dead) continue
    const card = v.passports[p.id]
    if (!card) continue
    for (const [i, crab] of sites.crabs.entries()) {
      if (!(card.found & (1 << i)) && near(crab, p.p, 2)) {
        card.found |= 1 << i
        card.toast = card.found === 7 ? 'All three golden crabs found!' : 'Golden crab collected!'
        card.until = v.clock + 3
      }
    }
    if (!inputs[p.id].take) continue
    const action = attraction(s, p)
    if (!action) continue
    inputs[p.id].take = false
    const { key, i } = action
    card.until = v.clock + 2.6
    if (key === 'up' || key === 'down') {
      const target = key === 'up' ? sites.sky[i].deck : sites.sky[i].foot
      if (
        s.players.some((q) => p !== q && !q.dead && near(q.p, target, 1.7)) ||
        s.vehicles.some((a) => !a.wait && near(a.p, target, 3.8))
      ) {
        card.toast = 'Pad occupied'
        continue
      }
      p.p = { ...target }
      p.v = pt()
      p.warp = 0.64
      p.jet = false
      card.toast = key === 'up' ? 'Sky island · 38 m' : 'Welcome back to ground level'
    } else if (key === 'log') {
      card.toast = labLog
      card.log = v.clock
      card.until = v.clock + 8
    } else if (key === 'spin') {
      card.spin = v.clock
      card.color = prizes[Math.floor(v.clock * 11) % prizes.length]
      card.toast = 'Cosmic glow · 30 seconds'
    } else if (key === 'wreck') {
      p.slots[p.slot] = equip('sniper')
      p.reload = 0
      p.swapTime = 0.28
      p.zoom = false
      card.toast = 'Comet recovered'
      v.wreck = v.clock + 25
    } else {
      if (key === 'gas') v.vending = v.clock + 14
      if (key === 'sky') v.sky[i] = v.clock + 14
      if (key === 'supply') v.supplies.splice(i, 1)
      for (const slot of p.slots) slot.reserve = gear[slot.kind].reserve
      p.bombs = { pop: 2, jelly: 1 }
      card.toast = 'Supplies replenished'
    }
  }
}
