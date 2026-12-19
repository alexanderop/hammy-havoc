import { countdown } from './time.ts'
import {
  add,
  duck,
  pilotCenterHeight,
  camera,
  clamp,
  len,
  pt,
  sub,
  trace,
  traceImpact,
  type Block,
  type Input,
  type Pilot,
  type Point,
  type State,
} from '../arena.ts'
import { rangerFit } from '../rangerFit.ts'
import { rides } from '../vehicles.ts'

export const hookRange = 35
export const hookCooldown = 5
export const windup = 0.085
export const retract = 0.22
type Anchor = {
  kind: 'ledge' | 'surface' | 'pilot' | 'vehicle' | 'pad' | 'flag' | 'drop' | 'supply'
  index: number
  at: Point
}
export type Grapple = Anchor & { age: number; flight: number; released: number; collected?: true }

export function retrievable(kind: Anchor['kind']) {
  return kind === 'pad' || kind === 'flag' || kind === 'drop' || kind === 'supply'
}
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y + a.z * b.z
const chest = (p: Pilot) => add(p.p, pt(0, rangerFit.camera - (p.crouched ? duck : 0)))
function movingTarget(state: State, kind: Anchor['kind'], index: number): Point | undefined {
  if (kind === 'drop') return state.drops?.find((item) => item.id === index)?.p
  if (kind === 'flag') {
    const flag = state.ctf?.flags[index]
    return flag?.dropped ? add(flag.p, pt(0, 0.65)) : undefined
  }
  if (kind === 'supply') {
    const supply = state.supplies?.[index]
    return supply && !supply.wait ? supply.p : undefined
  }
  if (kind === 'pilot') {
    const q = state.players[index]
    if (q && !q.dead && q.ride < 0 && !q.warp) return add(q.p, pt(0, pilotCenterHeight(q)))
  } else if (kind === 'vehicle') {
    const v = state.vehicles[index]
    if (v && !v.wait) return add(v.p, pt(0, v.mech ? 2 : 0.9))
  } else if (kind === 'pad') {
    const pad = state.pads[index]
    if (pad && !pad.wait) return add(pad.p, pt(0, 0.95))
  }
  return undefined
}

function clear(from: Point, to: Point, blocks: Block[]) {
  const d = sub(to, from)
  const distance = len(d)
  if (distance < 0.01) return true
  return trace(from, add(pt(), d, 1 / distance), blocks, distance) >= distance - 0.06
}

// Cast through the reticle, then verify the physical tether from the pilot.
// The shoulder camera cannot reach around cover or extend the cable's range.
export function hookTarget(p: Pilot, state: State, blocks: Block[]): Anchor | undefined {
  if (p.dead || p.ride >= 0 || p.warp || p.throwTime || p.nova || p.hookCooldown || state.escort)
    return
  const { eye, focus, dir } = camera(p, blocks)
  const range = hookRange + len(sub(eye, focus))
  const hit = traceImpact(eye, dir, blocks, range)
  let nearest = hit.distance
  let target: Anchor | undefined
  if (nearest < range) {
    const at = add(eye, dir, nearest)
    const ledge = hit.block && hit.block.h - at.y < 1.25 && hit.block.h > p.p.y + 0.6
    target = { kind: ledge ? 'ledge' : 'surface', index: 0, at }
  }
  function test(kind: Anchor['kind'], index: number, radius: number) {
    const at = movingTarget(state, kind, index)
    if (!at) return
    const diff = sub(at, eye)
    const along = dot(diff, dir)
    if (
      along <= 0 ||
      along >= nearest ||
      len(sub(diff, add(pt(), dir, along))) > radius ||
      !clear(focus, at, blocks)
    )
      return
    nearest = along
    target = { kind, index, at }
  }
  for (const other of state.players) if (other.id !== p.id) test('pilot', other.id, 0.91)
  state.vehicles.forEach((v, index) => test('vehicle', index, rides[v.kind].radius * 0.8))
  state.pads.forEach((_, index) => test('pad', index, 0.75))
  state.drops?.forEach((item) => test('drop', item.id, 0.83))
  state.ctf?.flags.forEach((_, index) => test('flag', index, 1.1))
  state.supplies?.forEach((_, index) => test('supply', index, 0.68))
  if (!target || (p.bot && !retrievable(target.kind))) return
  const distance = len(sub(target.at, focus))
  if (distance >= 2.2 && distance <= hookRange && clear(focus, target.at, blocks)) return target
  return undefined
}

export function extended(hook?: Grapple) {
  return !!hook && !hook.released
}

// Replace hook records so predicting a tick never mutates a server snapshot.
export function grappleStep(
  p: Pilot,
  i: Input,
  dt: number,
  state: State,
  blocks: Block[],
  motion: Point,
) {
  p.hookCooldown = countdown(p.hookCooldown, dt)
  if (p.warp || state.escort || (p.bot && p.grapple && !retrievable(p.grapple.kind))) {
    p.grapple = undefined
    return
  }
  const old = p.grapple
  if (!old) {
    if (!i.grapple || i.grenade) return
    const target = hookTarget({ ...p, first: i.first }, state, blocks)
    if (!target || (p.bot && !retrievable(target.kind))) return
    const flight = windup + len(sub(target.at, chest(p))) / 135
    p.grapple = { ...target, age: dt, flight, released: 0 }
    p.hookCooldown = hookCooldown
    return
  }
  const age = old.age + dt
  if (old.released) {
    p.grapple = countdown(0.65, age - old.released) > 0 ? { ...old, age } : undefined
    return
  }
  const fixed = old.kind === 'surface' || old.kind === 'ledge'
  const at = fixed ? old.at : movingTarget(state, old.kind, old.index)
  const from = chest(p)
  const offset = sub(at ?? old.at, from)
  const distance = len(offset)
  let axis = add(pt(), offset, 1 / Math.max(0.001, distance))
  const contact = trace(from, axis, blocks, distance + 0.15)
  if (
    !at ||
    i.grapple ||
    i.grenade ||
    p.nova ||
    age > 3 ||
    distance > hookRange + 3 ||
    (old.kind === 'ledge' &&
      Math.hypot(offset.x, offset.z) < 2.2 &&
      offset.y < -rangerFit.camera) ||
    distance < (old.kind === 'vehicle' ? 3.2 : 1.65) ||
    (offset.y < 0 && Math.hypot(offset.x, offset.z) < 1.1 && distance < 3) ||
    contact < distance - 0.06 ||
    (fixed && contact > distance + 0.1)
  ) {
    p.grapple = { ...old, age, released: age }
    return
  }
  p.grapple = { ...old, at, age }
  if (age < old.flight || retrievable(old.kind)) return

  // The reticle hits the lip at eye level. Aim the winch above it so
  // the boots can clear the edge. Collision still resolves every axis.
  if (old.kind === 'ledge') {
    const lifted = add(offset, pt(0, rangerFit.camera + 0.9))
    axis = add(pt(), lifted, 1 / Math.max(0.001, len(lifted)))
  }
  // Only tension changes radial speed. Steering adds tangential velocity.
  const radial = dot(p.v, axis)
  const pull = clamp(24 - radial, 0, 74 * dt)
  const sideways = sub(motion, add(pt(), axis, dot(motion, axis)))
  p.v = add(add(p.v, axis, pull), sideways, (32 * dt) / Math.max(1, len(sideways)))
  if (axis.y > -0.15 && !p.jet) p.v.y += (age - old.flight < 0.14 ? 53 : 21) * dt
  const speed = len(p.v)
  if (speed > 32) p.v = add(pt(), p.v, 32 / speed)
}

export function gliding(p: Pilot) {
  const h = p.grapple
  return h && !retrievable(h.kind) && h.age >= h.flight && (!h.released || h.released >= h.flight)
}
