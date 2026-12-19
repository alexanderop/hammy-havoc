import { countdown } from './time.ts'
import {
  add,
  aim,
  swapSlots,
  len,
  pt,
  replaceMain,
  sub,
  trace,
  type Block,
  type Drop,
  type Pilot,
  type Point,
  type State,
} from '../arena.ts'
import { equip } from '../equipment.ts'
import { floorHeight } from '../basinLayout.ts'
import { around } from '../spatial.ts'

export const dropLife = 14
export const dropLimit = 12

export function spillWeapon(state: State, pilot: Pilot, impulse: Point, id: number) {
  const slot = pilot.slots[pilot.slot]
  if (state.escort || pilot.ride >= 0 || (!slot.ammo && !slot.reserve)) return
  const drops = (state.drops ??= [])
  if (drops.length >= dropLimit) drops.shift()
  const v = add(pt(0, 3.8), impulse, 3.2)
  v.x += pilot.v.x * 0.2
  v.z += pilot.v.z * 0.2
  drops.push({ id, slot: { ...slot }, p: add(pilot.p, pt(0, 1.35)), v, age: 0 })
}

export function settleDrops(state: State, blocks: Block[], dt: number) {
  const drops = state.drops
  if (!drops) return
  for (let i = drops.length - 1; i >= 0; i--) {
    const item = drops[i]
    const { p, v } = item
    item.age += dt
    if (!countdown(dropLife, item.age) || p.y < -6) {
      drops.splice(i, 1)
      continue
    }
    moveLoose(state, blocks, p, v, dt)
  }
}
export function moveLoose(state: State, blocks: Block[], p: Point, v: Point, dt: number) {
  v.y -= 19 * dt
  for (const a of ['x', 'z', 'y'] as const) {
    const old = p[a]
    p[a] += v[a] * dt
    if (
      Math.abs(p.x) > state.radius - 0.25 ||
      Math.abs(p.z) > state.depth - 0.25 ||
      p.y < floorHeight(blocks, p.x, p.z) + 0.16 ||
      around(blocks, p, 0.16).some(
        (b) =>
          Math.abs(p.x - b.x) < b.w / 2 + 0.16 &&
          Math.abs(p.z - b.z) < b.d / 2 + 0.16 &&
          p.y < b.h + 0.16 &&
          (!b.bottom || p.y > b.bottom - 0.16),
      )
    ) {
      p[a] = old
      v[a] = Math.abs(v[a]) < 1.6 ? 0 : -v[a] * 0.26
      if (a === 'y') {
        v.x = Math.abs(v.x) < 0.05 ? 0 : v.x * 0.58
        v.z = Math.abs(v.z) < 0.05 ? 0 : v.z * 0.58
      }
    }
  }
}

export function tossWeapon(state: State, p: Pilot, id: number) {
  const slot = p.slots[p.slot]
  if (state.escort || p.ride >= 0 || p.swapTime || p.nova || p.meleeTime || p.vacant >= 0)
    return false
  if (!slot.ammo && !slot.reserve) return false
  spillWeapon(state, p, aim(p.yaw, p.pitch), id)
  p.vacant = p.slot
  p.slots[p.slot] = { kind: slot.kind, ammo: 0, reserve: 0 }
  swapSlots(p)
  p.bufferedFire = p.offhand.cool = p.flux.charge = p.twinCell.charge = 0
  p.zoom = false
  p.swapTime = 0.075
  return true
}

export function nearbyDrop(pilot: Pilot, state: State, blocks: Block[]) {
  const eye = add(pilot.p, pt(0, 1.2))
  let nearest: Drop | undefined
  let distance = 2.35
  for (const item of state.drops ?? []) {
    const offset = sub(item.p, eye)
    const d = len(offset)
    if (d < distance && trace(eye, add(pt(), offset, 1 / (d || 1)), blocks, d) >= d - 0.02) {
      distance = d
      nearest = item
    }
  }
  return nearest
}

export function collectDrop(
  pilot: Pilot,
  state: State,
  blocks: Block[],
  item = nearbyDrop(pilot, state, blocks),
) {
  if (!item || !state.drops) return
  replaceMain(pilot, item.slot.kind)
  pilot.slots[pilot.slot] = item.slot
  state.drops.splice(state.drops.indexOf(item), 1)
}

export function scatter(
  state: State,
  origin: Point,
  radius: number,
  blocks: Block[],
  nextId: () => number,
) {
  function kick(p: Point) {
    const delta = sub(p, origin),
      d = len(delta)
    if (d >= radius || trace(origin, add(pt(), delta, 1 / (d || 1)), blocks, d) < d - 0.05) return
    const power = 1 - d / radius
    const v = add(pt(), delta, (22 * power) / (d || 1))
    v.y = 5 + power * 7
    return v
  }
  for (const item of state.drops ?? []) {
    const force = kick(item.p)
    if (force) item.v = add(item.v, force)
  }
  for (const item of state.ctf?.flags ?? []) {
    if (!item.dropped) continue
    const force = kick(add(item.p, pt(0, 0.5)))
    if (force) {
      item.p.y += 0.2
      item.v = force
    }
  }
  const ball = state.ball
  if (ball && ball.carrier < 0) {
    const force = kick(ball.p)
    if (force) {
      ball.v = force
      ball.dropped = 15
    }
  }
  for (const pad of state.pads) {
    if (pad.wait || pad.kind === 'refill') continue
    const p = add(pad.p, pt(0, 0.95)),
      v = kick(p)
    if (!v) continue
    const drops = (state.drops ??= [])
    if (drops.length >= dropLimit) drops.shift()
    drops.push({ id: nextId(), p, v, slot: equip(pad.kind), age: 0 })
    pad.wait = pad.kind === 'sword' ? 25 : 16
  }
}
