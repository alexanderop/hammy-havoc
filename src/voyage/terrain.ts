import * as T from 'three'
import { Shapes } from '../shapes'
import { board } from '../landmarks'
import { randomSequence } from '../surface'
import { pivot } from '../sculpt'
import { palm } from '../marigold/port'
import { type Point } from '../arena'
import { airborne, heading, mix, offset, range, route, type Route } from './routes'
import type { Chapter } from './chapters'
import { skin, verge } from './detail'
import { colors } from './sky'

const steel = '#263552',
  gold = '#ffab32',
  white = '#ffefda'
const sides = [-1, 1]
function habitat(id: number, s: Shapes, l: Shapes, p: Point, seed: number) {
  const { rock, ground, light } = colors(id)
  const { x, y, z } = p
  const r = randomSequence(seed + 251)
  if (id === 2) {
    const height = Math.max(y + 3, 9)
    s.cylinder(x, y - height / 2, z, 15, height, rock, 21, 9)
    s.cylinder(x, -1.7, z, 21.5, 1.3, '#f8cb91', 24, 9)
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4
      s.ball(
        x + 13 * Math.cos(a),
        y - 0.44,
        z + 13 * Math.sin(a),
        3.7,
        2.4 + r() * 2,
        3.8,
        i % 2 ? '#48934f' : '#68b551',
        7,
      )
    }
    s.cylinder(x, y - 0.8, z, 15.2, 1.3, '#90cb54', 15, 9)
    for (let i = 0; i < 5; i++) {
      const h = 6 + r() * 7
      s.cylinder(x + i * 3 - 6, y + h / 2, z, h / 26, h, '#885239', h / 20, 6)
      for (let j = 0; j < 5; j++)
        s.ball(
          x + i * 3 - 6,
          y + h,
          z,
          1.33,
          0.73,
          5,
          j % 2 ? '#2d9960' : '#72cb4f',
          6,
        ).rotation.set(0.27, j * 0.68, 0, 'YXZ')
    }
  } else if (id === 4 || id === 7) {
    const h = 8 + r() * 70
    if (id === 7) {
      s.cylinder(x, y - 25, z, 12, 52, '#d7faff', 28, 8)
      for (let j = 0; j < 5; j++) {
        const height = 5 + r() * 14
        s.cylinder(x + j * 3 - 6, y + height / 2, z, 0.13, height, '#236276', 4, 7)
        s.cylinder(x + j * 3 - 6, y + height * 0.73, z, 0, height * 0.75, white, 3.8, 7)
      }
    } else {
      for (let j = 0; j < 6; j++)
        s.cylinder(
          x,
          y + h * (j / 6 - 0.36),
          z,
          13 + r() * 3,
          h * 0.185,
          j % 2 ? '#cf5e3a' : '#92382b',
          14 + r() * 3,
          7,
        )
      s.cylinder(x, y + h * 0.566, z, 15, h * 0.06, ground, 17, 7)
    }
  } else if (id === 6) {
    const h = 26 + r() * 112,
      w = 12 + r() * 16
    s.box(x, y + h / 2 - 98, z, w, h + 180, w, rock)
    s.box(x, y + h - 5, z, w * 0.67, 6, w * 0.73, steel)
    s.cylinder(x, y + h + 3, z, 0.22, 11, steel)
    l.ball(x, y + h + 9, z, 0.52, 0.52, 0.52, gold, 6)
    const c = [light, '#79ffff', gold][seed % 3]
    for (const k of sides) {
      for (let i = 0; i < 18; i++) {
        const row = y + h - 14 - i * 4
        if (r() > 0.25) l.box(x, row, z + k * w * 0.501, w * 0.87, 1.3, 0.15, c)
        if (r() > 0.25) l.box(x + k * w * 0.501, row, z, 0.15, 1.3, w * 0.87, c)
      }
      l.box(x + k * w * 0.5, y + h - 49, z, 0.36, 88, 0.36, light)
    }
  } else if (id === 5 || id === 10) {
    const inv = id === 10
    const h = inv ? 48 + r() * 25 : r() * 19 + 3
    const yy = y + h
    s.cylinder(x, yy + (inv ? 5 : -38), z, inv ? 21 : 10, inv ? 11 : 76, rock, inv ? 12 : 19, 9)
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4,
        dx = x + 8 * Math.cos(a),
        dz = z + 8 * Math.sin(a),
        size = 4 + r() * 12
      if (inv) {
        s.cylinder(dx, yy - size / 2, dz, 1.6, size, '#724456', 0.7, 7)
        s.ball(dx, yy - size, dz, 5, 6, 5, j % 2 ? '#2fa994' : '#95dd6b', 8)
        l.cylinder(dx, yy - size - 5, dz, 0.05, 11, light, 0.14, 5)
        l.ball(dx, yy - size - 10, dz, 0.34, 0.55, 0.34, '#fffebe', 6)
      } else {
        s.cylinder(dx, yy + size * 0.4, dz, 1.9, size, '#199fa7', 2.7, 6).rotation.z =
          0.25 * Math.sin(a)
        l.cylinder(dx, yy + size * 0.83, dz, 0.08, 3.1, light, 1.9, 6)
      }
    }
  } else if (id === 11) {
    s.cylinder(x, y - 31, z, 7, 60, rock, 3, 8)
    s.cylinder(x, y, z, 8, 1, ground, 7, 8)
    l.piece(new T.TorusGeometry(9, 0.24, 6, 28), x, y + 11, z, light).rotation.y = seed
    s.ball(x, y + 11, z, 6, 6, 6, ['#55a3dc', '#c96b49', '#58b38e'][seed % 3], 14)
    l.piece(new T.TorusGeometry(7, 0.12, 6, 28), x, y + 11, z, white).rotation.x = 1.28
  } else {
    const w = r() * 35 + 9
    for (let j = 0; j < 5; j++) {
      const b = s.box(x, y + j * 3, z, w - j * 0.95, 3, 16 - j * 2, j % 2 ? rock : ground)
      b.rotation.y = seed
    }
    for (const k of sides)
      l.box(
        x + k * Math.sin(seed) * 8.1,
        y + 1,
        z + k * Math.cos(seed) * 8.1,
        w * 0.83,
        0.66,
        0.24,
        light,
      ).rotation.y = seed
  }
}
function span(s: Shapes, l: Shapes, a: Point, b: Point, r: Route, id: number) {
  const pal = colors(id)
  const yaw = heading(a, b)
  const slope = Math.atan2(b.y - a.y, range(a, b))
  const len = Math.hypot(range(a, b), b.y - a.y),
    width = r.wide
  const mid = mix(a, b, 0.5)
  const rail = r.mode === 'rail'
  const wild = [2, 4, 7, 10].includes(id) && !rail
  const fly = airborne(r.mode)
  const baseColor = wild ? pal.ground : rail ? steel : pal.ground
  function beam(layer: Shapes, side: number, y: number, w: number, h: number, c: string) {
    const p = offset(mid, yaw, side)
    layer.box(p.x, p.y + y, p.z, w, h, len + 0.9, c).rotation.set(slope, -yaw, 0, 'YXZ')
  }
  if (fly) {
    for (const k of sides)
      for (let j = 0; j < 6; j++) {
        const q = offset(mix(a, b, j / 6), yaw, k * width * 0.72)
        l.box(q.x, q.y - 0.38, q.z, 0.39, 0.17, 2.4, pal.light).rotation.set(slope, -yaw, 0, 'YXZ')
      }
    if (r.mode === 'river' || id === 5) beam(l, 0, -1.1, width * 1.75, 1.3, '#12bbd6')
  } else {
    beam(s, 0, -0.46, width * 2, 0.92, baseColor)
    beam(s, 0, -1.7, width * 1.94, 1.8, pal.rock)
    s.cylinder(a.x, a.y - 0.5, a.z, width, 1, baseColor, width, 18)
    if (wild) {
      beam(s, 0, -6, width * 1.99, 10, pal.rock)
      for (let j = 0; j < 9; j++) {
        const q = mix(a, b, j / 9)
        for (const k of sides) {
          const u = offset(q, yaw, (width + 1.6) * k)
          s.ball(u.x, u.y - 1.6, u.z, 3, 2.4, 3.4, id === 7 ? '#c3e6ee' : pal.rock, 7)
        }
      }
    }
    for (const k of sides) {
      beam(
        rail ? l : s,
        k * (rail ? 2.36 : width - 0.61),
        0.045,
        rail ? 0.34 : 0.19,
        0.09,
        rail ? pal.light : white,
      )
      if (!wild) beam(l, k * (width - 0.2), -0.51, 0.46, 0.21, pal.light)
      if (id === 7) beam(l, k * (width - 1.45), 0.45, 0.72, 0.78, '#ff9124')
      for (let j = 0; j < 5; j++) {
        const q = offset(mix(a, b, (j + 0.5) / 5), yaw, (width - 0.38) * k)
        s.box(q.x, q.y + 0.5, q.z, 0.32, 1, 0.32, steel)
        l.box(q.x, q.y + 1, q.z, 0.4, 0.21, 0.4, pal.light)
        if (r.mode === 'buggy' || rail) {
          const e = mix(a, b, (j + 0.5) / 5)
          s.box(
            e.x,
            e.y + 0.045,
            e.z,
            rail ? 6 : 0.23,
            0.12,
            rail ? 1 : 3.1,
            rail ? '#916f59' : white,
          ).rotation.set(slope, -yaw, 0, 'YXZ')
        }
      }
    }
  }
}
export function terrain(parent: T.Group, c: Chapter, index: number, side: number) {
  const goal = c.stops[index],
    id = c.id
  const r = route(c, index, side)
  const s = new Shapes(),
    l = new Shapes()
  const { light, rock, ground } = colors(id)
  const rand = randomSequence(id * 121 + index)
  const points = r.points
  if (!goal.port || (id === 11 && index === 4)) {
    const first = points[0]
    if (index > 0 && !c.stops[index - 1].port && !(id === 2 && index === 8)) {
      s.cylinder(first.x, first.y - 1.6, first.z, 17, 3, ground, 15, 20)
      s.cylinder(first.x, first.y - 7, first.z, 15, 8, rock, 7, 20)
    }
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        angle = heading(a, b)
      if (!(id === 2 && index === 8)) span(s, l, a, b, r, id)
      verge(s, l, a, b, r, id, i)
      if (i < points.length - 1) {
        const p = pivot(parent, b.x, b.y, b.z)
        p.rotation.y = -angle
        for (const k of sides) {
          const e = offset(b, angle, k * (r.wide + 28 + rand() * 18))
          habitat(id, s, l, e, 10_000 * id + index * 50 + i * 2 + k)
          if (id === 6 || id === 2 || id === 7 || id === 4) {
            const f = offset(b, angle, k * (r.wide + 85 + rand() * 40), rand() * 75 - 30)
            habitat(id, s, l, f, 10_000 * id + index * 50 + i * 2 + k + 21)
          }
        }
        if (id === 3 && (index < 5 || index === 7)) {
          const floor = goal.voice === 'gallery'
          for (const k of sides) {
            const edge = offset(b, angle, k * 18)
            s.box(edge.x, b.y + 11, edge.z, 4, 29, 5, steel).rotation.y = -angle
            l.box(edge.x, b.y + 10, edge.z, 4.2, 21, 0.27, light).rotation.y = -angle
          }
          s.box(b.x, b.y + 24, b.z, 41, 3, 6, rock).rotation.y = -angle
          if (floor)
            for (const k of sides) {
              const glass = new T.Mesh(
                new T.BoxGeometry(0.12, 4, 32),
                new T.MeshPhongMaterial({ color: '#86f8ff', transparent: true, opacity: 0.21 }),
              )
              glass.position.set(13 * k, 2, 0)
              p.add(glass)
            }
        }
        if (id === 5 || (id === 7 && index === 1)) {
          s.cylinder(b.x, b.y + 44, b.z, 35, 13, rock, 41, 9)
          for (let j = 0; j < 8; j++)
            s.cylinder(
              b.x + rand() * 48 - 24,
              b.y + 32,
              b.z + rand() * 48 - 24,
              4,
              rand() * 17 + 8,
              rock,
              0,
              6,
            )
        }
        if (id === 4 && index === 1 && side < 0) {
          s.cylinder(b.x, b.y - 38, b.z, 6, 70, rock, 8, 8)
        }
      }
    }
  }
  if (!goal.port) {
    const radius = goal.task === 'rescue' ? 45 : goal.task === 'ward' ? 42 : 32
    if (!(id === 12 && index === 6) && !(id === 2 && index >= 7) && goal.voice !== 'gallery') {
      s.cylinder(goal.x, goal.y - 1.58, goal.z, radius, 3, ground, radius - 1, 30)
      s.cylinder(goal.x, goal.y - 8, goal.z, radius - 1, 10, rock, radius * 0.67, 15)
      l.cylinder(goal.x, goal.y - 3, goal.z, radius - 0.45, 0.24, light, radius - 0.45, 30)
      for (let j = 0; j < 14; j++) {
        const a = (2 * Math.PI * j) / 14
        const pos = offset(goal, a, radius - 1.6)
        if (id === 2 && j % 3 === 0) {
          const tree = pivot(parent, pos.x, pos.y, pos.z),
            palmTree = new Shapes()
          palm(palmTree, 0, 0, 6 + rand() * 3)
          palmTree.finish(tree)
        }
        l.box(pos.x, pos.y + 0.012, pos.z, 0.3, 0.05, 4, light).rotation.y = -a
      }
    }
    const station = offset(goal, r.yaw, 5.4, 3)
    s.cylinder(station.x, station.y + 0.77, station.z, 0.68, 1.54, steel, 0.99, 8)
    l.cylinder(station.x, station.y + 1.62, station.z, 0.7, 0.2, light, 0.77, 8)
    const sign = board(parent, goal.action.toUpperCase(), light, 6.6)
    sign.position.set(station.x, station.y + 3, station.z)
    sign.rotation.y = -r.yaw
  }
  if (s.pieces.length > 0) skin(s.finish(parent), id)
  if (l.pieces.length > 0) return l.lights(parent)
  return undefined
}
