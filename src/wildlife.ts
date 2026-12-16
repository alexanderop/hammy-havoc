import { nearby } from './spatial.ts'
import {
  add,
  aim,
  clamp,
  len,
  pt,
  sub,
  trace,
  type Block,
  type Point,
  type State,
} from './arena.ts'
import { basinHeight } from './basinLayout.ts'
import { valleySites } from './valleySites.ts'

export function wildlife(r: number) {
  const { lake, cave } = valleySites(r)
  return {
    worm: { start: -100, mark: pt() },
    ape: { p: { ...cave }, yaw: Math.PI / 2, mark: pt(), throwAt: -100 },
    king: { p: { ...lake }, yaw: -Math.PI / 2, grip: -1, grabAt: -100, hidden: false },
    tractor: { index: -1, start: -100, origin: pt(), end: pt(), caught: false, wind: false },
  }
}
export type Wildlife = ReturnType<typeof wildlife>
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
function approach(at: Point, to: Point, step: number, r: number) {
  const k = Math.min(1, step / (dist(at, to) || 1))
  at.x += (to.x - at.x) * k
  at.z += (to.z - at.z) * k
  at.y = basinHeight(at.x, at.z, r)
}
function clear(a: Point, b: Point, blocks: Block[]) {
  const d = sub(b, a),
    l = len(d)
  return !l || trace(a, add(pt(), d, 1 / l), blocks, l, 0.24) >= l - 0.001
}
function bounce(s: State, mark: Point, r: number, blocks: Block[]) {
  for (const p of s.players) {
    if (p.dead || p.immune || p.ride >= 0 || dist(mark, p.p) > r || Math.abs(mark.y - p.p.y) > 3)
      continue
    if (!clear(add(mark, pt(0, 1.3)), add(p.p, pt(0, 1)), blocks)) continue
    p.v.y = 15
    p.v.x += clamp(p.p.x - mark.x, -2, 2) * 8
    p.v.z += clamp(p.p.z - mark.z, -2, 2) * 8
  }
  for (const v of s.vehicles) {
    if (
      v.wait ||
      v.mech ||
      v.kind === 'plane' ||
      dist(mark, v.p) > r + 1 ||
      Math.abs(mark.y - v.p.y) > 3
    )
      continue
    v.v.x += clamp(v.p.x - mark.x, -2, 2) * 7
    v.v.z += clamp(v.p.z - mark.z, -2, 2) * 7
  }
}
export function tickWildlife(s: State, blocks: Block[], dt: number, call: (text: string) => void) {
  const { clock: t, wild } = s.valley!,
    { ape, king, worm } = wild
  const { lake, cave } = valleySites(s.radius)
  const alive = s.players.filter((p) => !p.dead && p.p.y < 5)
  const target = (home: Point, range: number, onFoot = false) => {
    let best
    for (const p of alive) {
      if (p.immune || (onFoot && p.ride >= 0) || s.ctf?.flags.some((f) => f.carrier === p.id))
        continue
      const d = dist(home, p.p)
      if (d < range) {
        range = d
        best = p
      }
    }
    return best
  }
  if (t - worm.start > 19) {
    const group = alive.find(
      (a) =>
        Math.abs(a.p.x) > s.radius * 0.57 &&
        Math.abs(a.p.z) < s.depth * 0.76 &&
        alive.some((b) => a !== b && dist(a.p, b.p) < 11),
    )
    if (group) {
      worm.start = t
      worm.mark = pt(group.p.x, basinHeight(group.p.x, group.p.z, s.radius), group.p.z)
      call('Sandworm! Get off the moving ridge.')
    }
  }
  if (t - worm.start >= 2.6 && t - worm.start - dt < 2.6) bounce(s, worm.mark, 6, blocks)
  const prey = target(cave, 19)
  const goal = prey?.p ?? cave
  if (dist(goal, ape.p) > 2) {
    ape.yaw = Math.atan2(ape.p.x - goal.x, ape.p.z - goal.z)
    const next = add(ape.p, aim(-ape.yaw, 0), 5 * dt)
    if (clear(add(ape.p, pt(0, 1)), add(next, pt(0, 1)), blocks))
      approach(ape.p, goal, dt * 5, s.radius)
    else approach(ape.p, cave, dt * 5, s.radius)
  }
  if (prey && t - ape.throwAt > 4.8 && clear(add(ape.p, pt(0, 2.4)), add(goal, pt(0, 1)), blocks)) {
    ape.throwAt = t
    ape.mark = { ...goal }
  }
  if (t - ape.throwAt >= 1.55 && t - ape.throwAt - dt < 1.55) bounce(s, ape.mark, 4, blocks)
  const age = t - king.grabAt
  king.hidden = age > 3 && age < 9
  const snack = target(lake, 10, true)
  const held = s.players[king.grip]
  if (
    held &&
    (age > 0.8 ||
      held.dead ||
      held.ride >= 0 ||
      !snack ||
      s.ctf?.flags.some((f) => f.carrier === held.id))
  ) {
    king.grip = -1
  } else if (held) {
    const delta = sub(king.p, held.p)
    held.v.x = clamp(delta.x * 3, -9, 9)
    held.v.z = clamp(delta.z * 3, -9, 9)
    held.v.y = 2
  } else if (snack && age > 10) {
    king.yaw = Math.atan2(king.p.x - snack.p.x, king.p.z - snack.p.z)
    approach(king.p, snack.p, dt * 5, s.radius)
    if (
      dist(king.p, snack.p) < 3.8 &&
      clear(add(king.p, pt(0, 1)), add(snack.p, pt(0, 1)), blocks)
    ) {
      king.grip = snack.id
      king.grabAt = t
      call('King Clack wants a hug!')
    }
  } else approach(king.p, lake, dt * 4, s.radius)
}

// Pick an open, short path before committing a car to the beam.
function openRoute(s: State, blocks: Block[], index: number, a: Point, b: Point) {
  const x = Math.min(a.x, b.x) - 2.05,
    x2 = Math.max(a.x, b.x) + 2.05
  const z = Math.min(a.z, b.z) - 2.05,
    z2 = Math.max(a.z, b.z) + 2.05
  return (
    x > -s.radius &&
    x2 < s.radius &&
    z > -s.depth &&
    z2 < s.depth &&
    !nearby(blocks, x, z, x2, z2).some(
      (h) => h.x + h.w / 2 > x && h.x - h.w / 2 < x2 && h.z + h.d / 2 > z && h.z - h.d / 2 < z2,
    ) &&
    !s.vehicles.some(
      (v, i) => i !== index && !v.wait && dist(v.p, b) < (v.kind === 'plane' ? 5.2 : 4.15),
    ) &&
    !s.players.some((p) => !p.dead && p.ride !== index && dist(p.p, b) < 3)
  )
}
export function tickTractor(s: State, blocks: Block[], dt: number, call: (text: string) => void) {
  const {
    clock: t,
    wild: { tractor: a },
    event,
    start,
  } = s.valley!
  if (a.index < 0) {
    const wind = event === 'tornado'
    if (t - a.start < 20 || (!wind && (s.ctf || t < 22 || event)) || (wind && t - start > 4)) return
    const i = s.vehicles.findIndex(
      (car, j) =>
        car.kind === 'buggy' &&
        !car.wait &&
        s.players.some((p) => !p.dead && p.ride === j) !== wind &&
        (wind || Math.abs(car.p.z) < s.depth * 0.76) &&
        openRoute(s, blocks, j, car.p, car.p),
    )
    if (i === -1) return
    a.index = i
    a.origin = { ...s.vehicles[i].p }
    a.start = t
    a.wind = wind
    a.caught = false
    if (!wind) call('Tractor beam! Drive out of the mint circle.')
  }
  const car = s.vehicles[a.index],
    age = t - a.start
  if (car.wait) {
    a.index = -1
    a.caught = false
    return
  }
  if (!a.caught) {
    if (age < 2.6) return
    if (
      dist(car.p, a.origin) > 5 ||
      s.players.some((p) => !p.dead && p.ride === a.index) === a.wind
    ) {
      a.index = -1
      return
    }
    const dest = [0, Math.PI, Math.PI / 2, -Math.PI / 2]
      .map((angle) => add(car.p, aim(car.yaw + angle, 0), 5))
      .find((p) => openRoute(s, blocks, a.index, car.p, p))
    if (!dest) {
      a.index = -1
      return
    }
    a.origin = { ...car.p }
    a.end = dest
    a.caught = true
  }
  const k = clamp((age - 2.6) / 3, 0, 1)
  // Keep checking the landing area while other players drive beneath the beam.
  if (!openRoute(s, blocks, a.index, car.p, a.end)) {
    const fallback = [
      a.origin,
      ...Array.from({ length: 8 }, (_, i) => add(a.origin, aim((i * Math.PI) / 4, 0), 5)),
    ].find((p) => openRoute(s, blocks, a.index, a.origin, p))
    if (fallback) a.end = fallback
  }
  car.p = add(a.origin, sub(a.end, a.origin), k * k * (3 - 2 * k))
  car.p.y = basinHeight(car.p.x, car.p.z, s.radius) + Math.sin(k * Math.PI) * 9
  car.v = pt()
  car.boost = false
  if (a.wind) car.yaw += dt * 3
  if (k >= 1) {
    a.index = -1
    a.caught = false
  }
}
