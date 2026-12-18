import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from 'three'

import type { Definition } from './definition.ts'

// Engines can disagree in the last bits of trigonometric functions.
const normalize = (_key: string, value: unknown) =>
  typeof value === 'number' ? Math.round(value * 1_000_000) : value

export function compile(def: Definition) {
  const curve = new CatmullRomCurve3(
    def.points.map(([x, y, z]) => new Vector3(x, y, z)),
    true,
  )
  curve.arcLengthDivisions = 4096
  const length = curve.getLength()

  const count = 2048
  const points = curve.getSpacedPoints(count)
  const up = new Vector3(0, 1, 0)
  const at = (i: number) => points[(i + count) % count]
  function wrap(d: number) {
    return ((d % length) + length) % length
  }
  function gap(from: number, to: number) {
    return wrap(to - from + length / 2) - length / 2
  }

  function heading(i: number) {
    const dir = at(i + 5)
      .clone()
      .sub(at(i - 5))
    return Math.atan2(dir.x, -dir.z)
  }
  const frames = Array.from({ length: count }, (_, i) => {
    const angle = heading(i + 16) - heading(i - 16)
    const bend = Math.atan2(Math.sin(angle), Math.cos(angle)) / ((32 * length) / count)
    const forward = at(i + 2)
      .clone()
      .sub(at(i - 2))
      .normalize()
    const right = forward.clone().cross(up).normalize()
    const bank = Math.tanh(bend * 45) * def.banking
    right.applyAxisAngle(forward, bank)
    const normal = right.clone().cross(forward)
    const rotation = new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(right, normal, forward.negate()),
    )
    return { bend, bank, rotation }
  })
  function bendAt(d: number) {
    return frames[Math.floor((wrap(d) * count) / length) % count].bend
  }
  function pose(d: number, x = 0, h = 0) {
    const u = (wrap(d) * count) / length
    const i = Math.floor(u) % count
    const a = u - Math.floor(u)
    const rotation = frames[i].rotation.clone().slerp(frames[(i + 1) % count].rotation, a)
    const position = points[i].clone().lerp(points[i + 1], a)
    if (x || h) position.add(new Vector3(x, h, 0).applyQuaternion(rotation))
    return { position, rotation }
  }

  const layout = def.layout(length)
  function dividerAt(d: number) {
    if (!layout.split) return 0
    const [a, b] = layout.split
    const s = wrap(d)
    if (s <= a || s >= b) return 0
    return 7 * Math.sin((Math.PI * (s - a)) / (b - a)) ** 2
  }
  function breakAt(d: number) {
    const s = wrap(d)
    return layout.breaks.find(([a, b]) => s >= a && s < b)
  }
  function stripAt(d: number, x: number) {
    const s = wrap(d)
    return layout.strips.find(
      (strip) => s >= strip.start && s <= strip.end && Math.abs(strip.x - x) <= strip.radius,
    )
  }
  function exposed(d: number, x: number) {
    const s = wrap(d)
    return layout.openEdges.some(
      ([start, end, side]) => s >= start && s <= end && (!side || side === Math.sign(x)),
    )
  }
  function inFlux(d: number) {
    const s = wrap(d)
    return layout.fluxZones.some(([start, end]) => s >= start && s <= end)
  }
  function widthAt(d: number) {
    const s = wrap(d)
    for (const [a, b, w] of layout.widths)
      if (s >= a && s <= b) return 13 + (w - 13) * Math.min(1, (s - a) / 24, (b - s) / 24)
    return 13 + dividerAt(s)
  }
  const xs = points.map((p) => p.x),
    zs = points.map((p) => p.z)
  const left = Math.min(...xs) - 46,
    top = Math.min(...zs) - 46
  const bounds = [left, top, Math.max(...xs) + 46 - left, Math.max(...zs) + 46 - top].join(' ')
  let hash = 2_166_136_261
  for (const char of JSON.stringify([def.points, def.banking, layout], normalize))
    hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 16_777_619)
  const fingerprint = def.version + '-' + (hash >>> 0).toString(36)
  const bankAt = (d: number) => frames[Math.floor((wrap(d) * count) / length) % count].bank
  return {
    ...def,
    ...layout,
    dividerAt,
    rides: layout.rides ?? [],
    kickers: layout.kickers ?? [],
    boxes: layout.gates.flatMap(({ d, lanes, double, aerial }) =>
      lanes.map((x) => ({ d, x, stacked: x === double, aerial: !!aerial && x === double })),
    ),
    bounds,
    length,
    fingerprint,
    wrap,
    gap,
    bendAt,
    bankAt,
    pose,
    exposed,
    breakAt,
    stripAt,
    inFlux,
    widthAt,
  }
}
export type Course = ReturnType<typeof compile>
