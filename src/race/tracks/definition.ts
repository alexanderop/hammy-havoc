export type Point = [number, number, number]
export type Span = [number, number]
export type Strip = {
  start: number
  end: number
  x: number
  radius: number
  kind: 'mud' | 'belt' | 'shortcut'
}
export type Ride = { start: number; end: number; x: number; kind: 'rail' | 'wall' }
export function rideHeight(ride: Ride, d: number) {
  const edge = Math.max(0, Math.min(1, (d - ride.start) / 23, (ride.end - d) / 23))
  return edge * edge * (3 - 2 * edge) * (ride.kind === 'wall' ? 4.5 : 2.4)
}
export function currentLane(time: number) {
  return Math.sin(time * 1.52) * 6.5
}
export type Layout = {
  split?: Span
  current?: Span
  rides?: Ride[]
  kickers?: { d: number; x: number; final?: boolean }[]

  pads: { d: number; x: number }[]
  gates: { d: number; double: number | undefined; lanes: number[]; aerial?: boolean }[]
  coins: { d: number; x: number }[]
  ramps: number[]
  gliders: number[]
  openEdges: [number, number, side?: number][]
  breaks: Span[]
  fluxZones: Span[]
  widths: [number, number, number][]
  strips: Strip[]
  presses: { d: number; x: number; phase: number }[]
  sections: { name: string; d: number }[]
}
export type Definition = {
  id: string
  name: string
  version: number
  difficulty: number
  tip: string
  theme: 'orbit' | 'meadow' | 'lake' | 'forge'
  points: Point[]
  banking: number
  layout: (length: number) => Layout
}
export const grid = Array.from({ length: 8 }, (_, slot) => ({
  d: -5 - 7 * Math.floor(slot / 2) - (slot % 2) * 2,
  x: slot % 2 ? 3.5 : -3.5,
}))
export function trail(d: number, from: number, to: number) {
  return [0, 1, 2].map((i) => ({ d: d + 11 * i, x: from + ((to - from) * i) / 2 }))
}
export function row(d: number, double?: number, first = false) {
  return { d, double, lanes: first ? [-9, -4.5, 0, 4.5, 9] : [-8, 0, 8] }
}

// Named anchors are fractions of a lap. Local offsets stay in metres when editing the spline.
export function plan(
  length: number,
  anchors: Record<string, number>,
  pads: number[],
  rows: Layout['gates'],
): Layout {
  const sections = Object.entries(anchors).map(([name, t]) => ({ name, d: t * length }))
  return {
    sections,
    gates: [row(52, 0, true), ...rows],
    coins: [
      ...trail(10, -3.5, -3.5),
      ...trail(10, 3.5, 3.5),
      ...trail(15, 0, 0),
      ...Array.from({ length: Math.floor((length - 26) / 95) }, (_, i) =>
        trail(98 + i * 95, 5 * Math.cos(i * 2), 5 * Math.sin(i)),
      ).flat(),
    ],
    pads: [{ d: 83, x: 0 }, ...pads.map((t, i) => ({ d: t * length + 55, x: i % 2 ? 5 : -5 }))],
    ramps: [],
    gliders: [],
    openEdges: [],
    breaks: [],
    fluxZones: [],
    widths: [],
    strips: [],
    presses: [],
  }
}
export function pressHeight(time: number, phase: number) {
  return Math.max(0, Math.min(1, 1.35 + 2 * Math.cos(time * 2.7 + phase))) * 9
}

// Generated trails and pads belong on the ground. Hand-placed pickups retain their authored order.
export function clearLandings(route: Layout) {
  const grounded = ({ d }: { d: number }) =>
    !route.ramps.some((r) => d > r + 3 && d < r + (route.gliders.includes(r) ? 135 : 80))
  route.coins = route.coins.filter(grounded)
  route.pads = route.pads.filter(grounded)
  return route
}
export function surfaceSpeed(kind: Strip['kind'] | undefined, boosting: boolean) {
  if (kind === 'mud') return boosting ? 1.18 : 0.62
  if (kind === 'belt') return 1.26
  return kind === 'shortcut' ? 1.19 : 1
}
