import * as T from 'three'
import { Shapes } from '../shapes'
import { pivot } from '../sculpt'
import type { Car, Driver } from './simulation'

// Each half folds aft around a shoulder hinge. The segmented foil has a
// raised leading edge and swept tip, with twin illuminated wing fences.
export function solarSail(parent: T.Group, car: Car) {
  const mount = pivot(parent, 0, 1.05, 0.24)
  const paint = car === 'buggy' ? '#ff602c' : car === 'skimmer' ? '#19cee2' : '#943dff'
  const lamps = car === 'interceptor' ? '#ff8ed5' : '#63ffff'
  const wings = [-1, 1].map((side) => {
    const hinge = pivot(mount, side * 0.73)
    const s = new Shapes(),
      lit = new Shapes()
    const spars = [
      [0, -0.98, 0.82, 0],
      [0.48, -0.82, 1.42, 0.12],
      [1.32, -0.44, 1.56, 0.23],
      [2.28, 0.12, 1.67, 0.35],
      [3.2, 0.89, 1.94, 0.56],
      [3.49, 1.25, 2.1, 0.93],
    ]
    for (let i = 1; i < spars.length; i++) {
      const [x0, nose0, tail0, h0] = spars[i - 1]
      const [x1, nose1, tail1, h1] = spars[i]
      const panel = (start: number, end: number, color: string) => {
        const points = []
        for (const [x, nose, tail, h] of [spars[i - 1], spars[i]]) {
          for (const u of [start, end]) {
            points.push(side * x, h - u * 0.28, nose + u * (tail - nose))
          }
        }
        const g = new T.BufferGeometry()
        g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
        g.setIndex([0, 1, 2, 1, 3, 2])
        g.computeVertexNormals()
        lit.piece(g, 0, 0, 0, color)
      }
      panel(0, 0.15, paint)
      panel(0.15, 0.24, '#fff6d8')
      panel(0.24, 0.88, i === 5 ? paint : i % 2 ? '#313591' : '#393cbe')
      panel(0.88, 1, lamps)
      const spar = (z0: number, z1: number, offset: number) => {
        const length = Math.hypot(x1 - x0, z1 - z0, h1 - h0)
        const beam = s.box(
          (side * (x0 + x1)) / 2,
          (h0 + h1) / 2 + offset,
          (z0 + z1) / 2,
          length + 0.07,
          0.095,
          0.11,
          paint,
          0.04,
        )
        beam.quaternion.setFromUnitVectors(
          new T.Vector3(1, 0, 0),
          new T.Vector3(side * (x1 - x0), h1 - h0, z1 - z0).normalize(),
        )
      }
      spar(nose0, nose1, 0)
      spar(tail0, tail1, -0.28)
      lit.box(
        side * x1,
        h1 - 0.14,
        (nose1 + tail1) / 2,
        0.042,
        0.04,
        tail1 - nose1,
        lamps,
      ).rotation.x = 0.28 / (tail1 - nose1)
    }
    lit.ball(side * 3.48, 0.86, 1.58, 0.1, 0.1, 0.28, '#fff')
    s.finish(hinge, true)
    lit.lights(hinge).material.side = T.DoubleSide
    return { side, hinge }
  })
  return (p: Driver, time: number) => {
    const open = p.gliding ? T.MathUtils.smoothstep(p.air, 0.52, 2.84) : 0
    mount.visible = open > 0
    if (!mount.visible) return
    for (const { hinge, side } of wings) {
      hinge.scale.setScalar(open)
      hinge.rotation.set(
        p.vy * 0.009,
        -side * (1 - open) * 1.31,
        side * (0.047 * Math.sin(time * 9) - 0.58 * (1 - open)),
        'YXZ',
      )
    }
  }
}
