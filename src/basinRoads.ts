import { basinDepth } from './basinLayout.ts'

export type RoadPoint = { x: number; z: number }

// Round the turns between control points and sample by distance, keeping
// wheel ruts and reflectors continuous through the bends and both tunnels.
function route(controls: [number, number][]) {
  const points: RoadPoint[] = []
  for (let i = 0; i < controls.length; i++) {
    const [x, z] = controls[i]
    const [px, pz] = controls[Math.max(i - 1, 0)]
    const [nx, nz] = controls[Math.min(i + 1, controls.length - 1)]
    const steps = Math.ceil(2 * (Math.hypot(x - px, z - pz) + Math.hypot(nx - x, nz - z)))
    for (let n = 0; n < steps; n++) {
      const t = n / steps,
        a = (1 - t) ** 2 / 2,
        b = (t * t) / 2
      points.push({ x: x + a * (px - x) + b * (nx - x), z: z + a * (pz - z) + b * (nz - z) })
    }
  }
  return points
}

export function basinRoads(r: number) {
  const d = basinDepth(r)
  const inner = route([
    [0, d - 26],
    [17, d - 31],
    [21, 0.6 * d],
    [26, 0.42 * d],
    [18.6, 0.27 * d],
    [18.8, 14],
    [19, 4],
    [19, -17],
    [13, -0.29 * d],
    [10, -0.44 * d],
    [17, -0.58 * d],
    [13, -0.69 * d],
    [0, -d + 26],
  ])
  const outer = route([
    [0, d - 28],
    [16, d - 30],
    [0.25 * r, d - 15],
    [0.43 * r, d - 11],
    [0.61 * r, 0.875 * d],
    [0.63 * r, 0.68 * d],
    [0.62 * r, 0.48 * d],
    [0.69 * r, 0.31 * d],
    [0.9 * r, 0.21 * d],
    [0.9 * r, 0],
    [0.9 * r, -0.31 * d],
    [0.86 * r, -0.56 * d],
    [0.89 * r, -0.8 * d],
    [0.8 * r, -0.9 * d],
    [0.48 * r, -0.9 * d],
    [0.27 * r, -d + 18],
    [14, -d + 31],
    [0, -d + 31],
  ])
  return { inner, outer }
}
