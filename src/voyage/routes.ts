import { clamp, pt, type Point } from '../arena'
import type { Chapter, Stop, Travel } from './chapters'

export const range = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const heading = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z)
export const offset = (p: Point, yaw: number, side: number, forward = 0) =>
  pt(
    p.x + side * Math.cos(yaw) + forward * Math.sin(yaw),
    p.y,
    p.z + side * Math.sin(yaw) - forward * Math.cos(yaw),
  )
export const mix = (a: Point, b: Point, t: number) =>
  pt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)
export const airborne = (m: Travel) =>
  m === 'jet' || m === 'shuttle' || m === 'drift' || m === 'river'

export function origin(c: Chapter, stage: number) {
  if (c.id === 11 && stage === 1) return pt(-1.6, 0, 37)
  if (c.id === 11 && (stage === 2 || stage === 3)) return c.start
  return c.stops[stage - 1] ?? c.start
}
export function path(from: Point, to: Stop, side: number, seed: number) {
  const length = range(from, to)
  const count = to.port || length < 75 ? 1 : Math.max(4, Math.round(length / 54))
  const yaw = heading(from, to)
  const points = [from]
  for (let i = 1; i < count; i++) {
    const t = i / count
    const spread = Math.sin(t * Math.PI)
    let bend = spread * (Math.sin(seed) * 29 + Math.sin(t * Math.PI * 2) * 18)
    if (to.fork) bend += side * spread * 67
    const p = offset(mix(from, to, t), yaw, bend)
    p.y +=
      spread *
      (to.fork && side < 0 ? to.fork.rise : to.mode === 'shuttle' ? 48 : to.mode === 'jet' ? 13 : 3)
    if (to.fork?.middle && side === 0) p.y = -2.52
    if (i === count - 1 && !airborne(to.mode)) p.y = to.y
    points.push(p)
  }
  points.push(to)
  return points
}
export function route(c: Chapter, stage: number, side = 1) {
  const goal = c.stops[stage]
  const mode = side < 0 && goal.fork?.ride ? goal.fork.ride : goal.mode
  const wide =
    mode === 'shuttle'
      ? 40
      : mode === 'buggy'
        ? 16
        : mode === 'rail'
          ? 5
          : mode === 'walk'
            ? 11
            : 14
  const points = path(origin(c, stage), goal, side, stage + c.id)
  const finish = points.length - 1
  const yaw = heading(points[finish - 1], goal)
  const gates: Point[] = []
  const danger: Point[] = []
  const shelters: Point[] = []
  for (let i = 1; i < finish; i++) {
    const p = points[i]
    const angle = heading(points[i - 1], points[i + 1])
    if (goal.hazard === 'gates' || goal.hazard === 'gravity') {
      const gate = offset(p, angle, Math.sin(i * 2) * (wide * 0.49))
      gate.y += i % 2 ? (mode === 'shuttle' ? 9 : 5) : 1
      gates.push(gate)
    }
    if (
      goal.hazard === 'surge' ||
      goal.hazard === 'tide' ||
      goal.hazard === 'wrecks' ||
      goal.hazard === 'storm'
    ) {
      danger.push(offset(p, angle, 0))
    }
    if (goal.hazard === 'frost') shelters.push(offset(p, angle, i % 2 ? 4 : -4))
  }
  const crew = goal.port
    ? [offset(goal, yaw, -7), offset(goal, yaw, 7), offset(goal, yaw, 0, 9)]
    : [offset(goal, yaw, -26, 5), offset(goal, yaw, 24, 12), offset(goal, yaw, -6, 32)]
  return { points, yaw, mode, wide, gates, danger, shelters, crew }
}
export type Route = ReturnType<typeof route>
export function project(p: Point, points: Point[]) {
  let gap = Infinity,
    at = 0,
    base = points[0]
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i]
    const dx = b.x - a.x,
      dz = b.z - a.z
    const u = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1)
    const q = mix(a, b, u)
    const d = range(p, q)
    if (d < gap) {
      gap = d
      base = q
      at = i - 1 + u
    }
  }
  return { gap, base, at }
}
// Use the same position for the train model and the boarding prompt.
export function trainPosition(points: Point[], at: number, chase: boolean) {
  const u = Math.min(points.length - 1.001, at)
  const i = Math.floor(u)
  const angle = heading(points[i], points[i + 1])
  const p = offset(mix(points[i], points[i + 1], u - i), angle, chase ? 11 : 0)
  return { p, angle }
}
export function cards(c: Chapter) {
  const slots =
    c.id === 11
      ? [0, 5, 8]
      : c.id === 8
        ? [1, 5, 8]
        : c.id === 12
          ? [1, 5, 9]
          : [1, Math.floor(c.stops.length / 2), c.stops.length - 2]
  return slots.map((stage, i) => {
    const goal = c.stops[stage],
      r = route(c, stage)
    if (c.id === 2 && stage === 7)
      return { ...offset(goal, heading(goal, c.stops[8]), -6, -3), stage, story: c.cards[i] }
    const point = offset(
      goal,
      r.yaw,
      (i === 1 ? 1 : -1) * (goal.port ? 4 : 18),
      goal.port ? -7 : -9,
    )
    return { ...point, stage, story: c.cards[i] }
  })
}
