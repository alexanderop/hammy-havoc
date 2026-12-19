import { countdown } from './sim/time.ts'
import { around } from './spatial.ts'
import {
  add,
  aim,
  clamp,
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
import { floorHeight } from './basinLayout.ts'
import { hurtVehicle } from './vehicles.ts'

export const chompHealth = 420
export const hatchTime = 22
export const eggFlight = 1.55
export const eggRadius = 5.2
const range = 23
export const nestX = 5

// Wildlife has no roster slot, team, scoreboard entry or room input.
export function majorChomp() {
  return {
    p: pt(nestX, 0, 0),
    yaw: Math.PI,
    stride: 0,
    life: chompHealth,
    wait: 0,
    flash: 0,
    cool: 1.6,
    flight: 0,
    mark: pt(),
  }
}
export type Chomp = ReturnType<typeof majorChomp>

export function chompCenter(c: Chomp) {
  return add(c.p, pt(0, 2.25))
}

// The boots, pressure suit and forward-projecting helmet all count.
export function chompRay(c: Chomp, from: Point, dir: Point, limit: number) {
  const head = add(add(c.p, pt(0, 4.1)), aim(c.yaw, 0), 0.94)
  let nearest = limit
  for (const [pos, radius] of [
    [head, 1.52],
    [chompCenter(c), 1.36],
    [add(c.p, pt(0, 0.94)), 1.06],
  ] as const) {
    const d = sub(pos, from)
    const along = d.x * dir.x + d.y * dir.y + d.z * dir.z
    const discriminant = radius * radius + along * along - (d.x * d.x + d.y * d.y + d.z * d.z)
    if (discriminant < 0) continue
    const half = Math.sqrt(discriminant)
    if (along + half > 0) nearest = Math.min(nearest, Math.max(0, along - half))
  }
  return nearest
}

export function hurtChomp(state: State, pilot: Pilot, amount: number, shot: Shot) {
  const c = state.chomp
  if (!c || c.wait) return
  shot.chomp = true
  c.flash = 0.14
  c.life = Math.max(0, c.life - amount)
  if (c.life) return
  c.wait = hatchTime
  c.flight = 0
  state.feed = pilot.name + ' sent Major Chomp into orbit!'
  state.feedTime = 3
}

function clear(from: Point, to: Point, blocks: Block[]) {
  const delta = sub(to, from),
    d = len(delta)
  return d < 0.01 || trace(from, add(pt(), delta, 1 / d), blocks, d) >= d - 0.01
}
export function inSplash(mark: Point, pos: Point) {
  return Math.hypot(pos.x - mark.x, pos.z - mark.z) <= eggRadius && Math.abs(pos.y - mark.y) < 3.2
}

function splat(
  s: State,
  mark: Point,
  blocks: Block[],
  shots: Shot[],
  hit: (p: Pilot, origin: Point) => void,
) {
  const origin = add(mark, pt(0, 0.66))
  shots.push({ kind: 'jelly', id: -1, hit: -1, ko: false, start: origin, end: origin })
  // Check occupants before vehicles, so an ejected crew can't be hit twice.
  for (const p of s.players) {
    if (p.dead || p.immune || p.ride >= 0 || !inSplash(mark, p.p)) continue
    if (!clear(origin, add(p.p, pt(0, 1)), blocks)) continue
    hit(p, origin)
    if (!p.dead) p.v.y = 14
  }
  for (const v of s.vehicles) {
    if (v.wait || !inSplash(mark, v.p) || !clear(origin, add(v.p, pt(0, 1)), blocks)) continue
    hurtVehicle(s, blocks, v, 60)
  }
}

export function tickChomp(
  s: State,
  blocks: Block[],
  dt: number,
  shots: Shot[],
  hit: (p: Pilot, origin: Point) => void,
) {
  const c = s.chomp
  if (!c) return
  if (c.wait) {
    c.wait = countdown(c.wait, dt)
    if (!c.wait) Object.assign(c, majorChomp())
    return
  }
  c.flash = countdown(c.flash, dt)
  if (c.flight) {
    c.flight = countdown(c.flight, dt)
    if (!c.flight) {
      splat(s, c.mark, blocks, shots, hit)
      c.cool = 2.15
    }
    return
  }
  // An ellipse stays clear of both sandstone islands and the central pickup.
  c.stride += dt * 0.51
  c.p = pt(nestX * Math.cos(c.stride), 0, 3.8 * Math.sin(c.stride))
  const face = (dx: number, dz: number) => {
    const delta = Math.atan2(dx, -dz) - c.yaw
    c.yaw += clamp(Math.atan2(Math.sin(delta), Math.cos(delta)), -dt * 5, dt * 5)
  }
  c.cool = countdown(c.cool, dt)
  let nearest = range,
    target: Point | undefined
  for (const pilot of s.players) {
    if (pilot.dead || pilot.immune) continue
    const pos = s.vehicles[pilot.ride]?.p ?? pilot.p
    const distance = len(sub(pos, c.p))
    if (distance > nearest || pos.y > floorHeight(blocks, pos.x, pos.z) + 4.5) continue
    if (!clear(chompCenter(c), add(pos, pt(0, 1)), blocks)) continue
    nearest = distance
    target = pos
  }
  if (!target) {
    face(-nestX * Math.sin(c.stride), 3.8 * Math.cos(c.stride))
    return
  }
  face(target.x - c.p.x, target.z - c.p.z)
  if (c.cool) return
  // Lock the ground point at launch. Dashing out or flying up dodges the egg.
  const { x, z } = target
  let y = floorHeight(blocks, x, z)
  for (const b of around(blocks, target, 0))
    if (Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) y = Math.max(y, b.h)
  c.mark = pt(x, y, z)
  c.flight = eggFlight
}
