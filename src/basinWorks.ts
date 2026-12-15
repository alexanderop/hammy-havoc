import { detail } from './detail'
import * as T from 'three'
import type { Block } from './arena'
import { turbineAngle as angle, turbineHubOffset } from './basinLayout'
import { foil } from './invasion'
import { Shapes } from './shapes'

const dark = '#23313b',
  steel = '#536273',
  white = '#f3eee1',
  orange = '#fa5525',
  yellow = '#ffc140'
const sides = [-1, 1]

// A modular steel box girder with an open truss on each face. Top and bottom
// follow the same slab as the collision model, including its clear span.
function viaduct(b: Block, s: Shapes, lights: Shapes) {
  const { x, z, w, h, d } = b,
    bottom = b.bottom!,
    depth = d / 2
  const bays = Math.ceil(w / 3),
    pitch = w / bays
  const team = z > 0 ? '#ca372a' : '#2676cc'
  s.box(x, h - 0.23, z, w, 0.42, d, dark)
  s.box(x, bottom + 0.16, z, w, 0.32, d - 0.24, steel)
  s.box(x, (bottom + h) / 2, z, w, 1.58, d - 1.6, dark)
  for (const k of sides) {
    const edge = z + k * (depth - 0.2)
    s.box(x, h - 0.33, edge, w, 0.3, 0.38, team)
    s.box(x, bottom + 0.19, edge, w, 0.26, 0.38, orange)
    s.box(x, h + 0.014, z + k * (depth - 0.45), w, 0.032, 0.14, yellow)
    for (let i = 0; i < bays; i++) {
      const mid = x - w / 2 + (i + 0.5) * pitch
      for (const q of sides) {
        s.box(
          mid + q * pitch * 0.25,
          bottom + 0.96,
          edge,
          0.24,
          Math.hypot(pitch * 0.5, 1.24),
          0.32,
          white,
        ).rotation.z = q * Math.atan2(pitch * 0.5, 1.24)
      }
      s.box(mid, h - 0.062, z + k * 1.22, pitch - 0.058, 0.12, 2.4, i % 2 ? steel : '#606e78')
      s.box(mid, h + 0.014, z + k * 0.17, pitch * 0.45, 0.032, 0.09, white)
      lights.box(mid, bottom + 0.21, edge + k * 0.2, 0.75, 0.115, 0.05, '#c1ffff')
      lights.box(mid, bottom - 0.012, z + k * 2.15, pitch * 0.57, 0.04, 0.24, '#aeffff')
    }
    // Span the uneven joint with a steel landing plate so the lane paint
    // terminates on metal at both ends of the deck.
    const landing = x + k * (w / 2 - 2.6)
    s.box(landing, h - 0.031, z, 5.32, 0.15, d, dark)
    for (const q of sides) {
      s.box(landing, h + 0.05, z + q * (depth - 0.45), 5.28, 0.018, 0.14, yellow)
      for (let j = 0; j < 3; j++)
        s.box(
          landing + k * (j - 1) * 0.86,
          h + 0.052,
          z + q * 0.75,
          0.24,
          0.018,
          1.66,
          white,
        ).rotation.y = -k * q * 0.44
    }
    // Painted load-bearing collars where the slab meets the sandstone.
    const end = x + k * (w / 2 - 4.9)
    s.box(end, bottom + 0.78, z, 1.24, 1.74, d + 0.07, team)
    for (const q of sides) {
      s.box(end + q * 0.5, bottom + 0.78, z, 0.12, 1.74, d + 0.14, white)
      for (let j = 0; j < 3; j++)
        s.box(
          end + 0.18 * (j - 1),
          bottom + 0.8,
          z + q * (depth + 0.05),
          0.11,
          0.8,
          0.075,
          yellow,
        ).rotation.z = -0.42
    }
  }
}

function rotor() {
  const blades = new Shapes(),
    root = new T.Group()
  for (let i = 0; i < 3; i++) {
    const start = blades.pieces.length
    foil(blades, 1, white, [
      [0.35, 0, 0, 0.26, 0.27],
      [1.9, -0.08, 0, 0.45, 0.26],
      [3.8, -0.25, 0.04, 0.82, 0.22],
      [7.6, -0.18, 0.18, 0.56, 0.14],
      [11.2, 0.15, 0.41, 0.32, 0.072],
    ])
    foil(blades, 1, orange, [
      [11.2, 0.15, 0.41, 0.32, 0.072],
      [12.4, 0.31, 0.52, 0.24, 0.055],
      [12.95, 0.49, 0.59, 0.05, 0.024],
    ])
    for (const part of blades.pieces.slice(start)) part.rotation.z = (i * Math.PI * 2) / 3
  }
  blades.cylinder(0, 0, 0, 1.12, 1.22, steel, 1.12, 24).rotation.x = Math.PI / 2
  blades.ball(0, 0, 0.51, 1.09, 1.09, 1.32, white, 24)
  blades.cylinder(0, 0, 1.34, 0.66, 0.23, orange, 0.89, 24).rotation.x = Math.PI / 2
  return blades.finish(root, true)
}

export function basinWorks(scene: T.Scene, blocks: Block[]) {
  const s = new Shapes(),
    lights = new Shapes()
  const spinning: T.LOD[] = []
  const fan = rotor()
  for (const b of blocks) {
    if (b.kind === 'bridge') viaduct(b, s, lights)
    if (b.kind !== 'turbine') continue
    const { x, z, h } = b
    s.cylinder(x, h * 0.5, z, 0.86, h, white, 1.86, 20)
    s.cylinder(x, 2.75, z, 1.81, 5.6, dark, 1.94, 20)
    for (const y of [2.4, 5.6, 6.35, h - 3.1, h - 2.6]) {
      const r = 1.94 - y / h
      s.cylinder(x, y, z, r, 0.32, orange, r, 20)
    }
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6
      const dx = Math.sin(a),
        dz = Math.cos(a)
      s.box(x + dx * 1.84, 3.98, z + dz * 1.84, 0.63, 2.65, 0.18, steel).rotation.y = a
      lights.box(x + dx * 1.97, 4.85, z + dz * 1.97, 0.38, 0.16, 0.048, '#92ffff').rotation.y = a
    }
    s.box(x, h, z, 2.23, 2.15, 5.2, white, 0.38).rotation.y = angle
    s.box(x, h, z, 2.28, 0.53, 5.23, orange, 0.14).rotation.y = angle
    lights.ball(x, h + 1.23, z, 0.18, 0.22, 0.18, '#ff4323', 8)
    const hub = detail(scene, 'Turbine', new T.Mesh(fan.geometry.clone(), fan.material.clone()), {
      distance: 75,
    })
    hub.position.set(
      x + Math.sin(angle) * turbineHubOffset,
      h,
      z + Math.cos(angle) * turbineHubOffset,
    )
    hub.rotation.order = 'YXZ'
    hub.rotation.y = angle
    spinning.push(hub)
  }
  s.pbr(scene, { [steel]: 'brushed', [dark]: 'graphite' })
  lights.lights(scene)
  return (time: number) => {
    for (let i = 0; i < spinning.length; i++)
      spinning[i].rotation.z = i * 1.38 - time * (0.46 + 0.039 * (i % 3))
  }
}
