import * as T from 'three'
import type { Theme } from '../maps/definition'

export type GradeTheme = Theme | 'freight'

// One curated look per theme. Balance runs before the highlight rolloff;
// tone, split and vibrance are baked into a single table read after it.
// Haze and contact act on depth inside the same composite pass.
export interface Look {
  // Light colours: sun, hemisphere sky, hemisphere ground.
  sun: number
  sky: number
  ground: number
  // Sun and sky intensity scale. Lower sky raises shadow depth.
  light: readonly [sun: number, sky: number]
  balance: readonly [r: number, g: number, b: number]
  // Cool shadows / warm highlights on neutral tones. Saturated colours resist it.
  split: readonly [shadows: number, highlights: number]
  contrast: number
  // Saturation for muted tones only; team colours are already saturated.
  vibrance: number
  // Depth tint that pushes the backdrop back so near players read first.
  haze: { color: number; amount: number; start: number; end: number }
  // Contact shading strength and per-channel darkening. A lower weight leaves
  // more of that channel, so [1, 0.95, 0.86] gives cool blue creases.
  contact: { strength: number; tint: readonly [r: number, g: number, b: number] }
}

export const looks = {
  0: {
    sun: 0xfff0cf,
    sky: 0xcbeaff,
    ground: 0xa6a0d4,
    light: [1.04, 0.96],
    balance: [1.03, 1.05, 0.99],
    split: [0.1, 0.09],
    contrast: 0.16,
    vibrance: 0.14,
    haze: { color: 0xb9dcff, amount: 0.16, start: 26, end: 110 },
    contact: { strength: 0.15, tint: [1, 0.96, 0.9] },
  },
  1: {
    sun: 0xffd294,
    sky: 0xffe6db,
    ground: 0xae809d,
    light: [1.06, 0.92],
    balance: [1.09, 1.01, 0.95],
    split: [0.2, 0.15],
    contrast: 0.22,
    vibrance: 0.08,
    haze: { color: 0xf2b88f, amount: 0.2, start: 22, end: 100 },
    contact: { strength: 0.17, tint: [0.95, 1, 0.94] },
  },
  2: {
    sun: 0xbbe8ff,
    sky: 0xc9d9ff,
    ground: 0xac85f2,
    light: [0.98, 1.04],
    balance: [0.99, 1, 1.08],
    split: [0.12, -0.04],
    contrast: 0.2,
    vibrance: 0.2,
    haze: { color: 0x4a4da8, amount: 0.14, start: 24, end: 105 },
    contact: { strength: 0.16, tint: [0.96, 1, 0.92] },
  },
  cove: {
    sun: 0xffe6bc,
    sky: 0xbfe9ff,
    ground: 0xcdd6bc,
    light: [1.03, 0.98],
    balance: [1.02, 1.06, 1.04],
    split: [0.14, 0.1],
    contrast: 0.14,
    vibrance: 0.18,
    haze: { color: 0xa9dcef, amount: 0.18, start: 30, end: 140 },
    contact: { strength: 0.14, tint: [1, 0.97, 0.92] },
  },
  basin: {
    sun: 0xffe3b6,
    sky: 0xc7e9ff,
    ground: 0xf3b682,
    light: [1.05, 0.94],
    balance: [1.06, 1.02, 0.98],
    split: [0.16, 0.13],
    contrast: 0.18,
    vibrance: 0.06,
    haze: { color: 0xf0c9a2, amount: 0.22, start: 60, end: 320 },
    contact: { strength: 0.15, tint: [1, 0.94, 0.88] },
  },
  pool: {
    sun: 0xfff3d9,
    sky: 0xe6faff,
    ground: 0x94d8ed,
    light: [1, 1],
    balance: [1.01, 1.04, 1.06],
    split: [0.18, 0.115],
    contrast: 0.12,
    vibrance: 0.12,
    haze: { color: 0xc8efff, amount: 0.1, start: 30, end: 90 },
    contact: { strength: 0.145, tint: [0.98, 0.96, 0.92] },
  },
  heaven: {
    sun: 0xffe4bd,
    sky: 0xf4deff,
    ground: 0xd7b7ef,
    light: [1.02, 1.03],
    balance: [1.07, 1, 1.04],
    split: [0.12, 0.12],
    contrast: 0.1,
    vibrance: 0.1,
    haze: { color: 0xf2dcff, amount: 0.2, start: 24, end: 120 },
    contact: { strength: 0.12, tint: [0.97, 1, 0.94] },
  },
  frostline: {
    sun: 0xffcfab,
    sky: 0xb6d5ff,
    ground: 0x7f7cb8,
    light: [1, 1],
    balance: [1.02, 1, 1.04],
    split: [0.23, 0.06],
    contrast: 0.14,
    vibrance: 0.04,
    haze: { color: 0xa59cc3, amount: 0.12, start: 20, end: 95 },
    contact: { strength: 0.16, tint: [1, 0.95, 0.86] },
  },
  stormhold: {
    sun: 0xffa562,
    sky: 0xa9c4e6,
    ground: 0x5b5a63,
    light: [1, 1],
    balance: [0.96, 1, 1.05],
    split: [0.16, 0.04],
    contrast: 0.18,
    vibrance: 0.1,
    haze: { color: 0x46556a, amount: 0.12, start: 30, end: 160 },
    contact: { strength: 0.17, tint: [1, 0.95, 0.88] },
  },
  canopy: {
    sun: 0xffdf98,
    sky: 0xcbf7ff,
    ground: 0x8cbe9b,
    light: [1.06, 0.94],
    balance: [1.08, 1.06, 0.96],
    split: [0.14, 0.16],
    contrast: 0.2,
    vibrance: 0.1,
    haze: { color: 0xb8dfa8, amount: 0.17, start: 18, end: 90 },
    contact: { strength: 0.18, tint: [1, 0.93, 0.98] },
  },
  overdrive: {
    sun: 0xf3d7ff,
    sky: 0xdee7ff,
    ground: 0xbf7eef,
    light: [1, 1.02],
    balance: [1.06, 0.99, 1.08],
    split: [0.1, -0.06],
    contrast: 0.22,
    vibrance: 0.22,
    haze: { color: 0x7a5cc4, amount: 0.12, start: 40, end: 260 },
    contact: { strength: 0.15, tint: [0.94, 1, 0.92] },
  },
  bloomworks: {
    sun: 0xffe2ab,
    sky: 0xfff9ec,
    ground: 0xe6b4a1,
    light: [1.03, 0.98],
    balance: [1.07, 1.04, 0.97],
    split: [0.08, 0.14],
    contrast: 0.12,
    vibrance: 0.16,
    haze: { color: 0xffe6c8, amount: 0.15, start: 40, end: 240 },
    contact: { strength: 0.14, tint: [0.9, 0.96, 1] },
  },
  freight: {
    sun: 0xffcf98,
    sky: 0xbadeff,
    ground: 0x9588bd,
    light: [1.04, 0.95],
    balance: [1.03, 1, 1.06],
    split: [0.18, 0.12],
    contrast: 0.24,
    vibrance: 0.06,
    haze: { color: 0x5f6493, amount: 0.12, start: 24, end: 105 },
    contact: { strength: 0.19, tint: [1, 0.96, 0.88] },
  },
} as const satisfies Record<GradeTheme, Look>

const luma = (r: number, g: number, b: number) => 0.21 * r + 0.72 * g + 0.07 * b
const out = (v: number) => T.MathUtils.clamp(v, 0, 1) ** 2

// Map one linear RGB colour through the table's tone stages. Work in a
// square-root space, close to perceptual, so shadows get as many steps as highlights.
export function gradeColor(look: Look, rgb: readonly [number, number, number]) {
  let [r, g, b] = rgb.map((v) => Math.sqrt(T.MathUtils.clamp(v, 0, 1)))
  const y = luma(r, g, b)
  // Contrast on luminance only, scaling RGB together so hue stays put.
  if (y > 0) {
    const toned = T.MathUtils.lerp(y, y * y * (3 - 2 * y), look.contrast)
    r *= toned / y
    g *= toned / y
    b *= toned / y
  }
  const lit = luma(r, g, b)
  const chroma = Math.max(r, g, b) - Math.min(r, g, b)
  const boost = 1 + look.vibrance * (1 - Math.min(1, chroma * 1.6))
  r = lit + (r - lit) * boost
  g = lit + (g - lit) * boost
  b = lit + (b - lit) * boost
  const [shadows, highlights] = look.split
  const tint = (1 - chroma) * lit * (1 - lit) * (highlights * lit - shadows * (1 - lit))
  return [out(r + tint), out(g - tint * 0.18), out(b - tint)] as const
}

export const tableSize = 20

// Indexed by sqrt(linear) in the composite pass, so the output stays linear.
export function colorTable(look: Look) {
  const n = tableSize,
    bytes = new Uint8Array(n ** 3 * 4)
  let i = 0
  const step = (v: number) => (v / (n - 1)) ** 2
  for (let b = 0; b < n; b++)
    for (let g = 0; g < n; g++)
      for (let r = 0; r < n; r++) {
        const graded = gradeColor(look, [step(r), step(g), step(b)])
        // Store sqrt so 8 bits keep shadow precision; the shader squares it back.
        for (const v of graded) bytes[i++] = Math.round(255 * Math.sqrt(v))
        bytes[i++] = 255
      }
  const lut = new T.Data3DTexture(bytes, n, n, n)
  lut.minFilter = lut.magFilter = T.LinearFilter
  lut.wrapR = lut.wrapS = lut.wrapT = T.ClampToEdgeWrapping
  lut.needsUpdate = true
  return lut
}
