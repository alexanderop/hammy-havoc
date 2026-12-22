import type { ArenaDefinition } from './maps/definition'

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

// Cove, Sunspire and Splash Club own their environments.
export type AmbientTheme =
  Exclude<ArenaDefinition['theme'], 'cove' | 'basin' | 'pool'> | 'freight' | 'shore'

export const biomes: Record<AmbientTheme, Biome> = {
  // Skyfall: a breezy meadow with clouds crossing the court.
  0: {
    heading: 0.62,
    speed: 2.3,
    motes: [
      {
        kind: 'leaf',
        count: 64,
        colors: ['#6fb52f', '#a7d43e', '#e2c94a'],
        size: 0.15,
        band: [0.4, 7],
        lift: -0.35,
        carry: 0.9,
      },
      {
        kind: 'fluff',
        count: 46,
        colors: ['#fffbe8', '#fff1b0'],
        size: 0.05,
        band: [0.3, 4],
        lift: 0.05,
        carry: 1,
      },
    ],
    shade: { tint: '#6f84b8', strength: 0.26, cell: 30, drift: 0.8 },
    pennants: ['#ff9323', '#fff3d6'],
  },
  // Ember Canyon: hot crosswind lifting sand across the floor.
  1: {
    heading: -0.9,
    speed: 3.6,
    motes: [
      {
        kind: 'streak',
        count: 120,
        colors: ['#ffd9a0', '#f2b67a'],
        size: 0.55,
        band: [0.04, 0.7],
        lift: 0,
        carry: 1.2,
      },
      {
        kind: 'fluff',
        count: 60,
        colors: ['#ffcf8a', '#e8a066'],
        size: 0.035,
        band: [0.1, 3],
        lift: 0.02,
        carry: 1,
      },
    ],
    shade: { tint: '#8a6276', strength: 0.22, cell: 36, drift: 0.8 },
    pennants: ['#ffbd44', '#c4452f'],
  },
  // Neon Nights: still night air with glowing pollen and loose petals.
  2: {
    heading: 0.3,
    speed: 1.1,
    motes: [
      {
        kind: 'glow',
        count: 60,
        colors: ['#9ffcff', '#ff7bd8'],
        size: 0.09,
        band: [0.3, 4.5],
        lift: 0.08,
        carry: 0.5,
      },
      {
        kind: 'petal',
        count: 44,
        colors: ['#ff8ade', '#ffcefc'],
        size: 0.1,
        band: [0.4, 6],
        lift: -0.25,
        carry: 0.8,
      },
    ],
  },
  // Shipwreck: sea wind, and ash from the hull that will not stop burning.
  shore: {
    heading: 0.95,
    speed: 3,
    motes: [
      {
        kind: 'fluff',
        count: 70,
        colors: ['#6d6470', '#8f8790'],
        size: 0.045,
        band: [0.3, 7],
        lift: -0.12,
        carry: 1,
      },
      {
        kind: 'streak',
        count: 50,
        colors: ['#e9cfa6', '#c9a980'],
        size: 0.4,
        band: [0.04, 0.4],
        lift: 0,
        carry: 1.2,
      },
    ],
    shade: { tint: '#6f84b8', strength: 0.2, cell: 34, drift: 0.8 },
  },
  // Switchyard: soot and furnace sparks over the rails.
  freight: {
    heading: 1.9,
    speed: 2.6,
    motes: [
      {
        kind: 'glow',
        count: 50,
        colors: ['#ffb057', '#ff6a2a'],
        size: 0.06,
        band: [0.3, 8],
        lift: 0.55,
        carry: 0.7,
      },
      {
        kind: 'streak',
        count: 64,
        colors: ['#8d91a8', '#6c6f84'],
        size: 0.4,
        band: [0.04, 0.5],
        lift: 0,
        carry: 1.1,
      },
    ],
    pennants: ['#ff8a1c', '#f4f4f4'],
  },
  // Hamster Heaven is a bedroom: barely moving air and bedding fluff.
  heaven: {
    heading: 0,
    speed: 0.3,
    motes: [
      {
        kind: 'fluff',
        count: 54,
        colors: ['#fff3dc', '#ffe0b8'],
        size: 0.07,
        band: [0.3, 5],
        lift: -0.03,
        carry: 1,
      },
    ],
  },
  // Canopy: leaves spiralling from the crown, fireflies in the undergrowth.
  canopy: {
    heading: 0.8,
    speed: 1.4,
    motes: [
      {
        kind: 'leaf',
        count: 84,
        colors: ['#5aa83a', '#9fd04a', '#d8b83a', '#c2763a'],
        size: 0.17,
        band: [0.3, 12],
        lift: -0.55,
        carry: 0.6,
      },
      {
        kind: 'glow',
        count: 36,
        colors: ['#fff7a0', '#c8ff7a'],
        size: 0.07,
        band: [0.3, 2.6],
        lift: 0.02,
        carry: 0.25,
      },
    ],
    // Leaf shadow rather than cloud: small cells, deeper green.
    shade: { tint: '#55806e', strength: 0.26, cell: 9, drift: 0.12 },
    grass: { base: '#3d6e2e', tips: ['#7fcf44', '#a8dc52', '#5fae3e'], count: 360, height: 0.42 },
  },
  // Overdrive: a stadium with confetti hanging over the track.
  overdrive: {
    heading: -0.4,
    speed: 1.8,
    motes: [
      {
        kind: 'confetti',
        count: 120,
        colors: ['#ff4fd8', '#3ff5ff', '#ffe34a', '#ffffff'],
        size: 0.09,
        band: [0.6, 9],
        lift: -0.45,
        carry: 0.8,
      },
    ],
    pennants: ['#bf7eef', '#3ff5ff'],
  },
  // Bloomworks: a working garden with petals and pollen on a warm breeze.
  bloomworks: {
    heading: 1.1,
    speed: 1.9,
    motes: [
      {
        kind: 'petal',
        count: 100,
        colors: ['#ffd1e6', '#fff6f0', '#ffb347'],
        size: 0.11,
        band: [0.3, 7],
        lift: -0.3,
        carry: 0.9,
      },
      {
        kind: 'fluff',
        count: 50,
        colors: ['#fff39c'],
        size: 0.045,
        band: [0.3, 3.5],
        lift: 0.04,
        carry: 1,
      },
    ],
    shade: { tint: '#7184a8', strength: 0.24, cell: 32, drift: 0.8 },
    pennants: ['#ffcc33', '#ff6f61'],
  },
  // Frostline: spindrift sweeping past at chest height, no floor below.
  frostline: {
    heading: 2.4,
    speed: 4.2,
    motes: [
      {
        kind: 'streak',
        count: 140,
        colors: ['#eef5ff', '#cfe0ff'],
        size: 0.8,
        band: [-1.6, 2.4],
        lift: -0.1,
        carry: 1.3,
        follow: true,
      },
    ],
  },
  // Stormhold: sea spray blown over the parapet.
  stormhold: {
    heading: 0.5,
    speed: 4.6,
    motes: [
      {
        kind: 'fluff',
        count: 60,
        colors: ['#b8cbe0', '#8fa9c6'],
        size: 0.05,
        band: [0.3, 6],
        lift: 0.2,
        carry: 1.2,
      },
    ],
  },
}

export function biome(definition: Pick<ArenaDefinition, 'theme' | 'architecture'>) {
  if (definition.architecture) return biomes[definition.architecture]
  const { theme } = definition
  return theme === 'cove' || theme === 'basin' || theme === 'pool' ? undefined : biomes[theme]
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
