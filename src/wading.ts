export type WadingBasin = {
  x: number
  z: number
  laneDepth: number
  wellDepth: number
  boardZ: number
}

// A low lip around all four sides keeps every approach traversable. Entry
// treads at the short ends are shallow enough for continuous ground movement.
export function basinFloor(pool: WadingBasin, x: number, z: number) {
  const edge = pool.x - Math.abs(x),
    end = pool.z - Math.abs(z)
  if (edge <= 0 || end <= 0) return 0
  const steps = Math.min(4, Math.ceil(end * 2))
  const well = Math.max(
    0,
    1 - Math.hypot((x - Math.sign(z) * 5) / 3, (Math.abs(z) - pool.boardZ) / 3),
  )
  return -Math.min(
    0.15 + edge * 0.57,
    steps < 4 ? steps * 0.18 : 0.54 + (end - 1.5) * 0.24,
    pool.laneDepth + well * well * (pool.wellDepth - pool.laneDepth),
  )
}
