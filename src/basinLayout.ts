import { basinFloor, type WadingBasin } from './wading.ts'
import type { Block, Pilot, Point } from './arena.ts'

// Keep a long approach to each outpost, even on the smallest layout.
export const basinDepth = (radius: number) => radius + 32
export const turbineAngle = 0.56
export const turbineHubOffset = 3

export function airstrips(depth: number) {
  return [1, -1].map((sign) => ({
    x: 21 * sign,
    z: (depth - 10) * sign,
    yaw: sign === 1 ? 0 : Math.PI,
  }))
}

// Both the terrain mesh and the authoritative simulation use these smooth
// ridges. Keep the outposts, landing sites and spawns level.
export function basinHeight(x: number, z: number, radius: number) {
  const depth = basinDepth(radius)
  const u = Math.abs(x) / radius,
    v = (x < 0 ? -z : z) / depth
  if (u > 0.94 || Math.abs(v) > 0.83) return 0
  // A pair of rounded rises interrupts the end-to-end view at ground level.
  // Leave the central control point and both vehicle bays level.
  const roll = 1 - (x / 13) ** 2 - ((Math.abs(z) - depth * 0.36) / 13) ** 2
  const road = 2.3 * Math.max(0, roll) ** 2
  if (u < 0.115) return road
  const shoulder = 1 - ((u - 0.321) / 0.196) ** 2 - ((v + 0.225) / 0.284) ** 2
  const crest = 1 - ((u - 0.756) / 0.176) ** 2 - ((v - 0.142) / 0.38) ** 2
  const dune = 1 - ((u - 0.482) / 0.242) ** 2 - ((v - 0.64) / 0.178) ** 2
  return (
    road +
    2.85 * Math.max(0, shoulder) ** 2 +
    3.8 * Math.max(0, crest) ** 2 +
    2.35 * Math.max(0, dune) ** 2
  )
}

export type Terrain = Block[] & { basinRadius?: number; basin?: WadingBasin; suspended?: boolean }
export function floorHeight(blocks: Terrain, x: number, z: number) {
  // Suspended maps supply their own solid deck blocks at y = 0.
  if (blocks.basin) return basinFloor(blocks.basin, x, z)
  if (blocks.suspended) return -30
  return blocks.basinRadius ? basinHeight(x, z, blocks.basinRadius) : 0
}

export function basinLayout(r: number): Terrain {
  const blocks: Terrain = []
  blocks.basinRadius = r
  for (const sign of [-1, 1]) {
    const add = (
      x: number,
      z: number,
      w: number,
      d: number,
      h: number,
      kind: Block['kind'] = 'rock',
      breakable?: Block['breakable'],
    ) => {
      blocks.push({ x: x * sign, z: z * sign, w, d, h, kind, ...(breakable && { breakable }) })
    }
    const d = basinDepth(r)
    const home = d - 18
    for (const x of [-9, 9]) {
      add(x, home, 9, 12, 4.8, 'base')
      for (let i = 1; i <= 20; i++) add(x, home + 14 - (i - 0.5) * 0.4, 4, 0.4, 0.24 * i, 'step')
    }
    // Two staggered islands split the low road from the longer banked turns.
    add(9, 10, 8, 8, 3.8, 'rock', 'masonry')
    add(11.9, 14.4, 6, 3.4, 1.58, 'rock', 'alloy')
    add(-0.37 * r, 0.33 * d, 8.5, 9, 7.3)
    add(-0.41 * r, 0.26 * d, 6, 7, 4.2)
    // Elevated cross-valley destination. A lower shelf leads off the point.
    add(0.53 * r, 0.1 * r, 13, 16, 6.6)
    add(0.5 * r, 0.1 * r - 10, 9, 5, 3.3)
    add(0.53 * r + 10.2, 0.1 * r + 6, 10, 8, 9.3)
    add(0.55 * r, -0.51 * d, 13, 10, 5.4)
    add(-0.46 * r, -0.65 * d, 9, 11, 6.1)
    add(0.79 * r, 0.4 * d, 8, 13, 8.1)
    // Break up the wider return lanes without blocking the center track.
    add(-0.67 * r, 0.58 * d, 10, 8, 5.3)
    add(-0.66 * r + 4, 0.58 * d - 5, 6, 6, 2.7)
    // A flat deck links two sandstone abutments above the east and west
    // service roads. Its underside is high enough for level Kestrel flight.
    const z = 0.56 * d,
      far = 0.46 * r
    add(10, z, 7, 10, 10.4)
    add(10, z + 6, 6, 4, 5.2)
    add(far, z, 10, 11, 10.4)
    add(far + 4, z - 6, 8, 7, 5.6)
    blocks.push({
      kind: 'bridge',
      x: (sign * (10 + far)) / 2,
      z: z * sign,
      w: far - 10,
      d: 6.4,
      bottom: 8.4,
      h: 10.4,
    })
    // The block height is also the center of the turbine rotor.
    add(0.44 * r, 0.798 * d, 3.8, 3.8, 42, 'turbine')
    add(0.36 * r, 0.36 * d, 3.8, 3.8, 40, 'turbine')
    add(-0.46 * r, 0.63 * d, 3.8, 3.8, 44, 'turbine')
    add(0.33 * r, 0.74 * d, 7.4, 8.5, 4.4)
    add(-0.29 * r, 0.72 * d, 9, 10, 6.8)
    add(-0.32 * r, 0.72 * d - 6, 7, 5, 3.3)
    add(0.57 * r, 0.315 * d, 8, 11, 5.7)
    add(-0.66 * r, 0.08 * d, 9, 12, 8.2)
    add(-0.8 * r, 0.195 * r, 8, 14, 12.25)
    const span = r * 0.2 + 3
    blocks.push({
      kind: 'arch',
      x: -(0.8 * r + span / 2) * sign,
      z: 0.195 * r * sign,
      w: span,
      d: 12,
      bottom: 7.6,
      h: 11.6,
    })
    add(0.79 * r, 0.78 * d, 12, 10, 6)
    add(0.7 * r, -0.78 * d, 11, 12, 4.3)
  }
  return blocks
}

export function ridgeGates(radius: number) {
  return [-1, 1].map((sign) => ({
    sign,
    entry: { x: sign * 9, y: 4.8, z: sign * (basinDepth(radius) - 18) },
    exit: { x: sign * 0.53 * radius, y: 6.6, z: sign * (0.1 * radius + 3.4) },
  }))
}
export type RidgeGate = ReturnType<typeof ridgeGates>[number]
export function crossGate(p: Pilot, gates: RidgeGate[], pilots: Pilot[]) {
  if (p.dead || p.ride >= 0 || p.warp) return
  for (const { entry, exit } of gates) {
    if (Math.abs(p.p.y - entry.y) > 1.65 || Math.hypot(p.p.x - entry.x, p.p.z - entry.z) > 1.46)
      continue
    for (const x of [0, 2.1, -2.1, 4.2, -4.2]) {
      const spot: Point = { ...exit, x: exit.x + x }
      if (
        pilots.some(
          (other) =>
            other !== p &&
            !other.dead &&
            Math.abs(other.p.y - spot.y) < 2 &&
            Math.hypot(other.p.x - spot.x, other.p.z - spot.z) < 1.7,
        )
      )
        continue
      p.p = spot
      p.v = { x: 0, y: 0, z: 0 }
      p.zoom = p.jet = false
      p.warp = 0.85
      return
    }
  }
}
