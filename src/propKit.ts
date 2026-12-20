import * as T from 'three'
import { assetMaterial } from './finish'
import { surfaceMaterial, type Finish, type Palette } from './materials'
import { Shapes } from './shapes'

// Gameplay props share the Blender gear finish: per-part roughness and metal,
// projected wear, painted markings and baked contact shading, still one draw
// per batch. Emissive trim rides in the same draw through the glow attribute.
export type Contact = {
  // Local height of the surface the prop stands on.
  floor?: number
  // How far above the floor the contact shade fades out.
  reach?: number
  // Brightness kept right at the floor.
  depth?: number
}

const tau = Math.PI * 2

// Shade a merged batch towards its footing and under its overhangs.
export function contactShade(
  geo: T.BufferGeometry,
  { floor = 0, reach = 0.35, depth = 0.52 }: Contact = {},
) {
  const { position, normal, color } = geo.attributes
  if (!color) return
  for (let i = 0; i < position.count; i++) {
    const rise = T.MathUtils.smoothstep(position.getY(i) - floor, 0, reach)
    const under = normal && normal.getY(i) < -0.5 ? 0.72 : 1
    const shade = (depth + (1 - depth) * rise) * under
    color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade)
  }
}

// Node tests have no canvas for the shared wear tile; the batch keeps its
// physical finish without it.
export function kitMaterial() {
  return typeof document === 'undefined' ? surfaceMaterial() : assetMaterial()
}

// A box with one flat cut per edge and corner: 44 triangles where a one-segment
// RoundedBoxGeometry spends 108. Each cut carries the normals of the faces it
// joins, so interpolation rolls the highlight across it like a rounded edge.
export function chamferBox(w: number, h: number, d: number, r: number) {
  const half = [w / 2, h / 2, d / 2]
  const edge = Math.min(r, ...half)
  const inner = half.map((v) => v - edge)
  const position: number[] = [],
    normal: number[] = []
  const signs = [-1, 1]
  const corner = (axis: number, at: readonly number[]) => {
    const p = at.map((s, j) => s * (inner[j] + (j === axis ? edge : 0)))
    return { p, n: at.map((s, j) => (j === axis ? s : 0)) }
  }
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  // Wind each triangle to face away from the box centre.
  function triangle(out: readonly number[], ...v: ReturnType<typeof corner>[]) {
    a.fromArray(v[0].p)
    b.fromArray(v[1].p).sub(a)
    c.fromArray(v[2].p).sub(a)
    if (b.cross(c).dot(a.fromArray(out)) < 0) v.reverse()
    for (const { p, n } of v) {
      position.push(...p)
      normal.push(...n)
    }
  }
  const quad = (out: readonly number[], ...v: ReturnType<typeof corner>[]) => {
    triangle(out, v[0], v[1], v[2])
    triangle(out, v[0], v[2], v[3])
  }
  for (let k = 0; k < 3; k++) {
    const u = (k + 1) % 3,
      v = (k + 2) % 3
    for (const s of signs) {
      const at = (su: number, sv: number) => {
        const p = [0, 0, 0]
        p[k] = s
        p[u] = su
        p[v] = sv
        return p
      }
      const out = at(0, 0)
      // Face panel.
      quad(
        out,
        corner(k, at(-1, -1)),
        corner(k, at(1, -1)),
        corner(k, at(1, 1)),
        corner(k, at(-1, 1)),
      )
      // Edge strip towards the +/- u face, shared by no other k.
      for (const su of signs)
        quad(
          at(su, 0),
          corner(k, at(su, -1)),
          corner(k, at(su, 1)),
          corner(u, at(su, 1)),
          corner(u, at(su, -1)),
        )
    }
  }
  for (const x of signs)
    for (const y of signs)
      for (const z of signs) {
        const at = [x, y, z]
        triangle(at, corner(0, at), corner(1, at), corner(2, at))
      }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  return geometry
}

export class Kit extends Shapes {
  private readonly glowing = new Map<T.Mesh, number>()

  // A chamfered box. The default bevel catches a highlight on every edge.
  bevel(x: number, y: number, z: number, w: number, h: number, d: number, c: string, r = 0) {
    const edge = r || Math.min(0.045, Math.min(w, h, d) * 0.22)
    return this.piece(chamferBox(w, h, d, edge), x, y, z, c)
  }

  // Paint an emissive part into the same draw as the housing.
  glow(mesh: T.Mesh, power = 1.4) {
    this.glowing.set(mesh, power)
    return mesh
  }

  // Raised hex heads with a dark washer, laid flat on a deck.
  bolts(x: number, y: number, z: number, radius: number, count: number, size = 0.035) {
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count,
        u = x + radius * Math.sin(a),
        v = z + radius * Math.cos(a)
      this.cylinder(u, y + size * 0.12, v, size * 1.35, size * 0.24, '#141b22', size * 1.35, 8)
      this.cylinder(u, y + size * 0.38, v, size, size * 0.5, '#9aa7ad', size, 6).rotation.y = a
    }
  }

  // Painted hazard band: alternating slanted tiles along local X.
  hazard(
    x: number,
    y: number,
    z: number,
    length: number,
    width: number,
    yaw = 0,
    colors: [string, string] = ['#ffbb25', '#1a222b'],
  ) {
    const tiles = Math.max(2, Math.round(length / (width * 1.2)))
    const step = length / tiles,
      cos = Math.cos(yaw),
      sin = Math.sin(yaw)
    for (let i = 0; i < tiles; i++) {
      const u = (i + 0.5) * step - length / 2
      const tile = this.box(x + cos * u, y, z - sin * u, step * 0.98, 0.012, width, colors[i % 2])
      tile.rotation.y = yaw
    }
  }

  // A painted arrow head made of two strokes, pointing along local -Z.
  chevron(x: number, y: number, z: number, size: number, yaw: number, color: string) {
    for (const k of [-1, 1]) {
      const stroke = this.box(0, 0, 0, size * 0.22, 0.012, size * 0.72, color)
      const u = k * size * 0.2,
        v = size * 0.08
      stroke.position.set(
        x + Math.cos(yaw) * u + Math.sin(yaw) * v,
        y,
        z - Math.sin(yaw) * u + Math.cos(yaw) * v,
      )
      stroke.rotation.set(0, yaw + k * 0.68, 0, 'YXZ')
    }
  }

  // A ring of rubber bumpers around a disc, spaced by steel lugs.
  bumpers(y: number, radius: number, count: number, h: number, rubber: string, lug: string) {
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count
      const chord = ((radius * tau) / count) * 0.7
      this.bevel(
        radius * Math.sin(a),
        y,
        radius * Math.cos(a),
        chord,
        h,
        h * 1.6,
        rubber,
        h * 0.4,
      ).rotation.y = a
      const b = a + Math.PI / count
      this.bevel(
        radius * Math.sin(b),
        y,
        radius * Math.cos(b),
        h * 0.9,
        h * 1.08,
        h * 1.2,
        lug,
        h * 0.18,
      ).rotation.y = b
    }
  }

  // Merge into one PBR draw with the gear finish and baked contact shading.
  kit(parent: T.Object3D, palette: Palette = {}, contact?: Contact | false, fallback?: Finish) {
    for (const piece of this.pieces) {
      const count = piece.geometry.attributes['position'].count,
        glow = new Float32Array(count * 3),
        power = this.glowing.get(piece)
      if (power) {
        const lit = piece.material.color.clone().multiplyScalar(power)
        for (let i = 0; i < count; i++) lit.toArray(glow, i * 3)
        // The housing colour still lights a little; the glow carries the hue.
        piece.material.color.multiplyScalar(0.25)
      }
      piece.geometry.setAttribute('glow', new T.BufferAttribute(glow, 3))
    }
    this.glowing.clear()
    const mesh = this.pbr(parent, palette, fallback)
    mesh.material.dispose()
    mesh.material = kitMaterial()
    if (contact !== false) contactShade(mesh.geometry, contact)
    return mesh
  }
}

// One reusable supply crate: bevelled shell, banded corners, latches and a
// painted cross. The local origin is the crate centre.
export function supplyCrate(
  kit: Kit,
  w: number,
  h: number,
  d: number,
  body: string,
  band: string,
  mark: string,
) {
  const edge = Math.min(w, h, d)
  kit.bevel(0, 0, 0, w * 0.96, h * 0.94, d * 0.96, body, edge * 0.08)
  // Corner guards keep the crate silhouette crisp at distance.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const g = edge * 0.17
      kit.bevel(sx * (w / 2 - g / 2), 0, sz * (d / 2 - g / 2), g, h, g, '#2a3440', g * 0.28)
      for (const sy of [-1, 1])
        kit.bevel(
          sx * (w / 2 - g * 0.6),
          sy * (h / 2 - g * 0.6),
          sz * (d / 2 - g * 0.6),
          g * 1.2,
          g * 1.2,
          g * 1.2,
          '#a1b0b6',
          g * 0.3,
        )
    }
  // A wrap-around band with recessed rubber grips on the sides.
  kit.bevel(0, 0, 0, w * 0.99, h * 0.36, d * 0.99, band, edge * 0.03)
  for (const sx of [-1, 1]) {
    kit.bevel(sx * w * 0.5, h * 0.27, 0, edge * 0.05, h * 0.09, d * 0.42, '#22282e', 0.006)
    // Latches straddle the lid seam.
    for (const sz of [-1, 1])
      kit.bevel(sx * w * 0.5, h * 0.33, sz * d * 0.22, edge * 0.06, h * 0.15, d * 0.09, '#677788')
  }
  kit.box(0, h * 0.33, 0, w * 0.97, h * 0.018, d * 0.97, '#0d1218')
  // Painted cross on the lid and both faces.
  const arm = edge * 0.48,
    bar = edge * 0.13
  kit.box(0, h * 0.471, 0, arm, 0.008, bar, mark)
  kit.box(0, h * 0.471, 0, bar, 0.008, arm, mark)
  for (const sz of [-1, 1]) {
    kit.box(0, -h * 0.02, sz * d * 0.495, arm * 0.8, bar * 0.8, 0.008, mark)
    kit.box(0, -h * 0.02, sz * d * 0.495, bar * 0.8, arm * 0.8, 0.008, mark)
  }
}

// Finishes shared by the prop kit. Colours map to surfaces per model.
export const kitPalette: Palette = {
  '#141b22': 'rubber',
  '#22282e': 'rubber',
  '#9aa7ad': 'brushed',
  '#a1b0b6': 'polished',
  '#677788': 'brushed',
  '#2a3440': 'graphite',
  '#0d1218': 'rubber',
}
