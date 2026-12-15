import * as T from 'three'
import { Shapes } from '../shapes'
import { pivot } from '../sculpt'
import { baby } from '../parade'
import type { Journey } from './journey'
import { offset } from './routes'

const alloy = '#24344c',
  brass = '#e69b44',
  linen = '#ffecd1',
  glow = '#8ffbff'

export function exhibits(parent: T.Group, m: Journey) {
  const n = m.stage,
    id = m.chapter.id
  const p = m.goal,
    yaw = m.route.yaw
  const root = pivot(parent, p.x, p.y, p.z)
  root.rotation.y = -yaw
  const s = new Shapes(),
    l = new Shapes()
  const tick: Array<(t: number) => void> = []
  if (id === 3 && n === 1) {
    // Look straight down through a glass floor at the flight deck.
    const glass = new T.Mesh(
      new T.CylinderGeometry(33, 33, 0.27, 40),
      new T.MeshPhongMaterial({
        color: '#69edff',
        transparent: true,
        opacity: 0.21,
        shininess: 80,
      }),
    )
    glass.position.y = -0.14
    root.add(glass)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      const x = 32 * Math.cos(a),
        z = 32 * Math.sin(a)
      s.cylinder(x, 1.32, z, 0.25, 2.64, alloy)
      l.ball(x, 2.7, z, 0.3, 0.3, 0.3, glow)
      s.box(x / 2, -0.36, z / 2, 32, 0.48, 0.35, alloy).rotation.y = -a
    }
    for (const r of [6, 17, 32])
      l.piece(new T.TorusGeometry(r, 0.12, 6, 56), 0, -0.14, 0, glow).rotation.x = Math.PI / 2
  }
  if (id === 4 && n >= 5 && n <= 7) {
    const engine = m.chapter.stops[6]
    for (const k of [-1, 1])
      for (let i = 0; i < 8; i++) {
        const a = offset(engine, yaw, k * (18 + (i % 2) * 7), i * 8 - 27)
        const h = 7 + ((i * 7) % 5) * 3
        const building = pivot(parent, a.x, a.y, a.z)
        building.rotation.y = -yaw
        const block = new Shapes()
        block.box(0, h / 2 - 3, 0, 7, h + 6, 7, i % 2 ? '#b45432' : '#835966')
        block.box(0, h, 0, 8, 0.6, 8, alloy)
        block.cylinder(2, h + 1.6, 0, 0.61, 3.8, brass)
        for (let j = 2; j < h; j += 3) block.box(0, j, 0, 7.2, 0.86, 7.2, '#ffb548')
        block.finish(building)
      }
  }
  if (id === 5 && (n === 2 || n === 4)) {
    // Tooth-shaped voids interrupt the stripes on the first airlock.
    for (const k of [-1, 1])
      for (let i = 0; i < 14; i++) {
        const w = 4 + Math.cos(i * 2.7) * 1.3
        s.box(k * (9 - w / 2), i + 0.5, -8, w, 1, 1.7, i % 3 ? alloy : brass)
        l.box(k * (9 - w), i + 0.5, -7.12, 0.19, 0.88, 0.2, glow)
      }
    s.box(0, 14, -8, 19, 1, 2, alloy)
    s.piece(new T.TorusGeometry(2.1, 0.29, 8, 30), -5, 0.35, 0, brass).rotation.x = 1.57
    l.box(-5, 0.36, 2, 1.4, 0.36, 0.85, glow)
  }
  if (id === 7 && n === 1) {
    for (let j = 0; j < 28; j++) {
      const a = j * 2.4
      const x = Math.cos(a) * 23,
        z = Math.sin(a) * 23
      if (z > 0 && Math.abs(x) < 12) continue
      const h = 12 + Math.cos(j) * 5
      s.cylinder(x, h / 2, z, 4, h + 1, j % 2 ? '#68bbdd' : '#5484b7', 6, 6)
      s.cylinder(x, h + 1, z, 0.2, 4, linen, 5.2, 6)
      l.cylinder(x * 0.79, 4, z * 0.79, 0.1, 6, glow, 0.62, 5)
    }
    s.ball(0, 16, -7, 26, 6, 22, '#76b8cf', 10)
    for (let j = 0; j < 32; j++)
      s.cylinder(Math.sin(j) * 14, 10, -10 + Math.cos(j) * 10, 1.21, 3 + (j % 7), glow, 0.02, 6)
    s.cylinder(-4, 1, -1, 1.18, 2, alloy)
    s.cylinder(-4, 4, -1, 0.27, 6, alloy)
    l.cylinder(-4, 1, -1, 1.21, 0.73, '#ff9b32')
    const fire = new T.PointLight('#ff781a', 62, 14)
    fire.position.set(-4, 1.5, 0.5)
    root.add(fire)
    tick.push((t) => {
      fire.intensity = 63 + 8 * Math.sin(t * 7) + 4 * Math.cos(t * 18)
    })
  }
  if (id === 9 && n === 6) {
    for (let i = 0; i < 6; i++) {
      const h = baby(root).root
      h.position.set(i * 1.6 - 4, 0, -5)
      tick.push((t) => {
        h.position.y = 0.16 * Math.max(0, Math.sin(4 * t - i))
        h.rotation.y = Math.PI + 0.43 * Math.sin(t + i)
      })
    }
  }
  if (id === 11 && n === 7) {
    s.cylinder(0, 1.56, -8, 4.7, 0.32, linen, 4.4, 36)
    s.cylinder(0, 0.72, -8, 1.36, 1.52, brass)
    for (let i = 1; i < 12; i++) {
      const a = (i * Math.PI) / 6
      const x = Math.sin(a),
        z = Math.cos(a)
      s.cylinder(x * 5.45, 0.55, -8 + z * 5.45, 0.64, 1.1, alloy)
      s.box(x * 6, 2, -8 + z * 6, 1.42, 3.4, 0.42, brass, 0.16).rotation.y = a
      s.cylinder(x * 3.94, 1.88, -8 + z * 3.94, 0.21, 0.32, brass)
      l.cylinder(x * 3.94, 2.05, -8 + z * 3.94, 0.17, 0.04, glow)
    }
    const eye = pivot(root, 0, 5, -8)
    const iris = new Shapes()
    iris.ball(0, 0, 0, 1.14, 1.14, 1.14, glow)
    for (let j = 0; j < 3; j++)
      iris.piece(
        new T.TorusGeometry(1.7 + j * 0.4, 0.085, 6, 44),
        0,
        0,
        0,
        j ? brass : glow,
      ).rotation.y = j * 1.05
    iris.lights(eye)
    tick.push((t) => {
      eye.rotation.set(0.35 * Math.cos(t), t * 0.7, t * 0.24)
      eye.position.y = 5.1 + Math.sin(t) * 0.43
    })
  }
  if (s.pieces.length > 0) s.finish(root)
  if (l.pieces.length > 0) l.lights(root)
  return tick
}
