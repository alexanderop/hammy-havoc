// Presentation only. Nothing here may feed collision, targeting or scoring.

export type MoteKind = 'leaf' | 'petal' | 'confetti' | 'glow' | 'fluff' | 'streak'
export interface MoteLayer {
  kind: MoteKind
  count: number
  colors: readonly string[]
  /** Billboard or card size in metres. */
  size: number
  /** Height band in metres. Relative to the camera when `follow` is set. */
  band: readonly [number, number]
  /** Vertical drift in m/s: positive rises, negative falls. */
  lift: number
  /** Share of the wind speed the layer carries. Heavy grit lags, petals ride the gusts. */
  carry: number
  follow?: boolean
}
export interface Biome {
  /** Prevailing downwind heading in radians on the XZ plane. */
  heading: number
  /** Mean wind speed in m/s. Gusts add up to 70%. */
  speed: number
  motes: readonly MoteLayer[]
  /** Multiply tint, its strength in 0..1, blob size in metres and the share of wind it travels at. */
  shade?: { tint: string; strength: number; cell: number; drift: number }
  grass?: { base: string; tips: readonly string[]; count: number; height: number }
  pennants?: readonly string[]
}

/**
 * Wind strength in 0..1 from three incommensurate swells. It lulls for a few seconds,
 * then builds into gusts long enough to read on grass and flags.
 */
export function gust(time: number) {
  const swell =
    Math.sin(time * 0.31) * 0.5 +
    Math.sin(time * 0.73 + 1.7) * 0.32 +
    Math.sin(time * 1.9 + 0.4) * 0.18
  return Math.min(1, Math.max(0, 0.42 + swell * 0.62))
}

/** Heading veers up to about ±0.3 rad around the prevailing direction. */
export function veer(heading: number, time: number) {
  return heading + Math.sin(time * 0.083) * 0.22 + Math.sin(time * 0.21 + 2.1) * 0.09
}

/**
 * Ambient time advances only with drawn frames, so pausing or a hidden tab never jumps
 * the scenery on return. Reduced motion freezes it.
 */
export class AmbientClock {
  time = 0
  private last: number | undefined
  advance(now: number, motion: boolean) {
    const dt = this.last === undefined ? 0 : Math.min(0.1, Math.max(0, now - this.last))
    this.last = now
    if (motion) this.time += dt
    return motion ? dt : 0
  }
}

/** Integrates wind so drifting motes never snap when the gust changes speed. */
export class Wind {
  readonly clock = new AmbientClock()
  strength = 0
  x = 0
  z = 0
  travelX = 0
  travelZ = 0
  constructor(readonly biome: Pick<Biome, 'heading' | 'speed'>) {
    this.step(0)
  }
  advance(now: number, motion: boolean) {
    const dt = this.clock.advance(now, motion)
    this.step(dt)
    return dt
  }
  private step(dt: number) {
    const t = this.clock.time
    this.strength = gust(t)
    const heading = veer(this.biome.heading, t)
    this.x = Math.cos(heading)
    this.z = Math.sin(heading)
    const speed = this.biome.speed * (0.65 + 0.7 * this.strength)
    // Wrap well inside float precision. Shaders wrap positions around the camera anyway.
    this.travelX = (this.travelX + this.x * speed * dt) % 4096
    this.travelZ = (this.travelZ + this.z * speed * dt) % 4096
  }
}

/**
 * Tileable fractal value noise for cloud and leaf shade. Values cover 0..255 and wrap on
 * both axes, so the texture can scroll forever without a seam.
 */
export function cloudField(size: number, seed: number) {
  const random = prng(seed)
  const values = new Float32Array(size * size)
  let amplitude = 1,
    total = 0
  for (let period = 4; period <= size / 2; period *= 2) {
    const lattice = Array.from({ length: period * period }, random)
    const at = (x: number, y: number) => lattice[(y % period) * period + (x % period)] ?? 0
    const cell = size / period
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const gx = x / cell,
          gy = y / cell
        const ix = Math.floor(gx),
          iy = Math.floor(gy)
        const fx = smooth(gx - ix),
          fy = smooth(gy - iy)
        const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx
        const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx
        values[y * size + x] = (values[y * size + x] ?? 0) + (top + (bottom - top) * fy) * amplitude
      }
    total += amplitude
    amplitude *= 0.5
  }
  let low = Infinity,
    high = -Infinity
  for (const v of values) {
    low = Math.min(low, v)
    high = Math.max(high, v)
  }
  const bytes = new Uint8Array(size * size)
  for (const [i, v] of values.entries())
    bytes[i] = Math.round(((v - low) / (high - low || total)) * 255)
  return bytes
}
function prng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}
function smooth(t: number) {
  return t * t * (3 - 2 * t)
}

/** Sample points on open floor for tufts, biased towards the foot of walls and planters. */
export function tuftSpots(
  blocks: readonly { x: number; z: number; w: number; d: number; h: number; bottom?: number }[],
  radius: number,
  depth: number,
  count: number,
  seed: number,
) {
  const random = prng(seed)
  const grounded = blocks.filter((b) => (b.bottom ?? 0) <= 0.05 && b.h > 0.2)
  const spots: { x: number; z: number }[] = []
  for (let attempt = 0; attempt < count * 12 && spots.length < count; attempt++) {
    const x = (random() * 2 - 1) * (radius - 0.5),
      z = (random() * 2 - 1) * (depth - 0.5)
    let gap = Infinity
    for (const b of grounded) {
      const dx = Math.abs(x - b.x) - b.w / 2,
        dz = Math.abs(z - b.z) - b.d / 2
      gap = Math.min(gap, Math.hypot(Math.max(dx, 0), Math.max(dz, 0)))
      if (dx < 0.15 && dz < 0.15) gap = -1
      if (gap < 0) break
    }
    const edge = Math.min(radius - Math.abs(x), depth - Math.abs(z))
    gap = Math.min(gap, edge)
    if (gap < 0) continue
    // Dense in a 1.5 m skirt, sparse in the open so lanes stay clean.
    if (random() > (gap < 1.5 ? 0.9 : 0.06)) continue
    spots.push({ x, z })
  }
  return spots
}

/** Classic islands end in a curb at `radius` with a post every `step` along each edge. */
export function curbPosts(radius: number) {
  const segments = Math.round(radius / 4.4)
  return { segments, step: (radius * 2) / (2 * segments + 1), top: 0.56 }
}

/**
 * Pennant feet on real perimeter scenery: the top of a court's rim wall, or a classic
 * curb post. Corners first, then two midpoints.
 */
export function pennantMounts(
  blocks: readonly { kind?: string; x: number; z: number; w: number; d: number; h: number }[],
  radius: number,
  depth: number,
) {
  const rims = blocks.filter((b) => b.kind === 'rim')
  const sides = rims.filter((b) => b.d > b.w),
    ends = rims.filter((b) => b.w > b.d)
  const court = sides.length > 0 && ends.length > 0
  const { segments, step, top } = curbPosts(radius)
  const x = court ? Math.max(...sides.map((b) => Math.abs(b.x))) : radius,
    z = court ? Math.max(...ends.map((b) => Math.abs(b.z))) : depth
  // Corners use the last post or the end of a side rim. Some rims leave the corner square open.
  const corner = court
    ? Math.min(z, ...sides.map((b) => Math.abs(b.z) + (b.d - b.w) / 2))
    : segments * step
  const base = court ? Math.min(...rims.map((b) => b.h)) : top
  // Court ends carry gantries and pit buildings. Their side walls stay clear.
  const middle = court
    ? [
        { x: -x, z: 0 },
        { x, z: 0 },
      ]
    : [
        { x: 0, z: -z },
        { x: 0, z },
      ]
  return [
    { x: -x, z: -corner },
    { x, z: -corner },
    { x: -x, z: corner },
    { x, z: corner },
    ...middle,
  ].map((spot) => ({ ...spot, base }))
}
