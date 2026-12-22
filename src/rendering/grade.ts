import * as T from 'three'

// One curated look per map, in its look.ts. Balance runs before the highlight rolloff;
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
