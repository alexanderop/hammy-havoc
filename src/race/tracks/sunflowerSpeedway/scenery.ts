import * as T from 'three'
import { Shapes } from '../../../shapes'
import { randomSequence } from '../../../surface'
import { mount, scatter, section } from '../../trackKit/props'
import type { Course } from '../compiler'

function flowers() {
  const s = new Shapes()
  s.box(0, 1.3, 0, 0.14, 3, 0.14, '#489335')
  s.ball(0, 2.85, 0.1, 0.55, 0.55, 0.29, '#844121', 7)
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5
    s.ball(
      0.7 * Math.sin(a),
      2.85 + 0.7 * Math.cos(a),
      0,
      0.28,
      0.46,
      0.13,
      i % 2 ? '#ffbc0a' : '#ffe137',
      5,
    ).rotation.z = -a
  }
  for (const k of [-1, 1])
    s.ball(0.36 * k, 1.18, 0, 0.6, 0.21, 0.23, '#72be19', 6).rotation.z = 0.5 * k
  return s
}
export function meadow(scene: T.Scene, track: Course) {
  const rng = randomSequence(139)
  const field: number[][] = [],
    trees: number[][] = []
  const hill = section(track, 'Hill')
  for (let d = 78; d < track.length - 70; d += 4) {
    for (const k of [-1, 1]) {
      const x = track.widthAt(d)
      if (d > hill - 10 && d < hill + 120) continue
      if (d % 16 === 14) trees.push([d, k * (x + 16 + rng() * 5), -3, 1 + rng() * 0.8, 0])
      for (let i = 0; i < (d < track.length * 0.38 ? 3 : 1); i++) {
        field.push([
          d + rng() * 3,
          k * (x + 3 + i * 3 + rng()),
          -1 - 0.35 * i,
          0.8 + rng() * 0.77,
          -k * 0.68 + rng() * 0.32,
        ])
      }
    }
  }
  const tree = new Shapes()
  tree.cylinder(0, 1, 0, 0.71, 10, '#824530', 1, 7)
  tree.ball(0, 7, 0, 4.6, 5.4, 4.6, '#439e33', 8)
  tree.ball(1, 9, 0, 3.8, 4.6, 3.8, '#92d220', 8)
  scatter(scene, track, tree, trees)
  scatter(scene, track, flowers(), field)
  for (let d = hill; d < hill + 110; d += 10) {
    const tunnel = mount(scene, track, d, 0)
    const s = new Shapes()
    for (const k of [-1, 1]) {
      s.box(k * 21, 2, 0, 12, 24, 13, '#936445')
      s.ball(k * 23, 14, 0, 11, 8, 11, '#56ac35', 8)
    }
    s.box(0, 17, 0, 32, 5, 13, '#886544')
    s.ball(0, 22, 0, 21, 7, 11, '#8dcc32', 8)
    s.finish(tunnel)
  }
  const base = mount(scene, track, section(track, 'Wheel') + 95, -45, 28)
  const wheel = new T.Group()
  base.add(wheel)
  const s = new Shapes()
  for (const k of [-1, 1]) {
    s.box(k * 9, -21, 0, 3, 46, 3, '#ec405e').rotation.z = k * 0.4
    s.piece(new T.TorusGeometry(24, 1.35, 8, 60), 0, 0, k * 3, '#ffb31e')
  }
  s.finish(base)
  const spokes = new Shapes()
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    spokes.box(12 * Math.cos(a), 12 * Math.sin(a), 0, 24, 0.63, 0.63, '#fff5ce').rotation.z = a
    spokes.box(
      24 * Math.cos(a),
      24 * Math.sin(a),
      0,
      3,
      2,
      7,
      i % 2 ? '#ff4e69' : '#53ebe9',
    ).rotation.z = a
  }
  spokes.ball(0, 0, 0, 5, 5, 5, '#ff6441')
  spokes.finish(wheel)
  return (time: number) => {
    wheel.rotation.z = time * 0.55
  }
}
