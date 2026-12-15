import * as T from 'three'
import { Shapes } from '../shapes'
import { board } from '../landmarks'
import { distantVehicle } from '../motors'
import { pivot } from '../sculpt'
import { baby } from '../parade'
import { ark, boat } from '../marigold/harbour'
import { lighthouse, morningCup, port } from '../marigold/port'
import { spaceRex } from '../chompView'
import { offset, heading, mix } from './routes'
import type { Journey } from './journey'
import type { Point } from '../arena'
import { colors } from './sky'
import { exhibits } from './exhibits'

const steel = '#273955',
  white = '#ffefda',
  cyan = '#5cfbf0',
  red = '#ff5931'
const sides = [-1, 1]
type Animate = (time: number) => void
function ship(parent: T.Object3D, size: number) {
  const g = distantVehicle('plane')
  g.scale.setScalar(size)
  parent.add(g)
  return g
}
function train(parent: T.Object3D) {
  const g = pivot(parent)
  const s = new Shapes(),
    l = new Shapes()
  for (let i = 0; i < 5; i++) {
    const z = 5 + i * 14
    s.box(0, 1.3, z, 5.7, 2.6, 13, steel, 0.5)
    s.box(0, 3.8, z, 5.5, 2.6, 12.7, i ? white : red, 0.42)
    s.box(0, 5.2, z, 5.8, 0.52, 13, red)
    s.box(0, 4, z - 6.28, 5.2, 1.57, 0.43, '#155173')
    for (const k of sides) {
      for (let j = 0; j < 5; j++) l.box(k * 2.75, 3.9, z - 4.9 + j * 2.36, 0.14, 1.37, 1.9, cyan)
      l.box(k * 2.85, 1.1, z, 0.18, 0.2, 12.6, '#ffb724')
      l.ball(k * 2, 1.31, z - 6.55, 0.46, 0.46, 0.11, white)
    }
  }
  s.finish(g)
  l.lights(g)
  return g
}
function world(parent: T.Object3D, p: Point, r: number) {
  const g = pivot(parent, p.x, p.y, p.z)
  const s = new Shapes(),
    l = new Shapes()
  s.ball(0, 0, 0, r, r, r, '#3299af', 28)
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4,
      h = Math.sin(i) * 0.82
    const w = Math.sqrt(1 - h * h) * r
    s.ball(
      w * Math.cos(a),
      r * h,
      w * Math.sin(a),
      r * 0.32,
      r * 0.19,
      r * 0.26,
      i % 2 ? '#79ba71' : '#dbce84',
      8,
    )
  }
  l.piece(new T.TorusGeometry(r * 1.52, r * 0.035, 5, 64), 0, 0, 0, cyan).rotation.x = 1.35
  s.finish(g)
  l.lights(g)
  return g
}
function gate(parent: T.Object3D, point: Point, yaw: number, rad: number) {
  const root = pivot(parent, point.x, point.y + rad * 0.65, point.z)
  root.rotation.y = -yaw
  const s = new Shapes(),
    l = new Shapes()
  s.piece(new T.TorusGeometry(rad, 2.2, 8, 48), 0, 0, 0, steel)
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    const x = rad * Math.cos(a),
      y = rad * Math.sin(a)
    s.box(x, y, 0, 4.2, 3.5, 6.1, i % 3 ? steel : '#778eab').rotation.z = a
    l.box(x, y, 3.1, 2.8, 0.72, 0.25, i % 3 ? cyan : '#ffcc61').rotation.z = a
  }
  s.finish(root)
  l.lights(root)
  return root
}
function landmark(g: T.Object3D, m: Journey, animate: Animate[]) {
  const c = m.chapter,
    id = c.id,
    n = m.stage
  const { points, yaw } = m.route
  const end = m.goal
  const s = new Shapes(),
    l = new Shapes()
  const at = points[Math.floor(points.length / 2)]
  if (id === 2) {
    if (n === 0) {
      for (const k of sides) {
        const escort = ship(g, 1.25)
        animate.push((t) => {
          const q = offset(m.p, m.yaw, k * 16, 19 + 3 * Math.sin(t * 0.4 + k))
          escort.position.set(q.x, q.y + 3 + Math.sin(t + k), q.z)
          escort.rotation.set(0, -m.yaw, k * 0.19 * Math.sin(t))
        })
      }
    }
    if (n === 1 && m.side === 1) {
      const falls = pivot(g, at.x, at.y, at.z)
      falls.rotation.y = -yaw
      const mist = new Shapes()
      for (let j = 0; j < 25; j++) {
        const x = j * 1.7 - 21
        mist.box(
          x,
          21 + Math.sin(j) * 4,
          -16,
          1.62,
          55,
          (j % 4) + 0.7,
          j % 2 ? '#5adfef' : '#baffff',
        )
      }
      const curtain = mist.finish(falls)
      curtain.material.transparent = true
      curtain.material.opacity = 0.52
      animate.push((t) => {
        curtain.position.y = Math.cos(t * 4) * 1.6
      })
    }
    if (n === 4 || n === 3) {
      const wreck = gate(g, at, yaw, 18)
      wreck.rotation.z = 0.34
      for (const k of sides) {
        const fin = offset(at, yaw, k * 24)
        s.box(fin.x, fin.y + 3, fin.z, 26, 8, 53, steel).rotation.set(
          k * 0.12,
          -yaw,
          k * 0.3,
          'YXZ',
        )
      }
    }
    if (n >= 7) {
      const deck = mix(c.stops[7], c.stops[8], 0.5)
      const bearing = heading(c.stops[7], c.stops[8])
      s.box(deck.x, -1, deck.z, 22, 4, 50, red, 1).rotation.y = -bearing
      s.box(deck.x, 0.85, deck.z, 22.3, 0.34, 50, white).rotation.y = -bearing
      for (const k of sides) {
        const edge = offset(deck, bearing, 10 * k)
        s.box(edge.x, 1.7, edge.z, 0.36, 1.45, 47, red).rotation.y = -bearing
        const cabin = offset(deck, bearing, 7 * k, -5)
        s.box(cabin.x, 3, cabin.z, 5, 4, 8, white, 0.25).rotation.y = -bearing
        s.box(cabin.x, 4, cabin.z, 5.2, 1.2, 8.2, steel).rotation.y = -bearing
        for (let j = 0; j < 8; j++) {
          const buoy = offset(edge, bearing, 0, j * 6 - 21)
          l.ball(buoy.x, 2.54, buoy.z, 0.21, 0.21, 0.21, cyan)
        }
      }
      const mother = ark(g)
      mother.position.set(-251, 71, -1581)
      const fleet = Array.from({ length: 6 }, () => ship(g, 2.5))
      animate.push((t) => {
        mother.rotation.y = t * 0.06
        for (const [i, p] of fleet.entries()) {
          const u =
            n === 7
              ? Math.max(0, 1 - m.near / 70) * 0.25
              : Math.min(1, 0.23 + Math.max(0, t - i * 0.46) * 0.18)
          p.position.set(
            -236 + Math.sin(i) * 38 * (1 - u) - 15 * u,
            13 + 61 * u,
            -1511 - 70 * u + i * 5,
          )
          p.rotation.z = u * 0.93
          p.visible = u < 1
        }
      })
    }
  }
  if (id === 3) {
    if (n < 3) {
      const hangar = c.stops[1]
      s.box(hangar.x, -7, hangar.z, 138, 6, 137, steel)
      for (let i = 0; i < 12; i++) {
        const skiff = ship(g, 2.6)
        skiff.position.set(hangar.x - 36 + (i % 4) * 22, 0, hangar.z - 42 + Math.floor(i / 4) * 34)
        l.box(skiff.position.x, 0, skiff.position.z + 10, 18, 0.5, 1, cyan)
      }
    }
    if (n === 3 || n === 5) {
      for (let i = 1; i < points.length - 1; i++) {
        const hoop = gate(g, points[i], heading(points[i - 1], points[i + 1]), 14)
        animate.push((t) => {
          hoop.rotation.z = t * (i % 2 ? 0.68 : -0.68)
        })
      }
      const planet = world(g, offset(at, yaw, 162, 100), 89)
      planet.position.y -= 121
      s.box(at.x, at.y - 59, at.z, 220, 43, 550, steel).rotation.y = -yaw
    }
    if (n >= 7) {
      const craft = ship(g, 4)
      craft.position.set(end.x - 16, end.y + 5, end.z)
      for (let i = 0; i < 72; i++) {
        const a = 2.4 * i,
          r = 18 + 13 * Math.cos(i)
        l.ball(
          end.x + r * Math.sin(a),
          end.y + 12 + (i % 9),
          end.z + r * Math.cos(a),
          0.26,
          0.26,
          0.26,
          i % 9 ? cyan : red,
          6,
        )
      }
    }
  }
  if (id === 4) {
    const base = c.stops[8]
    const e = offset(base, 0, 20, 36)
    s.cylinder(e.x, 360, e.z, 12, 840, steel, 24, 18)
    for (let i = 0; i < 23; i++) {
      l.cylinder(e.x, 25 + i * 29, e.z, 25, 1.4, '#ffbe48', 25, 20)
      if (i % 5 === 1) s.cylinder(e.x, 30 + i * 29, e.z, 50, 5, steel, 35, 18)
    }
    // The elevator's silhouette stays visible over the far canyon.
    if (n < 6) {
      const q = offset(at, yaw, 144, 236)
      s.cylinder(q.x, 235, q.z, 4, 510, '#6c3540', 11, 12)
      for (let j = 0; j < 9; j++) l.cylinder(q.x, 65 + j * 44, q.z, 13, 1.3, '#ffdb81', 13, 12)
    }
    if (n <= 2)
      for (let i = 0; i < 15; i++) {
        const h = baby(g).root
        const p = offset(at, yaw, 0, i * 3 - 18)
        h.scale.setScalar(2.4)
        h.rotation.y = -yaw + 1.57
        animate.push((t) => {
          const q = offset(p, yaw, ((i * 18 + t * 3) % 100) - 50)
          h.position.set(q.x, q.y + 0.44 * Math.abs(Math.sin(t * 5 + i)), q.z)
        })
      }
    if (n >= 5) gate(g, c.stops[6], yaw, 49)
  }
  if (m.mode === 'rail' || end.hazard === 'train') {
    const rail = train(g)
    const chase = end.hazard === 'train'
    animate.push(() => {
      const { p: q, angle } = m.train
      rail.position.set(q.x, q.y - (chase ? 0 : 5.72), q.z)
      rail.rotation.y = -angle
    })
  }
  if (id === 5) {
    const bubbles = new Shapes(),
      b = pivot(g)
    for (let j = 0; j < 110; j++) {
      const q = offset(at, yaw, Math.sin(j * 73) * 37, Math.sin(j) * 38)
      bubbles.ball(q.x, q.y + (j % 32) - 10, q.z, 0.19, 0.5, 0.19, cyan, 6)
    }
    bubbles.lights(b)
    animate.push((t) => {
      b.position.y = (t * 4) % 19
    })
    if (n < 3) {
      board(g, 'LAB  07', cyan, 11).position.set(end.x, end.y + 8, end.z)
      for (let i = 0; i < 10; i++) {
        const p = offset(end, yaw, (i % 2 ? 1 : -1) * 10, i * 3 - 23)
        s.cylinder(p.x, p.y + 3, p.z, 2.35, 6, steel, 2.35, 10)
        l.cylinder(p.x, p.y + 3, p.z, 2.4, 4.7, i === 3 ? red : cyan, 2.4, 10)
      }
    } else if (n >= 5) world(g, offset({ ...end, y: end.y + 26 }, yaw, 0, 42), 18)
  }
  if (id === 6) {
    if (n === 0 || n === 3)
      for (const k of sides)
        for (let j = 0; j < 19; j++) {
          const i = Math.floor((j / 19) * (points.length - 1)),
            p = offset(
              mix(points[i], points[i + 1], (j / 19) * (points.length - 1) - i),
              heading(points[i], points[i + 1]),
              k * 9,
            )
          s.box(p.x, p.y + 1, p.z, 4, 2, 4, steel)
          for (const a of sides)
            for (const b of sides)
              s.cylinder(p.x + 1.94 * a, p.y + 2, p.z + 1.94 * b, 0.12, 4, steel, 0.12, 6)
          for (let v = 0; v < 6; v++)
            s.ball(
              p.x + Math.sin(v) * 1.3,
              p.y + 2.18,
              p.z + Math.cos(v) * 1.3,
              0.32,
              0.32,
              0.32,
              v % 2 ? red : '#9cef74',
              6,
            )
          s.box(p.x, p.y + 4, p.z, 5.6, 0.45, 5.6, j % 2 ? red : '#aa58cd')
          l.box(p.x, p.y + 3.68, p.z, 5.6, 0.19, 5.6, j % 2 ? cyan : '#ff73ce')
          if (n === 3) s.ball(p.x, p.y + 5, p.z, 3, 2, 3, '#52be66', 7)
        }
    const mast = offset(c.stops[7], 0, 18, 0)
    s.cylinder(mast.x, mast.y, mast.z, 0.8, 210, steel, 9)
    for (let j = 0; j < 12; j++)
      l.cylinder(mast.x, mast.y + j * 7, mast.z, 13 - j * 0.75, 0.9, cyan)
    if (n === 8)
      for (let j = 0; j < 8; j++) {
        const district = new Shapes()
        for (let i = 0; i < 25; i++) {
          const x = end.x + (i % 5) * 7 + j * 42 - 160,
            z = end.z - Math.floor(i / 5) * 7 - 48
          district.box(x, end.y - 32, z, 5, 12 + (i % 7) * 3, 5, j % 2 ? cyan : '#ff78a2')
        }
        const block = district.lights(g)
        animate.push((t) => {
          block.visible = t < j * 0.65 + 0.8
        })
      }
  }
  if (id === 7) {
    const dome = offset(c.stops[5], 0, 34, 32)
    s.cylinder(dome.x, dome.y - 36, dome.z, 32, 89, steel, 44, 24)
    s.ball(dome.x, dome.y + 7, dome.z, 32, 24, 32, white, 28)
    l.cylinder(dome.x, dome.y + 8, dome.z, 32.4, 2, cyan, 32.4, 32)
    const lens = pivot(g, dome.x, dome.y + 21, dome.z)
    const telescope = new Shapes()
    telescope.cylinder(0, 28, 0, 6.6, 57, steel, 12, 24)
    telescope.cylinder(0, 56, 0, 8, 3, white, 8, 24)
    telescope.cylinder(0, 58, 0, 6.7, 1, '#0ebae2', 6.7, 24)
    telescope.finish(lens)
    animate.push((t) => {
      lens.rotation.z = n > 5 ? 0.12 : 0.94 + 0.08 * Math.sin(t)
    })
  }
  if (id === 9) {
    for (let i = 0; i < 19; i++) {
      const p = ship(g, i === 0 ? 6 : 1 + (i % 4))
      const a = offset(at, yaw, (i % 2 ? 1 : -1) * (55 + i * 6), Math.sin(i) * 123)
      p.position.set(a.x, a.y + Math.cos(i) * 48, a.z)
      animate.push((t) => {
        p.rotation.set(i + t * 0.04, i, t * 0.1 + i)
      })
    }
    if (n === 1 || n === 2) {
      const pip = ship(g, 3)
      pip.position.set(c.stops[1].x - 10, c.stops[1].y + 10, c.stops[1].z)
      pip.rotation.z = Math.PI / 2
    }
  }
  if (id === 10) {
    const h = pivot(g, 0, 156, 0)
    const light = lighthouse(new Shapes(), h)
    h.position.set(355, 172, -1359)
    animate.push((t) => {
      light.rotation.y = t
    })
    if (n >= 2 && n <= 6) {
      const ocean = new T.Mesh(
        new T.SphereGeometry(1, 36, 22),
        new T.MeshPhongMaterial({
          color: '#3cfbff',
          transparent: true,
          opacity: 0.58,
          shininess: 80,
        }),
      )
      ocean.scale.set(426, 53, 344)
      ocean.position.set(342, 193, -998)
      g.add(ocean)
      for (let j = 0; j < 25; j++)
        l.cylinder(260 + Math.cos(j) * 34, 42, -980 + Math.sin(j) * 48, 1.1, 220, cyan, 0.42, 6)
    }
  }
  if (id === 11 && n > 4) {
    const core = world(g, offset({ ...end, y: end.y + 28 }, yaw, 0, 34), 13)
    animate.push((t) => {
      core.rotation.y = t * 0.22
    })
    gate(g, at, yaw, 24)
  }
  if (id === 12 && n >= 4 && n <= 6) {
    for (let i = 0; i < 24; i++) {
      const p = ship(g, 0.7 + (i % 4) * 0.4)
      animate.push((t) => {
        const f = offset(
          m.p,
          m.yaw,
          (i % 2 ? -1 : 1) * (18 + 7 * (i % 5)),
          20 + i * 6 + Math.sin(t + i) * 4,
        )
        p.position.set(f.x, f.y + 9 + 12 * Math.sin(i) + Math.sin(t), f.z)
        p.rotation.set(0, -m.yaw, 0.2 * Math.sin(i + t))
      })
    }
  }
  if (s.pieces.length > 0) s.finish(g)
  if (l.pieces.length > 0) l.lights(g)
}
function returnHome(parent: T.Group, m: Journey, animate: Animate[]) {
  const set = new T.Scene()
  parent.add(set)
  const id = m.chapter.id,
    n = m.stage
  const hinge = pivot(set, 0, 0, -21)
  const bridge = pivot(hinge, 0, 0, 21)
  const light = port(set, id === 11 && n === 4, bridge)
  const cup = morningCup(set)
  const gull = pivot(set)
  const s = new Shapes()
  for (const k of sides) s.ball(k * 0.52, 0, 0, 0.65, 0.06, 0.23, white, 8).rotation.z = k * 0.35
  s.finish(gull)
  animate.push((t) => {
    cup(id === 11 && n === 3 ? Math.min(t, 1.91) : t, id === 11 && n === 4)
    gull.position.set(13 - ((t * 4) % 30), 5 + Math.sin(t), 30)
    light.rotation.y = t * 1.25
  })
  if (id === 8) {
    const mother = ark(set)
    mother.position.set(112, 122, 0)
    const boats = Array.from({ length: 5 }, (_, i) =>
      boat(set, i * 22 - 49, -13 - i * 4, i % 2 ? red : cyan),
    )
    const skyTown = new Shapes()
    for (let i = 0; i < 14; i++) {
      const x = i * 9 - 19,
        z = 12 * Math.sin(i) - 34
      skyTown.box(x, 19 + i, z, 7, 8, 7, i % 2 ? '#e57c51' : white).rotation.z = i * 0.17
      skyTown.box(x, 23 + i, z, 8, 1, 8, steel)
      for (const k of sides) skyTown.box(x + k * 1.6, 20 + i, z + 3.55, 1.3, 1.6, 0.2, cyan)
    }
    const market = m.chapter.stops[3]
    skyTown.cylinder(market.x, market.y - 0.65, market.z, 14, 1.3, white, 12, 16)
    skyTown.cylinder(market.x, market.y - 3, market.z, 12, 4, red, 6, 16)
    for (const k of sides) {
      skyTown.box(market.x + k * 11, market.y + 1.6, market.z, 0.32, 3.2, 0.32, steel)
      for (let j = 0; j < 6; j++)
        skyTown.box(
          market.x + k * 11,
          market.y + 3.3,
          market.z + j - 2.5,
          4,
          0.23,
          1,
          j % 2 ? white : red,
        )
    }
    skyTown.finish(set)
    animate.push((t) => {
      const f = n === 0 ? 0 : n === 1 ? m.progress : 1
      hinge.rotation.x = -Math.atan((f * 9) / 50)
      for (const [i, b] of boats.entries()) {
        b.position.y = 7 + i * 2 + Math.sin(i + t) + f * 5
        b.rotation.set(0.3, i + t * 0.15, 0.13 * i)
      }
      if (light.parent) {
        light.parent.position.y = f * 54
        light.parent.rotation.z = f * 0.5
      }
      mother.rotation.y = t * 0.06
    })
  }
  if (id === 8 && n === 0) {
    const car = distantVehicle('buggy')
    car.position.set(-26, 0, -28)
    set.add(car)
  }
  if (id === 11 || id === 12) {
    const buggy = distantVehicle('buggy')
    buggy.position.set(-26, 0, 36)
    set.add(buggy)
  }
  if (id === 12 && n >= 7) {
    const scaffold = new Shapes()
    for (let i = 0; i < 6; i++)
      for (const k of sides)
        scaffold.box(30 + i * 2, i % 2 ? 3 : 2, 40 + k * 2, 0.18, i % 2 ? 6 : 4, 0.18, red)
    for (const k of [1, 2, 3]) scaffold.box(35, k * 1.8, 40, 11, 0.16, 4.6, '#a4664b')
    scaffold.finish(set)
    for (let i = 0; i < 6; i++) {
      const h = baby(set)
      animate.push((t) => {
        const f = m.sequence ? Math.min(1, m.sceneTime / 5) : 0
        const turn = i === 5 ? Math.min(1, Math.max(0, (m.sceneTime - 4) / 3)) : 0
        const x = -35 + 2 * i + f * 18
        h.root.position.set(
          x * (1 - turn) - 24 * turn,
          0.09 * Math.abs(Math.sin(t * 7 + i)) * (1 - turn),
          33 + turn * 1.7,
        )
        h.root.rotation.y = -Math.PI / 2 + turn * Math.PI
        h.root.scale.y = 1 - 0.21 * turn
      })
    }
  }
}
export function scenes(g: T.Group, m: Journey) {
  const animate: Animate[] = exhibits(g, m)
  const id = m.chapter.id,
    n = m.stage
  if ((id === 8 && n < 5) || (id === 11 && n <= 4) || (id === 12 && n >= 6))
    returnHome(g, m, animate)
  landmark(g, m, animate)
  if (m.goal.task === 'airlock') {
    const wall = pivot(g, m.goal.x, m.goal.y, m.goal.z - 7)
    const s = new Shapes()
    s.box(0, 6, 0, 38, 19, 3, '#454a6d')
    s.box(0, 5, 2, 13, 12, 1, steel, 0.6)
    for (let i = 0; i < 6; i++) s.box(0, i * 1.7 + 1, 2.6, 12, 0.34, 0.25, red)
    s.finish(wall)
    const dino = pivot(g)
    const rex = spaceRex(dino)
    animate.push(() => {
      const time = m.sceneTime
      wall.visible = time < 3.12
      dino.visible = time > 1.8
      dino.position.set(m.goal.x + Math.max(0, 16 - time * 5), m.goal.y, m.goal.z - 3)
      dino.rotation.y = 1
      rex.jaw.rotation.x = time < 3 ? -0.85 : -0.07
    })
  }
  if (m.goal.cast === 'Chomp') {
    const pos = offset(m.goal, m.route.yaw, -5, 2)
    const dino = pivot(g, pos.x, pos.y, pos.z)
    const rex = spaceRex(dino)
    animate.push((t) => {
      dino.rotation.y = -heading(pos, m.p)
      rex.jaw.rotation.x = -0.16 + Math.sin(t * 3) * 0.09
      rex.tail.rotation.y = Math.sin(t * 1.4) * 0.38
    })
  }
  const pal = colors(id)
  for (const p of m.route.shelters) {
    const fire = new Shapes()
    fire.cylinder(p.x, p.y + 1, p.z, 1, 2, steel, 1.3)
    fire.cylinder(p.x, p.y + 2.6, p.z, 0.2, 2.9, pal.light, 1.3)
    fire.lights(g)
  }
  return () => {
    for (const update of animate) update(m.age)
  }
}
