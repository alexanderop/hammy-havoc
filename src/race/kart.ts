import * as T from 'three'
import { armorColor } from '../catalog'
import { Plating } from '../plating'
import { pivot } from '../sculpt'
import { Shapes } from '../shapes'
import type { Car } from './simulation'

const ink = '#16192f',
  rubber = '#191628',
  pearl = '#fff8e4',
  steel = '#8ea9c2',
  gold = '#ffb121'

// The wheel axle is local X. Steering and folding the hub must never change the spin axis.
function wheel(parent: T.Group, side: number, front: boolean, paint: string, light: string) {
  const hub = pivot(parent, side * (front ? 1.04 : 1.14), front ? 0.45 : 0.53, front ? -1.08 : 1.04)
  const tire = pivot(hub)
  const s = new Shapes()
  const disc = (x: number, radius: number, depth: number, color: string) => {
    s.cylinder(side * x, 0, 0, radius, depth, color, radius, 24).rotation.z = Math.PI / 2
  }
  disc(0, 0.52, 0.48, rubber)
  for (const k of [-1, 1]) {
    s.piece(new T.TorusGeometry(0.418, 0.105, 8, 24), k * 0.215, 0, 0, rubber).rotation.y =
      Math.PI / 2
  }
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9
    s.box(0, 0.518 * Math.cos(a), 0.518 * Math.sin(a), 0.43, 0.014, 0.042, '#363449').rotation.x = a
  }
  disc(0.305, 0.38, 0.042, paint)
  disc(0.331, 0.323, 0.028, ink)
  disc(0.347, 0.267, 0.023, light)
  disc(0.36, 0.237, 0.018, ink)
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4
    s.box(
      side * 0.38,
      0.156 * Math.cos(a),
      0.156 * Math.sin(a),
      0.065,
      0.27,
      0.078,
      steel,
    ).rotation.x = a + 0.23
  }
  disc(0.416, 0.131, 0.045, gold)
  disc(0.447, 0.072, 0.036, ink)
  s.finish(tire, true)
  tire.scale.setScalar(front ? 0.86 : 1)
  return { hub, tire, front, side }
}

// Three open-cockpit silhouettes share the same wheelbase and collision envelope.
export function kart(group: T.Group, car: Car, skin: number) {
  const body = pivot(group)
  const manta = car === 'skimmer',
    vortex = car === 'interceptor'
  const color = manta ? '#10c4de' : vortex ? '#8842fa' : '#ff5429'
  const accent = manta ? '#f65b9a' : vortex ? '#ffb629' : '#ffe049'
  const light = vortex ? '#ff83ec' : '#67ffff'
  const s = new Plating(1),
    lit = new Shapes()
  const wheels = []
  s.plate(0, 0, 0, ink, [
    [0.21, 0.68, 1.32],
    [0.36, 0.88, 1.63],
    [0.52, 0.83, 1.57],
  ])
  s.plate(0, 0, 0, color, [
    [0.36, 0.73, 1.56],
    [0.58, 0.85, 1.69],
    [0.84, 0.77, 1.41],
    [0.97, 0.65, 1.04],
  ])
  // Recessed bucket seat with a contrasting band in the driver's locker paint.
  s.box(0, 0.92, 0.19, 1.18, 0.24, 1.29, ink, 0.11)
  s.box(0, 1.13, 0.69, 1.06, 0.64, 0.26, ink, 0.11).rotation.x = 0.17
  s.box(0, 1.35, 0.76, 0.98, 0.14, 0.21, armorColor(skin), 0.06).rotation.x = 0.17
  s.box(0, 0.96, -0.77, 1.13, 0.32, 0.49, ink, 0.14)
  s.box(0, 1.12, -0.75, 0.74, 0.08, 0.28, steel, 0.035)
  s.cylinder(0, 1.365, -0.755, 0.085, 0.56, ink).rotation.x = 0.42
  // Nose fairing and split racing stripe.
  const nose = vortex ? 0.49 : manta ? 0.76 : 0.89
  s.plate(
    0,
    0,
    -1.34,
    color,
    [
      [0.32, nose, 0.54],
      [0.58, nose, 0.58],
      [0.87, 0.64, 0.48, 0.08],
      [1.09, 0.49, 0.28, 0.31],
    ],
    0.52,
  )
  s.box(0, 0.34, -1.83, 2.1, 0.19, 0.41, ink, 0.085)
  s.box(0, 0.43, -1.82, 2.04, 0.09, 0.38, pearl, 0.04)
  s.box(0, 0.44, 1.64, 1.56, 0.24, 0.31, ink, 0.1)
  s.box(0, 0.55, 1.66, 1.32, 0.08, 0.31, steel, 0.03)
  s.box(0, 0.84, 1.36, 1.43, 0.52, 0.6, color, 0.14)
  s.box(0, 0.88, 1.65, 0.62, 0.34, 0.1, ink, 0.045)
  for (let i = 0; i < 3; i++)
    lit.box(0, 0.78 + i * 0.093, 1.711, 0.44 - i * 0.075, 0.037, 0.025, i === 2 ? pearl : '#ff5039')
  for (const k of [-1, 1]) {
    wheels.push(wheel(group, k, true, accent, light), wheel(group, k, false, accent, light))
    s.box(k * 0.115, 0.73, -1.84, 0.132, 0.026, 0.354, pearl).rotation.x = -1.015
    s.box(k * 0.115, 0.99, -1.53, 0.132, 0.026, 0.49, pearl).rotation.x = -0.473
    s.box(k * 0.116, 0.523, -1.916, 0.132, 0.158, 0.035, pearl, 0.012)
    s.box(k * 0.91, 0.59, 0, 0.49, 0.54, 1.03, color, 0.17)
    s.box(k * 1.14, 0.55, 0, 0.09, 0.15, 0.84, pearl, 0.04)
    s.box(k * 0.945, 0.85, 0.05, 0.33, 0.1, 0.79, accent, 0.05)
    s.box(k * 0.765, 0.53, -1.71, 0.48, 0.3, 0.28, ink, 0.09)
    lit.box(k * 0.765, 0.56, -1.855, 0.35, 0.127, 0.056, light, 0.026)
    // Paired exhausts frame the brake light in the chase view.
    for (const [z, r, d, c] of [
      [1.63, 0.285, 0.37, ink],
      [1.8, 0.26, 0.18, steel],
      [1.91, 0.222, 0.07, ink],
    ] as const)
      s.cylinder(k * 0.555, 0.83, z, r, d, c, r, 20).rotation.x = Math.PI / 2
    lit.piece(new T.TorusGeometry(0.173, 0.025, 6, 20), k * 0.555, 0.83, 1.96, light)
    lit.ball(k * 0.555, 0.83, 1.949, 0.12, 0.12, 0.023, '#ff9944')
    if (manta) {
      s.plate(
        k * 0.93,
        0,
        0.38,
        color,
        [
          [0.92, 0.17, 0.6],
          [1.04, 0.52, 0.82, 0.22],
          [1.16, 0.22, 0.59, 0.28],
        ],
        0.53,
      ).rotation.z = k * 0.16
      s.box(k * 1.26, 1.26, 0.98, 0.1, 0.46, 0.91, accent, 0.045).rotation.x = 0.51
      lit.box(k * 1.325, 1.27, 1.03, 0.024, 0.064, 0.75, light).rotation.x = 0.51
    } else if (vortex) {
      s.box(k * 0.71, 1.15, 1.31, 0.1, 0.74, 0.22, ink, 0.04).rotation.x = 0.32
      s.box(k * 1.27, 1.52, 1.44, 0.125, 0.4, 0.77, accent, 0.05).rotation.x = 0.13
      s.box(k * 1.01, 0.51, -1.8, 0.155, 0.31, 0.52, color, 0.06)
    } else {
      s.box(k * 1.115, 1.068, 1.04, 0.77, 0.148, 1.03, color, 0.07)
      s.box(k * 1.115, 1.15, 1.035, 0.22, 0.04, 0.94, accent, 0.017)
      lit.box(k * 1.115, 1.07, 1.559, 0.54, 0.066, 0.029, '#ff413a')
      s.box(k * 0.74, 0.97, -1.05, 0.5, 0.18, 0.91, color, 0.08)
    }
  }
  if (vortex) {
    s.box(0, 1.49, 1.44, 2.52, 0.148, 0.49, color, 0.067).rotation.x = 0.12
    lit.box(0, 1.47, 1.696, 2.33, 0.047, 0.03, light)
  } else {
    s.box(0, 1.1, 1.24, 1.33, 0.14, 0.52, pearl, 0.06)
    for (let i = -2; i <= 2; i++) s.box(i * 0.19, 1.175, 1.27, 0.105, 0.034, 0.34, ink, 0.016)
  }
  s.armor(body)
  lit.lights(body)
  return { body, wheels }
}
