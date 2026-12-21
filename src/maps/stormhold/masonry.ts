import * as T from 'three'
import type { Block } from '../../arena'
import { chamferBox } from '../../propKit'
import { Shapes } from '../../shapes'
import { randomSequence } from '../../surface'

export const stoneTint = '#cfd3da',
  darkStone = '#a2a7b1',
  silver = '#c3ccd6',
  gunmetal = '#7f8a98',
  bronze = '#c69a5c',
  gold = '#ffb14a',
  cyan = '#6cf0ff'
const both = [-1, 1]
export const teamLight = (z: number) => (z > 0 ? '#58b8ff' : '#ff5a4a')

export interface Kit {
  stone: Shapes
  metal: Shapes
  glow: Shapes
}
export const kit = (): Kit => ({ stone: new Shapes(), metal: new Shapes(), glow: new Shapes() })

function slab(
  s: Shapes,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  cut = 0.06,
) {
  return s.piece(chamferBox(w, h, d, cut), x, y, z, color)
}

/** A stone wall between metal courses, with ribs and a recessed light channel. */
function wall({ stone, metal, glow }: Kit, b: Block, light: string) {
  const { x, z, w, d, h } = b
  const bottom = b.bottom ?? 0
  const alongX = w >= d
  const span = alongX ? w : d,
    thick = alongX ? d : w
  const mid = (h + bottom) / 2
  slab(stone, x, mid, z, w, h - bottom, d, stoneTint)
  slab(metal, x, h - 0.17, z, w + 0.12, 0.34, d + 0.12, silver)
  if (bottom) slab(metal, x, bottom + 0.14, z, w + 0.1, 0.28, d + 0.1, bronze)
  else slab(metal, x, 0.2, z, w + 0.14, 0.4, d + 0.14, gunmetal)
  if (span < 3 || h - bottom < 3) return
  const n = Math.max(1, Math.round(span / 3.6))
  for (const side of both)
    for (let i = 0; i <= n; i++) {
      const u = (i / n - 0.5) * (span - 0.7),
        out = (side * thick) / 2
      const px = x + (alongX ? u : out),
        pz = z + (alongX ? out : u)
      slab(metal, px, mid, pz, alongX ? 0.5 : 0.22, h - bottom, alongX ? 0.22 : 0.5, gunmetal, 0.08)
      if (bottom || i === n) continue
      const c = u + (span - 0.7) / n / 2
      // A stepped channel. The light sits behind the stone face, never on it.
      const lx = x + (alongX ? c : out),
        lz = z + (alongX ? out : c)
      const long = (span - 0.7) / n - 1.1
      if (long < 0.6) continue
      slab(metal, lx, h - 1.5, lz, alongX ? long : 0.12, 0.42, alongX ? 0.12 : long, silver, 0.05)
      glow.box(
        lx,
        h - 1.5,
        lz,
        alongX ? long - 0.24 : 0.15,
        0.09,
        alongX ? 0.15 : long - 0.24,
        light,
      )
    }
}

function pillar({ stone, metal, glow }: Kit, b: Block, light: string) {
  const { x, z, w, d, h } = b
  slab(stone, x, h / 2, z, w * 0.86, h, d * 0.86, darkStone, 0.16)
  slab(metal, x, 0.32, z, w, 0.64, d, gunmetal, 0.12)
  slab(metal, x, h - 0.3, z, w, 0.6, d, bronze, 0.14)
  if (h < 6) return
  for (const side of both) {
    slab(metal, x + side * w * 0.44, h / 2, z, 0.1, h - 1.4, d * 0.34, silver, 0.03)
    slab(metal, x, h / 2, z + side * d * 0.44, w * 0.34, h - 1.4, 0.1, silver, 0.03)
    glow.box(x + side * w * 0.485, h * 0.5, z, 0.03, h * 0.62, 0.1, light)
    glow.box(x, h * 0.5, z + side * d * 0.485, 0.1, h * 0.62, 0.03, light)
  }
}

function roof({ stone, metal, glow }: Kit, b: Block, light: string) {
  const { x, z, w, d, h } = b
  const bottom = b.bottom!
  slab(stone, x, (h + bottom) / 2, z, w, h - bottom, d, darkStone, 0.1)
  slab(metal, x, h - 0.1, z, w + 0.24, 0.26, d + 0.24, gunmetal, 0.08)
  const beams = Math.floor(w / 2.8)
  for (let i = 0; i <= beams; i++)
    slab(
      metal,
      x + (i / beams - 0.5) * (w - 0.8),
      bottom - 0.03,
      z,
      0.34,
      0.18,
      d - 0.3,
      bronze,
      0.05,
    )
  for (const side of both)
    glow.box(x + side * w * 0.3, bottom - 0.02, z, 0.13, 0.08, d * 0.72, light)
}

function deck({ stone, metal, glow }: Kit, b: Block) {
  const { x, z, w, d, h } = b
  const bottom = b.bottom!
  slab(stone, x, (h + bottom) / 2 + 0.04, z, w - 0.08, h - bottom - 0.08, d - 0.08, stoneTint, 0.04)
  const alongX = w >= d
  for (const side of both) {
    const ex = x + (alongX ? 0 : side * (w / 2 - 0.09)),
      ez = z + (alongX ? side * (d / 2 - 0.09) : 0)
    slab(
      metal,
      ex,
      (h + bottom) / 2,
      ez,
      alongX ? w : 0.22,
      h - bottom + 0.02,
      alongX ? 0.22 : d,
      silver,
      0.05,
    )
    glow.box(
      ex + (alongX ? 0 : side * 0.1),
      bottom + 0.17,
      ez + (alongX ? side * 0.1 : 0),
      alongX ? w - 1 : 0.04,
      0.05,
      alongX ? 0.04 : d - 1,
      cyan,
    )
  }
}

/** Two layers of armour split by a bright seam, drawn as loose chevrons. */
function monolith({ stone, metal, glow }: Kit, b: Block) {
  const { x, z, w, d, h } = b
  slab(stone, x, 0.35, z, w, 0.7, d, darkStone, 0.1)
  for (const side of both) {
    slab(metal, x + side * w * 0.255, h / 2 + 0.2, z, w * 0.46, h - 0.4, d * 0.86, gunmetal, 0.22)
    slab(metal, x + side * w * 0.34, h * 0.62, z, w * 0.24, h * 0.62, d * 0.98, silver, 0.12)
  }
  glow.box(x, h * 0.52, z, 0.12, h * 0.8, d * 0.6, cyan)
  for (const face of both)
    for (let i = 0; i < 4; i++)
      for (const side of both) {
        const bar = glow.box(
          x + side * 0.52,
          1.4 + i * 0.62,
          z + face * d * 0.435,
          0.62 - i * 0.09,
          0.055,
          0.03,
          cyan,
        )
        bar.rotation.z = side * 0.6
      }
}

function rubble({ stone, metal }: Kit, b: Block, seed: number) {
  const { x, z, w, d, h } = b
  const rand = randomSequence(seed)
  // Fill the collision box with a few fitted blocks, so cover reads honestly.
  const courses = Math.max(1, Math.round(h / 1.25))
  for (let j = 0; j < courses; j++) {
    const n = Math.max(1, Math.round((w >= d ? w : d) / 1.9) - (j % 2))
    const height = h / courses
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * (w >= d ? w : d)
      const width = (w >= d ? w : d) / n
      slab(
        stone,
        x + (w >= d ? u : 0),
        (j + 0.5) * height,
        z + (w >= d ? 0 : u),
        (w >= d ? width : w) - rand() * 0.08,
        height - 0.02,
        (w >= d ? d : width) - rand() * 0.08,
        rand() > 0.5 ? stoneTint : darkStone,
        0.09 + rand() * 0.1,
      )
    }
  }
  slab(metal, x, h - 0.06, z, w * 0.5, 0.14, d + 0.05, bronze, 0.04)
  for (let i = 0; i < 7; i++) {
    const side = rand() > 0.5 ? 1 : -1,
      size = 0.12 + rand() * 0.24
    const chip = slab(
      stone,
      x + side * (w / 2 + rand() * 0.7),
      size * 0.35,
      z + (rand() - 0.5) * d * 1.3,
      size * 1.6,
      size,
      size,
      darkStone,
      size * 0.2,
    )
    chip.rotation.set(rand() * 0.5, rand() * 3, rand() * 0.5)
  }
}

function container({ metal, glow }: Kit, b: Block) {
  const { x, z, w, d, h } = b
  slab(metal, x, h / 2, z, w - 0.1, h, d - 0.1, gunmetal, 0.16)
  for (const y of [0.24, h - 0.24]) slab(metal, x, y, z, w, 0.34, d, silver, 0.08)
  for (const side of both) {
    slab(metal, x + side * w * 0.3, h / 2, z, 0.3, h - 0.1, d + 0.02, bronze, 0.06)
    glow.box(x, h / 2, z + side * (d / 2 - 0.05), w * 0.34, 0.08, 0.04, gold)
    glow.box(x + side * (w / 2 - 0.05), h / 2, z, 0.04, 0.08, d * 0.4, gold)
  }
}

export function build(target: Kit, blocks: Block[]) {
  const { stone, metal, glow } = target
  for (const [i, b] of blocks.entries()) {
    const { x, z, w, d, h } = b
    const indoors = Math.abs(x) < 12 && Math.abs(z) < 14
    const home = Math.abs(z) > 27
    const light = home ? teamLight(z) : indoors ? gold : cyan
    const { kind } = b
    if (kind === 'base' || kind === 'lab') {
      wall(target, b, light)
    }
    if (kind === 'station') {
      pillar(target, b, light)
    }
    if (kind === 'canopy') {
      roof(target, b, light)
    }
    if (kind === 'walkway' || kind === 'bridge') {
      deck(target, b)
    }
    if (kind === 'relay') {
      monolith(target, b)
    }
    if (kind === 'rock') {
      rubble(target, b, 91 + i * 17)
    }
    if (kind === 'cargo') {
      container(target, b)
    }
    if (kind === 'screen') {
      const y = b.bottom ?? 0
      slab(stone, x, (h + y) / 2, z, w, h - y, d, darkStone, 0.1)
      slab(metal, x, h - 0.09, z, w + 0.06, 0.2, d + 0.06, silver, 0.06)
    }
    if (kind === 'step') {
      slab(stone, x, h / 2, z, w, h, d, stoneTint, 0.03)
      for (const side of both)
        slab(metal, x + side * (w / 2 - 0.12), h / 2 + 0.03, z, 0.26, h + 0.06, d, gunmetal, 0.03)
      if (Math.round(h / 0.24) % 3 === 0)
        glow.box(x, h - 0.09, z + Math.sign(z) * (d / 2 + 0.004), w - 0.9, 0.035, 0.02, cyan)
    }
    if (kind === 'rim' && h < 5) {
      slab(stone, x, h / 2 - 0.4, z, w, h + 0.8, d + 1.6, stoneTint, 0.1)
      slab(metal, x, h - 0.07, z, w + 0.14, 0.2, d + 1.6, silver, 0.07)
      for (let u = -d / 2 + 2; u < d / 2; u += 4) {
        slab(metal, x, h / 2, z + u, w + 0.2, h + 0.1, 0.5, gunmetal, 0.08)
        glow.box(x - Math.sign(x) * (w / 2 + 0.08), h - 0.42, z + u, 0.05, 0.07, 0.3, cyan)
      }
    }
  }
}

/** The gate wall behind each base, with bastions and a stepped keep beyond. */
export function keep({ stone, metal, glow }: Kit, radius: number, depth: number) {
  for (const s of both) {
    const team = teamLight(s)
    const face = s * (depth + 0.75)
    slab(stone, 0, 5.2, face, radius * 2 + 1.6, 11.6, 1.5, stoneTint, 0.1)
    slab(metal, 0, 10.9, face, radius * 2 + 1.8, 0.5, 1.8, silver, 0.12)
    slab(metal, 0, 6.6, face - s * 0.7, radius * 2, 0.34, 0.3, bronze, 0.08)
    // A sealed door: overlapping plates in a deep frame.
    for (const side of both) {
      slab(metal, side * 2.05, 3, face - s * 0.72, 4, 6, 0.3, gunmetal, 0.12)
      slab(metal, side * 3, 3.6, face - s * 0.86, 1.5, 4.4, 0.16, silver, 0.07)
      slab(metal, side * 4.6, 3.4, face - s * 0.86, 1, 6.8, 0.7, silver, 0.2)
      glow.box(side * 0.16, 3, face - s * 0.89, 0.07, 5.2, 0.03, team)
      glow.box(side * 4.6, 3.4, face - s * 1.23, 0.12, 5.4, 0.05, team)
      for (const u of [12.6, 19.4]) {
        slab(stone, side * u, 6.4, face - s * 0.5, 2.6, 13.4, 2, darkStone, 0.24)
        slab(metal, side * u, 13.2, face - s * 0.5, 2.9, 0.6, 2.3, silver, 0.16)
        glow.box(side * u, 7.6, face - s * 1.52, 0.16, 6.2, 0.05, team)
        // Slanted buttress caps break up the long skyline.
        const cap = slab(metal, side * u, 15, face, 1.6, 4, 1.5, gunmetal, 0.3)
        cap.rotation.x = s * 0.18
      }
      // Corner bastions step up out of the cliff.
      for (const [i, [w, h]] of [
        [9, 17],
        [6.6, 23],
        [4.2, 28],
      ].entries()) {
        slab(
          stone,
          side * (radius + 2),
          h / 2 - 4,
          s * (depth + 6),
          w,
          h + 8,
          w,
          i % 2 ? darkStone : stoneTint,
          0.4,
        )
        slab(
          metal,
          side * (radius + 2),
          h,
          s * (depth + 6),
          w + 0.4,
          0.7,
          w + 0.4,
          i % 2 ? silver : gunmetal,
          0.2,
        )
      }
      glow.box(side * (radius + 2), 25.6, s * (depth + 6 - 2.13), 0.3, 3.4, 0.06, cyan)
      glow.box(side * (radius + 2 - 2.13), 25.6, s * (depth + 6), 0.06, 3.4, 0.3, cyan)
    }
    // The keep itself. Lit slits give the scale away.
    for (const [w, h, back] of [
      [34, 18, 7],
      [22, 27, 10],
      [11, 40, 13],
    ]) {
      const z = s * (depth + back)
      slab(stone, 0, h / 2 - 4, z, w, h + 8, 8, darkStone, 0.6)
      slab(metal, 0, h - 0.3, z, w + 0.6, 0.9, 8.6, gunmetal, 0.25)
      const n = Math.floor(w / 3)
      for (let i = 0; i < n; i++)
        glow.box((i - (n - 1) / 2) * 2.7, h - 3, z - s * 4.02, 0.18, 1.7, 0.05, i % 3 ? gold : team)
    }
  }
}

// Loft a chamfered section up the height of the tower. The lowest 40 m stay
// inside the collision box; above that the blade narrows and leans over.
export function towerBlade(metal: Shapes, glow: Shapes, x: number, w: number, d: number) {
  const side = Math.sign(x)
  const rings = [
    [-1, 1.04, 1.08, 0],
    [2.2, 1.04, 1.08, 0],
    [2.9, 0.94, 0.94, 0],
    [16, 0.9, 0.92, 0],
    [17, 0.98, 0.97, 0],
    [19, 0.98, 0.97, 0],
    [20, 0.88, 0.88, 0],
    [44, 0.8, 0.82, 0],
    [62, 0.98, 0.86, 1.4],
    [66, 0.86, 0.8, 1.7],
    [96, 0.62, 0.56, 2.2],
    [128, 0.2, 0.3, -2.4],
    [146, 0.02, 0.05, -5.4],
  ]
  const section = (index: number) => {
    const [y, across, along, lean] = rings[index]
    const a = (w / 2) * across,
      b = (d / 2) * along,
      cut = Math.min(a, b) * 0.42
    const cx = x + side * lean
    return [
      [a, b - cut],
      [a - cut, b],
      [cut - a, b],
      [-a, b - cut],
      [-a, cut - b],
      [cut - a, -b],
      [a - cut, -b],
      [a, cut - b],
    ].map(([px, pz]) => new T.Vector3(cx + px, y, pz))
  }
  const position: number[] = []
  for (let i = 1; i < rings.length; i++) {
    const low = section(i - 1),
      high = section(i)
    for (let k = 0; k < 8; k++) {
      const n = (k + 1) % 8
      for (const v of [low[k], low[n], high[n], low[k], high[n], high[k]])
        position.push(v.x, v.y, v.z)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.computeVertexNormals()
  // The section runs clockwise seen from above, so the faces need turning out.
  const normal = new T.Vector3().fromBufferAttribute(geometry.attributes['normal'], 0)
  const out = new T.Vector3(position[0] - x, 0, position[2])
  if (normal.dot(out) < 0) {
    for (let i = 0; i < position.length; i += 9)
      for (let j = 0; j < 3; j++) {
        const held = position[i + 3 + j]
        position[i + 3 + j] = position[i + 6 + j]
        position[i + 6 + j] = held
      }
    geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    geometry.computeVertexNormals()
  }
  metal.piece(geometry, 0, 0, 0, silver)
  // Power runs up the faces that look at the beam, and out to the courtyards.
  const inner = x - side * w * 0.5
  for (const z of [-1.7, 0, 1.7])
    glow.box(inner + side * 0.24, z ? 27 : 31, z, 0.12, z ? 13 : 24, z ? 0.09 : 0.22, cyan)
  for (const end of both) {
    glow.box(x, 10.2, end * d * 0.462, 0.16, 11, 0.06, cyan)
    for (const k of both) glow.box(x + k * 0.72, 11.4, end * d * 0.462, 0.07, 6, 0.06, cyan)
    for (let i = 0; i < 5; i++) {
      const fin = metal.piece(
        chamferBox(w * 0.7 - i * 0.3, 0.4, 0.9, 0.12),
        x,
        23 + i * 3.8,
        end * d * 0.42,
        gunmetal,
      )
      fin.rotation.x = end * 0.3
    }
  }
}
