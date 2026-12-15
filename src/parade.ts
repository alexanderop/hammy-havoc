import * as T from 'three'
import { Shapes, ring } from './shapes'
import { pivot } from './sculpt'
import { crossing } from './valley'
import { hatchTime, nestX } from './chomp'
import { clamp, type State } from './arena'
import { basinHeight } from './basinLayout'

export const mint = '#9cf837',
  cyan = '#75fff8',
  gold = '#ffd146',
  ink = '#192842',
  cream = '#fff0c9',
  orange = '#ff7235'
export const both = [-1, 1]
export function saucer(parent: T.Object3D) {
  const root = pivot(parent),
    s = new Shapes(),
    lights = new Shapes()
  s.cylinder(0, 0, 0, 1.42, 0.48, ink, 2.4, 24)
  s.cylinder(0, -0.36, 0, 2.4, 0.24, '#7954d6', 1.62, 24)
  s.ball(0, 0.27, 0, 1.12, 0.86, 1.12, '#27afc7')
  s.ball(-0.39, 0.68, -0.58, 0.22, 0.21, 0.23, cream)
  lights.cylinder(0, -0.23, 0, 2.41, 0.11, cyan, 2.41, 24)
  lights.cylinder(0, -0.51, 0, 1, 0.1, mint)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    lights.ball(
      1.88 * Math.sin(a),
      0.045,
      1.88 * Math.cos(a),
      0.115,
      0.115,
      0.115,
      i % 2 ? gold : cream,
      7,
    )
  }
  s.finish(root, true)
  lights.lights(root)
  return root
}
export function beam(parent: T.Object3D) {
  const mesh = new T.Mesh(
    new T.CylinderGeometry(0.65, 2.9, 1, 24, 1, true),
    new T.MeshBasicMaterial({
      color: '#53ffdc',
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  parent.add(mesh)
  return mesh
}
export function baby(parent: T.Object3D) {
  const root = pivot(parent),
    s = new Shapes()
  s.ball(0, 0.66, 0, 0.4, 0.48, 0.45, cream, 10)
  s.box(0, 0.75, 0.43, 0.48, 0.53, 0.27, orange, 0.08)
  s.cylinder(0, 0.98, 0, 0.45, 0.16, orange)
  s.ball(0, 1.32, -0.13, 0.53, 0.47, 0.54, mint, 12)
  s.box(0, 1.25, -0.6, 0.81, 0.45, 0.63, mint, 0.12)
  s.box(0, 1.07, -0.77, 0.68, 0.085, 0.38, ink, 0.03)
  for (const k of both) {
    s.ball(0.27 * k, 1.52, -0.54, 0.145, 0.16, 0.12, cream, 9)
    s.ball(0.27 * k, 1.52, -0.635, 0.085, 0.107, 0.071, ink, 9)
    s.cylinder(0.5 * k, 1.34, -0.03, 0.185, 0.12, orange).rotation.z = Math.PI / 2
    s.ball(0.4 * k, 0.74, -0.23, 0.12, 0.12, 0.22, mint, 8)
    s.cylinder(0.2 * k, 1.088, -0.94, 0.054, 0.123, cream, 0.014, 5)
  }
  s.cylinder(0, 0.63, 0.66, 0.05, 0.79, mint, 0.23, 8).rotation.x = 1.28
  for (let i = 0; i < 4; i++)
    s.cylinder(0, 1.8 - i * i * 0.06, -0.2 + i * 0.22, 0.01, 0.23, orange, 0.145, 5)
  s.finish(root)
  const feet = both.map((k) => {
    const f = pivot(root, k * 0.21, 0.46, 0)
    s.box(0, -0.16, 0, 0.19, 0.32, 0.22, ink)
    s.box(0, -0.34, -0.08, 0.29, 0.2, 0.44, orange, 0.065)
    s.finish(f)
    return f
  })
  return { root, feet }
}

export function parade(scene: T.Scene) {
  const herd = Array.from({ length: 6 }, () => baby(scene))
  const craft = saucer(scene),
    light = beam(scene)
  const shells = new Shapes(),
    nest = pivot(scene, nestX, 0, 0)
  for (let n = 0; n < 15; n++) {
    const a = n * 2.4
    const piece = shells.cylinder(
      Math.sin(a) * 1.27,
      0.18,
      Math.cos(a) * 1.27,
      0.035,
      0.42 + 0.11 * (n % 3),
      n % 3 ? cream : '#ff91bf',
      0.33,
      5,
    )
    piece.rotation.set(0.61 * Math.sin(a), a, -0.61 * Math.cos(a))
  }
  shells.finish(nest)
  const rings = [1.78, 2.14, 2.5].map((r) => ring(nest, r, 0.13, 0.09, gold))
  return (s: State) => {
    const v = s.valley!,
      c = s.chomp!,
      t = v.clock
    const gone = hatchTime - c.wait
    nest.visible = c.wait > 0
    rings.forEach((r, i) => (r.visible = c.wait < 3 - i))
    craft.visible = gone < 2.8
    light.visible = gone < 1.15
    if (craft.visible) {
      const lift = Math.max(0, gone - 1.08) ** 2
      craft.position.set(c.p.x + 12 * lift, 14 + 23 * lift, c.p.z)
      craft.rotation.y = t * 3
      craft.scale.setScalar(1.8)
      light.position.set(c.p.x, 6.65, c.p.z)
      light.scale.y = 13.3
    }
    const { side, start, chase } = v.herd
    const age = t - start
    if (age >= 8 && !herd[5].root.visible) return
    const center = crossing(s, side)
    for (const [i, { root, feet }] of herd.entries()) {
      const a = age - i * 0.28
      const car = i === 5 ? s.vehicles[chase] : undefined
      const duration = car && !car.wait ? 6.6 : 3.7
      root.visible = a >= 0 && a < duration
      if (!root.visible) continue
      const progress = clamp(a / 3.7, 0, 1)
      let x = center.x + side * (7 - 17 * progress),
        z = center.z + ((i % 3) - 1) * 1.35 + Math.sin(a * 3 + i) * 0.42
      if (car && !car.wait && a > 2) {
        const dx = car.p.x - x,
          dz = car.p.z - z
        const distance = Math.hypot(dx, dz) || 1
        const follow = clamp(Math.min((a - 2) * 8, distance - 3) / distance, 0, 1)
        x += dx * follow
        z += dz * follow
        root.rotation.y = Math.atan2(-dx, -dz)
      } else root.rotation.y = (side * Math.PI) / 2
      for (const vehicle of s.vehicles) {
        if (vehicle.wait || Math.abs(vehicle.p.x - x) > 3 || Math.abs(vehicle.p.z - z) > 3) continue
        z += Math.sign(z - vehicle.p.z || 1) * (3 - Math.abs(z - vehicle.p.z))
      }
      const beat = a * 17
      root.position.set(x, basinHeight(x, z, s.radius) + 0.14 * Math.abs(Math.sin(beat)), z)
      root.rotation.z = 0.095 * Math.sin(beat)
      root.scale.setScalar(0.81 * clamp(Math.min(a, duration - a) * 3, 0, 1))
      feet.forEach((foot, k) => (foot.rotation.x = both[k] * Math.sin(beat) * 0.92))
    }
  }
}
