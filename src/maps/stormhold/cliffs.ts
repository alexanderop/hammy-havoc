import * as T from 'three'
import type { Shapes } from '../../shapes'
import { randomSequence } from '../../surface'
import { seaLevel } from './sky'
import { cyan, gunmetal, silver } from './masonry'

const { sin, cos, PI } = Math

// A skirt of broken rock hangs from the parapet down into the surf.
export function headland(rock: Shapes, radius: number, depth: number) {
  const rand = randomSequence(733)
  const w = radius + 0.7,
    d = depth + 19
  const columns = 220,
    rows = 18
  const around = (t: number) => {
    // Walk a rectangle, so the rim follows the parapet exactly.
    const length = 4 * (w + d)
    let at = t * length
    for (const [x, z, dx, dz, run] of [
      [w, -d, 0, 1, 2 * d],
      [w, d, -1, 0, 2 * w],
      [-w, d, 0, -1, 2 * d],
      [-w, -d, 1, 0, 2 * w],
    ]) {
      if (at <= run) return { x: x + dx * at, z: z + dz * at, nx: dz, nz: -dx }
      at -= run
    }
    return { x: w, z: -d, nx: 1, nz: 0 }
  }
  const position: number[] = [],
    index: number[] = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      const { x, z, nx, nz } = around((i % columns) / columns)
      const drop = j / rows
      const y = -0.2 + (seaLevel - 4) * drop
      const rough =
        sin(x * 0.7 + z * 0.5) * cos(y * 0.5 + z * 0.33) * 1.3 +
        sin(x * 1.9 - y * 1.3 + z * 1.7) * 0.7 +
        (rand() - 0.5) * 0.9
      const out = drop ** 0.7 * 5 + rough * Math.min(1, drop * 5)
      position.push(x + nx * out, y, z + nz * out)
    }
  const row = columns + 1
  for (let j = 0; j <= rows; j++) {
    // Close the loop on the same random offsets.
    for (let k = 0; k < 3; k++) position[(j * row + columns) * 3 + k] = position[j * row * 3 + k]
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const a = j * row + i
      index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  if (new T.Vector3().fromBufferAttribute(geometry.attributes['normal'], row * 5 + 20).x < 0) {
    geometry.setIndex(index.reverse())
    geometry.computeVertexNormals()
  }
  rock.piece(geometry, 0, 0, 0, '#b9bec8')
  // Ground under the keep, out of play.
  for (const s of [-1, 1]) rock.box(0, -2.1, s * (depth + 10), w * 2 + 2, 4, 20, '#9aa0aa')

  // Sea stacks: tall, faceted and few, so the horizon stays open.
  for (let i = 0; i < 15; i++) {
    const angle = (i / 15) * 2 * PI + rand() * 0.3,
      away = 74 + rand() * 90
    const height = 16 + rand() ** 2 * 44,
      girth = 5 + rand() * 9
    const stack = new T.CylinderGeometry(girth * 0.42, girth, height, 11, 9, false).toNonIndexed()
    const p = stack.attributes['position']
    const phase = rand() * 20
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k),
        y = p.getY(k),
        z = p.getZ(k)
      const n = 1 + 0.2 * sin(y * 0.4 + phase + x * 0.5) + 0.16 * sin(z * 0.9 + y * 0.8 + phase * 2)
      p.setXYZ(k, x * n + y * 0.06 * sin(phase), y + sin(x * 1.1 + z + phase) * 0.9, z * n)
    }
    stack.computeVertexNormals()
    rock.piece(
      stack,
      cos(angle) * away * 1.05,
      seaLevel + height / 2 - 5,
      sin(angle) * away * 1.3,
      i % 2 ? '#a7adb8' : '#c0c4cc',
    )
  }
}

// The rest of the engine lies where it fell. Two arcs of one vast ring.
export function wreckage(metal: Shapes, glow: Shapes) {
  for (const [x, z, start, sweep, tilt] of [
    [96, -34, 0.35, 1.5, 0.35],
    [-104, 52, 1.2, 1.35, -0.5],
  ]) {
    const radius = 58
    const pieces = 13
    for (let i = 0; i < pieces; i++) {
      const a = start + (sweep * i) / pieces
      const point = new T.Vector3(cos(a) * radius, sin(a) * radius, 0)
      point.applyAxisAngle(new T.Vector3(0, 1, 0), tilt + (x > 0 ? PI / 2 : -PI / 2))
      const parts = [
        metal.box(0, 0, 0, 7, (radius * sweep) / pieces + 0.3, 9, i % 3 ? gunmetal : silver),
        metal.box(0, 0, 0, 9, (radius * sweep) / pieces - 1.6, 4, silver),
        glow.box(0, 0, 0, 7.2, (radius * sweep) / pieces - 0.8, 0.5, cyan),
      ]
      for (const part of parts) {
        part.position.copy(point).add(new T.Vector3(x, seaLevel - 12, z))
        part.rotation.order = 'YZX'
        part.rotation.set(0, tilt + (x > 0 ? PI / 2 : -PI / 2), a)
      }
    }
  }
}
