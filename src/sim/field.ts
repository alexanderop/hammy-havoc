import {
  add,
  aim,
  len,
  pt,
  sub,
  trace,
  pilotCenterHeight,
  type Pilot,
  type State,
  type Point,
  type Block,
  type Input,
  type Pad,
} from '../arena.ts'
import { allied } from '../flags.ts'
import { floorHeight, type Terrain } from '../basinLayout.ts'
import { around } from '../spatial.ts'
import { shieldLimit } from '../vitals.ts'

export type Screen = { p: Point; yaw: number; life: number; time: number; owner: number }
export type Supply = { kind: 'shield' | 'grenade'; p: Point; wait: number }

export function fieldSupplies(blocks: Terrain, pads: Pad[]) {
  const supplies: Supply[] = []
  function place(kind: Supply['kind'], x: number, z: number) {
    for (let ring = 0; ring <= 10; ring++)
      for (let step = 0; step < Math.max(1, ring * 8); step++) {
        const angle = (step * Math.PI) / (4 * ring || 1)
        const p = pt(x + ring * Math.cos(angle), 0, z + ring * Math.sin(angle))
        p.y = floorHeight(blocks, p.x, p.z)
        const near = around(blocks, p, 1)
        if (
          blocks.suspended &&
          near.some(
            (b) =>
              b.h === 0 &&
              Math.abs(p.x - b.x) <= b.w / 2 - 0.8 &&
              Math.abs(p.z - b.z) <= b.d / 2 - 0.8,
          )
        )
          p.y = 0
        if (
          p.y < 0 ||
          near.some(
            (b) =>
              Math.abs(p.x - b.x) < b.w / 2 + 1 &&
              Math.abs(p.z - b.z) < b.d / 2 + 1 &&
              b.h > p.y &&
              (!b.bottom || b.bottom < p.y + 3),
          )
        )
          continue
        if ([...pads, ...supplies].some((a) => len(sub(a.p, p)) < 3)) continue
        p.y += 0.85
        supplies.push({ kind, p, wait: 0 })
        return
      }
  }
  place('shield', -8, 0)
  place('grenade', 7, 9)
  place('grenade', -7, -9)
  return supplies
}

export function collectSupply(p: Pilot, item: Supply) {
  if (item.wait) return
  if (item.kind === 'shield') {
    p.shield = shieldLimit(p) + 75
    p.broken = 0
    item.wait = 40
  } else {
    p.bombs.pop = Math.min(4, p.bombs.pop + 2)
    p.throwTime = 0
    item.wait = 14
  }
}
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y + a.z * b.z
export function openPath(a: Point, b: Point, blocks: Block[]) {
  const d = sub(b, a),
    distance = len(d)
  return (
    distance < 0.01 || trace(a, add(pt(), d, 1 / distance), blocks, distance) >= distance - 0.03
  )
}

export function fieldActions(s: State, p: Pilot, i: Input, blocks: Block[]) {
  if (p.kit || p.dead || p.ride >= 0) return
  const origin = add(p.p, pt(0, pilotCenterHeight(p)))
  for (const item of s.supplies ?? []) {
    if (
      !item.wait &&
      len(sub(item.p, origin)) < 1.6 &&
      openPath(origin, item.p, blocks) &&
      (item.kind === 'grenade' || p.shield <= shieldLimit(p))
    )
      collectSupply(p, item)
  }
  if (i.wall && !p.wallTime && !p.v.y) {
    const at = add(p.p, aim(i.yaw, 0), 2.2)
    if (
      Math.abs(at.x) < s.radius &&
      Math.abs(at.z) < s.depth &&
      openPath(origin, add(at, pt(0, 1.3)), blocks)
    ) {
      const walls = (s.walls ??= [])
      const existing = walls.findIndex((w) => w.owner === p.id)
      if (existing !== -1) walls.splice(existing, 1)
      walls.push({ p: at, yaw: i.yaw, owner: p.id, time: 7, life: 175 })
      p.wallTime = 19
      p.immune = 0
    }
  }
  if (!i.repulse || p.pushTime) return
  const dir = aim(i.yaw, i.pitch)
  if (
    dir.y < -0.65 &&
    (p.p.y - floorHeight(blocks, p.p.x, p.p.z) < 3 || trace(origin, pt(0, -1), blocks, 4.5) < 4.5)
  ) {
    p.v.y = 21
    p.jumpGrace = 0
  }
  p.pushTime = 8
  p.immune = 0
  for (const q of s.players) {
    if (q === p || q.dead || q.immune || q.ride >= 0 || allied(p, q)) continue
    const to = add(q.p, pt(0, pilotCenterHeight(q)))
    const d = sub(to, origin),
      r = len(d)
    if (r > 8 || dot(dir, d) < r * 0.42 || !openPath(origin, to, blocks)) continue
    q.v = add(pt(0, 7), aim(Math.atan2(d.x, -d.z), 0), 30)
    q.dash = 2.28
    q.nova = undefined
    q.grapple = undefined
    q.jumpGrace = 0
    q.pushedBy = p.id
    q.pushedTime = 2.5
  }
}

export function barrierContact(s: State, from: Point, to: Point) {
  let best = 1.00001
  let result: { wall: Screen; at: Point; base: boolean } | undefined
  for (const wall of s.walls ?? []) {
    if (wall.life <= 0) continue
    const n = aim(wall.yaw, 0),
      path = sub(to, from)
    const speed = dot(path, n)
    if (Math.abs(speed) < 1e-6) continue
    const t = dot(sub(wall.p, from), n) / speed
    if (t < 0 || t >= best) continue
    const at = add(from, path, t),
      y = at.y - wall.p.y
    const lateral = Math.hypot(at.x - wall.p.x, at.z - wall.p.z)
    if (y < 0 || y > 3.25 || lateral > 2.65) continue
    const base = y < 0.65 && lateral < 0.72
    if (speed > 0 && !base) continue
    best = t
    result = { wall, at, base }
  }
  return result
}
export function hitBarrier(s: State, from: Point, to: Point, damage: number) {
  const result = barrierContact(s, from, to)
  if (!result) return
  result.wall.life = Math.max(0, result.wall.life - (result.base ? 175 : damage))
  return result.at
}
export function nearestItem<T extends { p: Point }>(
  items: T[],
  from: Point,
  to: Point,
  radius: number,
) {
  const path = sub(to, from)
  let best = 1.00001
  let item: T | undefined
  for (const candidate of items) {
    const t = dot(sub(candidate.p, from), path) / (dot(path, path) || 1)
    if (t < 0 || t >= best || len(sub(candidate.p, add(from, path, t))) > radius) continue
    best = t
    item = candidate
  }
  return item
}
