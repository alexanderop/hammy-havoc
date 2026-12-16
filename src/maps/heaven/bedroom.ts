import type * as T from 'three'
import { Shapes } from '../../shapes'
import { both, cream, team, teal, honey, mint, espresso } from './habitat'

export function bedroom(scene: T.Scene, r: number, d: number) {
  furniture(scene, r, d)
  const s = new Shapes()
  for (const k of both) {
    s.box(0, 0.66, k * (d + 0.31), 2 * r + 1.2, 1.36, 0.62, team(k), 0.15)
    s.box(k * (r + 0.31), 0.66, 0, 0.62, 1.36, 2 * d, teal, 0.15)
    for (const y of [1.32, 13]) {
      s.box(0, y, k * (d + 0.32), 2 * r + 1.28, 0.32, 0.67, cream, 0.11)
      s.box(k * (r + 0.32), y, 0, 0.67, 0.32, 2 * d, cream, 0.11)
    }
    for (let i = -r + 1; i < r; i += 2) s.cylinder(i, 7, k * (d + 0.26), 0.072, 12, cream, 0.072, 6)
    for (let i = -d + 1; i < d; i += 2) s.cylinder(k * (r + 0.26), 7, i, 0.072, 12, cream, 0.072, 6)
  }
  s.finish(scene, true)
}

function plush(s: Shapes, x: number, z: number) {
  const fur = '#ca784f'
  s.ball(x, 7, z, 7.4, 8.8, 6, fur)
  s.ball(x, 6, z + 3.8, 5.3, 6, 2.4, cream)
  for (const k of both) {
    s.ball(x + k * 7.5, 6.6, z, 3.1, 6.4, 3.2, fur).rotation.z = k * 0.47
    s.ball(x + k * 5, 2.7, z + 5.9, 3.6, 4.4, 3.1, fur)
    s.ball(x + k * 5, 2.7, z + 8.1, 2.72, 3.1, 1.1, '#ffbfa2')
    s.ball(x + k * 6.2, 22, z, 3.2, 3.2, 2.2, fur)
    s.ball(x + k * 6.2, 22, z + 1, 2.2, 2.2, 1.5, '#ffbfa2')
  }
  s.ball(x, 17, z, 9, 8.1, 6.9, fur, 24)
  s.ball(x, 15, z + 5.3, 4.8, 3.8, 2.1, cream)
  s.ball(x, 16, z + 7.5, 1.54, 1.02, 0.78, espresso)
  for (const k of both) {
    s.ball(x + k * 3.68, 18.3, z + 6.1, 0.71, 0.99, 0.6, espresso)
    s.ball(x + k * 3.68 - 0.19, 18.66, z + 6.62, 0.21, 0.23, 0.17, cream, 8)
    s.ball(x + k * 5.36, 16, z + 5.45, 1.22, 0.58, 0.41, '#ff8b79')
    s.ball(x + k * 2.3, 10.8, z + 5.81, 2.8, 1.97, 1.1, team(1)).rotation.z = k * 0.22
  }
  s.ball(x, 10.8, z + 6.7, 1.5, 1.43, 1.2, honey)
}

function furniture(scene: T.Scene, r: number, d: number) {
  const s = new Shapes(),
    wall = '#85cddd',
    wood = '#dd9156'
  const w = r + 25,
    back = d + 24
  // Open the window onto the existing panorama and let the room receive
  // the sky lighting without projecting a roof-shaped shadow over the arena.
  s.box(0, -1.7, 0, 2 * w, 2, 2 * back, wood)
  s.box(0, 21, back, 2 * w, 52, 1, wall)
  s.box(0, 21, -back, 2 * w, 52, 1, wall)
  s.box(w, 21, 0, 1, 52, 2 * back, wall)
  for (const k of both) s.box(-w, 21, (k * (back + 20)) / 2, 1, 52, back - 20, wall)
  s.box(-w, 1, 0, 1, 6, 40, wall)
  s.box(-w, 42, 0, 1, 14, 40, wall)
  for (const y of [4, 20, 35]) s.box(-w + 1, y, 0, 2.2, 1.32, 42, cream, 0.21)
  for (const z of [-20, 0, 20]) s.box(-w + 1, 19, z, 1.3, 31, 1.3, cream, 0.19)
  for (const k of both) {
    for (let i = 0; i < 5; i++) {
      s.cylinder(-w + 2.6, 19.5, k * (19 + i * 2.32), 1.53, 39, i % 2 ? '#fb9972' : '#ffb987')
    }
    for (let i = -6; i <= 6; i++) {
      s.box(i * 7, 20, k * (back - 0.6), 3.5, 49, 0.16, '#a5e0dc')
    }
    s.box(0, 36, k * (back - 0.7), 2 * w, 1.4, 1.2, cream)
  }
  // Oversized objects just beyond the bars establish hamster scale.
  plush(s, -15, -d - 12)
  const colors = [team(1), mint, honey, team(-1), '#9066d7', '#f86398']
  for (let i = 0; i < 9; i++) {
    const x = 6 + 4 * i,
      h = 15 + ((i * 7) % 11),
      z = -d - 13
    s.box(x, h / 2, z, 3.94, h, 13, colors[i % colors.length], 0.37)
    for (const y of [1.4, 2.2, h - 2]) s.box(x, y, z + 6.46, 3.8, 0.34, 0.18, cream)
    s.box(x, h - 6.15, z + 6.49, 2.3, 4.2, 0.11, cream, 0.05)
    s.ball(x, h - 6, z + 6.6, 0.68, 0.68, 0.18, colors[(i + 2) % colors.length])
  }
  for (const k of both) {
    const x = k * 17,
      z = d + 11
    s.cylinder(x, 5, z, 6, 12, k > 0 ? teal : team(1), 4.4, 24)
    s.cylinder(x, 10.5, z, 6.3, 1.3, cream, 6.3, 24)
    if (k > 0) {
      for (let i = 0; i < 7; i++) {
        const a = i * 0.92
        const u = x + 3.3 * Math.cos(a),
          v = z + 3.3 * Math.sin(a),
          h = 19 + i * 1.7
        s.cylinder(u, h / 2, v, 1.43, h, colors[i % colors.length], 1.43, 6)
        s.cylinder(u, h + 1.6, v, 0.48, 3.2, '#fcc687', 1.43, 6)
        s.cylinder(u, h + 3.79, v, 0.035, 1.21, espresso, 0.48, 6)
      }
    } else {
      for (let i = 0; i < 11; i++) {
        const a = i * 0.57
        s.ball(
          x + 4 * Math.cos(a),
          15 + (i % 3),
          z + 4 * Math.sin(a),
          2.88,
          10,
          2.7,
          i % 2 ? '#47bc72' : '#89cc51',
        ).rotation.set(0.72 * Math.sin(a), 0, -0.72 * Math.cos(a))
      }
    }
  }
  // Rows of toy cubbies with a striped back wall and bins.
  for (const y of [0, 14, 28, 42]) s.box(w - 7, y, 0, 14, 1.26, back * 2, cream)
  for (let i = -3; i <= 3; i++) {
    s.box(w - 7, 21, i * 16, 14, 42, 1.08, cream)
    for (let j = 0; j < 3; j++) {
      if ((i + j) % 3 === 0) continue
      const y = 5 + j * 14,
        z = i * 16 - 8
      s.box(w - 7, y, z, 13, 9, 14, colors[(i + j + 3) % colors.length], 0.78)
      s.box(w - 13.53, y + 1, z, 0.17, 1.63, 5, cream, 0.16)
      s.box(w - 13.64, y + 1, z, 0.1, 0.79, 4, espresso)
    }
  }
  s.finish(scene).castShadow = false
}
