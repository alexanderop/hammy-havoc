import * as T from 'three'
import { Shapes } from '../../shapes'
import type { Block } from '../../arena'
import { axle, tube } from './definition'
import {
  both,
  team,
  cream,
  honey,
  mint,
  teal,
  bedding,
  signpost,
  timber,
  dish,
  espresso,
} from './habitat'
import { bedroom } from './bedroom'

function express(scene: T.Scene, s: Shapes, sign: number) {
  const { height: h, span, end, clearance } = tube
  const x = tube.x * sign,
    y = h + clearance / 2,
    color = team(sign)
  const shell = new T.Mesh(
    new T.CylinderGeometry(2.4, 2.4, 2 * end, 32, 1, true),
    new T.MeshPhongMaterial({
      color,
      specular: 0xffffff,
      shininess: 85,
      transparent: true,
      opacity: 0.22,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  shell.position.set(x, y, 0)
  shell.rotation.x = Math.PI / 2
  scene.add(shell)
  s.box(x, h - 0.16, 0, span + 0.4, 0.32, 2 * end, color, 0.12)
  s.box(x, h, 0, span - 0.36, 0.025, 2 * end, espresso)
  for (const k of both) {
    s.box(x + k * 1.72, h + 0.032, 0, 0.12, 0.064, 2 * end, honey)
    s.box(x + k * 1.58, y + 1.79, 0, 0.06, 0.065, 2 * end, cream)
  }
  for (let i = -end; i <= end; i++) {
    const portal = Math.abs(i) === end
    s.piece(
      new T.TorusGeometry(2.38, portal ? 0.285 : 0.068, 6, 32),
      x,
      y,
      i,
      portal ? honey : color,
    )
    if (i % 2) continue
    for (const k of both)
      s.box(x + k * 0.55, h + 0.033, i * sign, 1.42, 0.06, 0.37, honey).rotation.y =
        -sign * k * 0.56
  }
  // The striped gateway doubles as a sign seen from the lower path.
  for (const k of both) {
    for (let i = -1; i <= 1; i++)
      s.box(x + i * 0.93, y + 2.35, k * end, 0.59, 0.56, 0.63, cream, 0.11)
    s.box(x, y + 2.22, k * end, 4.2, 0.89, 0.53, color, 0.19)
  }
}

function wheel(scene: T.Scene, r: number) {
  const spin = new Shapes()
  for (const k of both) {
    spin.piece(new T.TorusGeometry(7.21, 0.39, 8, 56), k * 1.84, 0, 0, teal).rotation.y =
      Math.PI / 2
    spin.piece(new T.TorusGeometry(7.22, 0.14, 6, 56), k * 2.18, 0, 0, mint).rotation.y =
      Math.PI / 2
  }
  for (let i = 0; i < 60; i++) {
    const a = (2 * Math.PI * i) / 60
    spin.box(
      0,
      7.27 * Math.cos(a),
      7.27 * Math.sin(a),
      3.7,
      0.32,
      0.72,
      i % 5 ? mint : honey,
      0.07,
    ).rotation.x = a
  }
  for (let i = 0; i < 5; i++) {
    const a = (2 * Math.PI * i) / 5
    spin.box(-1.91, 3.55 * Math.cos(a), 3.55 * Math.sin(a), 0.34, 7, 0.79, teal, 0.16).rotation.x =
      a
  }
  spin.cylinder(-1.6, 0, 0, 1.64, 0.72, honey, 1.64, 28).rotation.z = Math.PI / 2
  spin.ball(-1.22, 0, 0, 0.38, 1.12, 1.12, cream)
  const wheel = spin.finish(scene, true)
  wheel.position.set(2 - r, axle, 0)
  return wheel
}

function bottle(s: Shapes, r: number) {
  const x = r - 0.78
  s.cylinder(x, 9, 0, 2.49, 10, '#4fc8ef', 2.49, 32)
  s.cylinder(x, 14.4, 0, 2.26, 0.8, '#92eeff', 2.5, 32)
  s.cylinder(x, 3.15, 0, 2.32, 1.7, '#eb4873', 1.18, 32)
  for (const y of [4.1, 13.8]) s.cylinder(x, y, 0, 2.58, 0.44, cream, 2.58, 32)
  for (let i = 0; i < 10; i++)
    s.box(x - 2.5, 5.6 + i * 0.74, 0, 0.07, 0.092, i % 3 ? 0.62 : 1.04, cream)
  s.cylinder(x - 1.11, 1.55, 0, 0.36, 2.72, '#b7b7da').rotation.z = -0.9
  s.ball(x - 2.13, 0.69, 0, 0.34, 0.34, 0.34, '#72547e')
  for (const k of both) {
    s.cylinder(x - 0.65, 9, k * 2.33, 0.092, 7.4, '#b3f0ff')
    s.ball(x - 0.88, 12.25, k * 2.29, 0.29, 0.71, 0.14, '#dcf8ff')
  }
}

export function heavenScenery(scene: T.Scene, blocks: Block[], radius: number, depth: number) {
  bedding(scene, blocks, radius, depth)
  bedroom(scene, radius, depth)
  const s = new Shapes()
  for (const b of blocks) {
    if (
      b.kind === 'base' ||
      b.kind === 'canopy' ||
      b.kind === 'pod' ||
      b.kind === 'cargo' ||
      b.kind === 'step' ||
      b.kind === 'tower'
    )
      timber(s, b)
    if (b.kind === 'bench') dish(s, b)
  }
  for (const sign of both) {
    express(scene, s, sign)
    signpost(scene, sign, depth)
  }
  bottle(s, radius)
  s.finish(scene, true)
  const rotor = wheel(scene, radius)
  return (time: number) => {
    rotor.rotation.x = time * 0.7
  }
}
