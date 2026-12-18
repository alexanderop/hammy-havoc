import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint, texture } from '../../surface'
import type { Shapes } from '../../shapes'

const ink = '#152038',
  ceramic = '#d5e0eb',
  steel = '#617797'
const sides = [-1, 1]
const ice = '#60faff'

// A mountain crest cut by the star over the pass. The same mark appears
// on the tower and inside the gallery where the skyline is hidden.
function enamel(side: number, color: string) {
  const c = paint(384, 768)
  const polygon = (fill: string, ...points: number[][]) => {
    c.fillStyle = fill
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.closePath()
    c.fill()
  }
  c.fillStyle = ink
  c.fillRect(0, 0, 384, 768)
  polygon(color, [0, 0], [384, 0], [384, 530], [192, 641], [0, 530])
  polygon(ink, [40, 267], [145, 100], [180, 154], [108, 267])
  polygon(ink, [128, 267], [237, 91], [349, 267], [265, 224], [238, 177], [185, 267])
  polygon(
    '#ffffff',
    [184, 35],
    [193, 71],
    [221, 81],
    [193, 90],
    [184, 126],
    [175, 90],
    [147, 81],
    [175, 71],
  )
  c.textAlign = 'center'
  c.fillStyle = '#fff'
  c.font = '900 219px Helvetica Neue, Arial, sans-serif'
  c.fillText(side > 0 ? '01' : '02', 192, 489)
  c.fillStyle = ink
  c.font = '900 39px Helvetica Neue, Arial, sans-serif'
  c.fillText(side > 0 ? 'S O L A R' : 'P O L A R', 192, 550)
  for (const y of [667, 712])
    polygon(
      color,
      [76, y - 39],
      [192, y + 13],
      [308, y - 39],
      [308, y - 17],
      [192, y + 37],
      [76, y - 17],
    )
  return new T.MeshBasicMaterial({ map: texture(c) })
}

// Folded armour on the non-playable sides of the three station types.
function fin(
  s: Shapes,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  depth: number,
  angle: number,
  color: string,
) {
  const profile = new T.Shape()
  profile.moveTo(-w * 0.5, 0)
  profile.lineTo(-w * 0.5, h * 0.75)
  profile.lineTo(-w * 0.12, h)
  profile.lineTo(w * 0.5, h * 0.94)
  profile.lineTo(w * 0.5, h * 0.2)
  profile.lineTo(w * 0.17, 0)
  profile.closePath()
  const geo = new T.ExtrudeGeometry(profile, {
    depth,
    bevelSegments: 1,
    bevelSize: 0.06,
    bevelThickness: 0.06,
  })
  geo.translate(0, 0, -depth / 2)
  s.piece(geo, x, y, z, color).rotation.y = angle
}

export function station(scene: T.Scene, s: Shapes, lights: Shapes) {
  for (const k of sides) {
    const livery = k > 0 ? '#ff6436' : '#149acc'
    const light = k > 0 ? '#ffb04e' : ice
    const plates: T.PlaneGeometry[] = []
    const badge = (x: number, y: number, z: number, w: number, angle: number) => {
      const sign = new T.PlaneGeometry(w, 2 * w)
      sign.rotateY(angle + (k > 0 ? 0 : Math.PI))
      sign.translate(k * x, y, k * z)
      plates.push(sign)
    }
    badge(5.9, 7.36, 17.78, 2.24, Math.PI)
    badge(20.5, 11.3, 0, 2.57, -Math.PI / 2)
    badge(-6.48, 1.74, 12, 1.22, Math.PI / 2)
    badge(-3.35, 6.52, 17.83, 1.04, Math.PI)
    scene.add(new T.Mesh(mergeGeometries(plates), enamel(k, livery)))
    for (const side of sides) {
      const z = side * 4.64
      fin(s, k * 22.48, -4, k * z, 2.5, side === k ? 22 : 19, 1.48, (-k * Math.PI) / 2, ceramic)
      fin(s, k * 23.35, -3, k * z, 1.86, 17, 0.42, (-k * Math.PI) / 2, ink)
      s.box(21.3 * k, 10.7, k * (z + side * 1.11), 1.19, 7.95, 0.49, livery)
      s.box(21.3 * k, 10.4, k * (z + side * 1.38), 0.53, 7.1, 0.14, ink)
      lights.box(21.3 * k, 10.4, k * (z + side * 1.47), 0.13, 6.37, 0.05, light)
      for (let j = 0; j < 4; j++) {
        s.box(20.48 * k, 9.8 + j * 0.9, k * z, 0.37, 0.46, 1.8, ink)
        lights.box(20.28 * k, 9.8 + j * 0.9, k * z, 0.05, 0.13, 1.27, light)
      }
      fin(
        s,
        21.03 * k,
        6.3,
        (-18.85 + side * 1.62) * k,
        1.34,
        side === k ? 13 : 10.7,
        0.76,
        (-k * Math.PI) / 2,
        ceramic,
      )
      fin(s, (5.9 + side * 0.97) * k, 4.35, 20.42 * k, 0.85, k > 0 ? 6.86 : 8.7, 0.76, 0, ceramic)
      s.box(k * (5.9 + side * 1.18), 7.4, 17.92 * k, 0.18, 5.86, 0.22, ceramic)
    }
    // A fan of vanes on one base, a split aerial on the other.
    if (k > 0) {
      for (let j = 0; j < 5; j++) {
        s.box(5.02 + j * 0.43, 11.1 + j * 0.31, 19, 0.25, 1.72 + j * 0.54, 1.63, steel).rotation.z =
          -0.16
        lights.box(5.12 + j * 0.43, 11.8 + j * 0.58, 18.16, 0.19, 0.25, 0.06, light)
      }
    } else {
      for (const side of sides) {
        s.box(-5.9 + side * 0.68, 12.58, -19, 0.41, 4.25, 0.84, ink).rotation.z = -side * 0.19
        lights.box(-5.9 + side * 0.68, 12.58, -18.54, 0.12, 3.98, 0.11, ice).rotation.z =
          -side * 0.19
      }
    }
    for (const z of [-19.9, -17.72]) {
      s.box(18.86 * k, 12.35, z * k, 0.3, 7.36, 0.41, ceramic)
      lights.box(18.68 * k, 12.35, z * k, 0.08, 6.2, 0.15, light)
    }
    for (let i = 0; i < 5; i++) {
      s.box(19.83 * k, 10.32 + i * 0.92, -16.46 * k, 1.89, 0.57, 0.23, ink)
      lights.box(19.83 * k, 10.32 + i * 0.92, -16.31 * k, 1.41, 0.11, 0.08, light)
    }
    // Sill lights and vent grilles make the openings legible from below.
    for (const z of [10.1, 14.78]) {
      const width = z < 11 ? 2.58 : 4.54
      s.box(-3.22 * k, 1.13, z * k, 1.01, 0.14, width, ink)
      lights.box(-3.75 * k, 1.12, z * k, 0.05, 0.045, width - 0.12, ice)
    }
    for (const z of [7.6, 10.5, 13.4, 16.3]) {
      s.box(-5.1 * k, 3.66, z * k, 1.25, 0.22, 1.74, ink)
      for (let i = -3; i <= 3; i++)
        s.box(-5.1 * k, 3.53, (z + i * 0.21) * k, 1.12, 0.08, 0.105, steel)
    }
    for (const x of [-1, 1]) {
      // Wind braces beneath the skybridge, tucked below the running surface.
      for (let j = 0; j < 8; j++) {
        s.box(1.33 * x, 3.49, k * (6.75 + j * 1.5), 0.17, 0.18, 1.76, steel).rotation.x =
          (j % 2 ? 1 : -1) * 0.52
      }
      s.box(1.33 * x, 3.02, 12 * k, 0.24, 0.18, 12, ink)
      for (const z of [7, 11, 15]) {
        s.box(1.33 * x, 3.36, z * k, 0.29, 0.88, 0.25, livery)
        lights.box(1.33 * x, 2.93, z * k, 0.28, 0.13, 0.29, light)
      }
      // Paint the ends of the crossing just above the alloy inlay.
      for (const z of [6.8, 17.18]) {
        for (let j = 0; j < 3; j++)
          s.box(x * 0.91, 4.343, k * (z + j * 0.23), 0.32, 0.012, 0.09, '#f8c276').rotation.y =
            x * 0.52
      }
    }
  }
}

// A small replica of the engine on the spine between the two bridges.
// Both faces point down into the sword vault directly below the crossing.
export function capacitor(s: Shapes, l: Shapes, x: number, y: number, z: number, depth: number) {
  for (const k of sides) {
    const face = z + (k * depth) / 2
    const lens = y + 1.93
    s.box(x, y + 1.64, face, 1.79, 3.08, 0.12, steel, 0.045)
    s.box(x, y + 1.64, face + 0.064 * k, 1.41, 2.88, 0.063, ink, 0.028)
    for (const dir of sides) {
      s.box(x + dir * 0.82, y + 1.6, face + 0.076 * k, 0.105, 2.24, 0.056, ink)
      l.box(x + dir * 0.82, y + 1.6, face + 0.111 * k, 0.037, 2.1, 0.022, ice)
      for (const h of [0.31, 2.93])
        s.box(x + dir * 0.76, y + h, face + 0.1 * k, 0.19, 0.25, 0.061, '#ff9341')
      for (const h of [0.56, 0.89])
        l.box(x + dir * 0.16, y + h, face + 0.12 * k, 0.428, 0.071, 0.036, ice).rotation.z =
          dir * 0.64
    }
    for (const [r, t, lit] of [
      [0.62, 0.052, 0],
      [0.536, 0.022, 1],
      [0.35, 0.032, 0],
      [0.26, 0.022, 1],
    ]) {
      const shape = lit ? l : s
      shape.piece(new T.TorusGeometry(r, t, 5, 32), x, lens, face + 0.127 * k, lit ? ice : ceramic)
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      const dx = Math.cos(a),
        dy = Math.sin(a)
      s.box(
        x + dx * 0.574,
        lens + dy * 0.574,
        face + 0.168 * k,
        0.25,
        0.115,
        0.054,
        ink,
      ).rotation.z = a
      l.box(
        x + dx * 0.58,
        lens + dy * 0.58,
        face + 0.2 * k,
        0.114,
        0.064,
        0.017,
        i % 3 === 0 ? '#ffa34d' : ice,
      ).rotation.z = a
    }
    l.piece(new T.OctahedronGeometry(0.17), x, lens, face + 0.11 * k, '#97ffff').scale.set(
      0.8,
      1.28,
      0.52,
    )
  }
}
