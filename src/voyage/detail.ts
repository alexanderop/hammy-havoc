import * as T from 'three'
import { paint, texture, randomSequence } from '../surface'
import type { Shapes } from '../shapes'
import type { Point } from '../arena'
import { offset, heading, mix, range, type Route, airborne } from './routes'

const sides = [-1, 1]
export function skin(mesh: T.Mesh<T.BufferGeometry, T.MeshPhongMaterial>, id: number) {
  const wild = [2, 4, 7, 10].includes(id)
  const c = paint(512)
  const rand = randomSequence(id * 31)
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 512, 512)
  if (wild) {
    for (let i = 0; i < 120; i++) {
      const x = rand() * 512,
        y = rand() * 512,
        r = rand() * 60 + 7
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, id === 7 ? '#19648a18' : '#6f281e21')
      g.addColorStop(1, '#441d1600')
      c.fillStyle = g
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
  } else {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        c.fillStyle = i % 2 === 0 && j % 2 === 0 ? '#1422392b' : '#15203514'
        c.fillRect(i * 128, j * 128, 128, 128)
        c.strokeStyle = '#08132e75'
        c.lineWidth = 2
        c.strokeRect(i * 128, j * 128, 128, 128)
        c.strokeStyle = '#ffffffd9'
        c.strokeRect(i * 128 + 3, j * 128 + 3, 122, 122)
        c.fillStyle = '#0c234866'
        for (const k of [8, 118])
          for (const a of [8, 118]) c.fillRect(i * 128 + k, j * 128 + a, 3, 3)
      }
  }
  for (let i = 0; i < 11_000; i++) {
    c.fillStyle = i % 2 ? '#ffffff49' : '#0a1c3530'
    c.fillRect(rand() * 512, rand() * 512, rand() * 4 + 0.5, rand() * 2 + 0.5)
  }
  const map = texture(c)
  map.wrapS = map.wrapT = T.RepeatWrapping
  const geo = mesh.geometry,
    positions = geo.attributes['position'],
    normals = geo.attributes['normal']
  const uv = new Float32Array(2 * positions.count)
  for (let i = 0; i < positions.count; i++) {
    const vertical = Math.abs(normals.getY(i)) < 0.6
    uv[i * 2] =
      (vertical && Math.abs(normals.getX(i)) > 0.6 ? positions.getZ(i) : positions.getX(i)) / 10
    uv[i * 2 + 1] = (vertical ? positions.getY(i) : positions.getZ(i)) / 10
  }
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
  mesh.material.map = map
  mesh.material.shininess = id === 6 ? 58 : 4
}
export function verge(
  s: Shapes,
  l: Shapes,
  a: Point,
  b: Point,
  r: Route,
  id: number,
  index: number,
) {
  if (airborne(r.mode)) return
  const rand = randomSequence(17 + index * 102 + id)
  const yaw = heading(a, b)
  const slope = Math.atan2(b.y - a.y, range(a, b))
  const wild = [2, 4, 7, 10].includes(id)
  const cold = id === 7
  for (const k of sides) {
    for (let j = 0; j < 10; j++) {
      const mid = mix(a, b, (j + 0.5) / 10)
      const pos = offset(mid, yaw, k * (r.wide - 1.6 + rand() * 1.7))
      const { x, y, z } = pos
      if (wild) {
        if (cold || id === 4) {
          s.ball(x, y, z, rand() + 0.35, 0.12 + rand() * 0.43, 1.3, cold ? '#fffaff' : '#ae553c', 6)
        } else {
          for (let v = 0; v < 4; v++)
            s.ball(
              x + rand(),
              y + 0.38,
              z + rand(),
              0.24,
              0.57 + rand(),
              0.27,
              v % 2 ? '#57a53d' : '#2e805c',
              6,
            ).rotation.z = rand() * 1.7 - 0.8
          if (j % 2 === 1)
            s.ball(x, y + 0.84, z, 0.31, 0.41, 0.31, id === 2 ? '#ff8b38' : '#ff79a8', 7)
        }
        const u = offset(mid, yaw, k * (1.15 + rand() * 0.2))
        s.box(u.x, u.y + 0.03, u.z, 0.22, 0.04, 0.47, cold ? '#99bbd2' : '#b28a5a').rotation.set(
          slope,
          -yaw,
          0,
          'YXZ',
        )
      } else {
        const u = offset(mid, yaw, k * (r.wide - 2.5))
        s.box(u.x, u.y + 0.024, u.z, 0.7, 0.045, 1.55, '#1d334a').rotation.set(
          slope,
          -yaw,
          0,
          'YXZ',
        )
        if (j % 3 === 0)
          l.box(
            u.x,
            u.y + 0.055,
            u.z,
            0.14,
            0.048,
            1.1,
            id === 6 ? '#ff68b7' : '#86f9ff',
          ).rotation.set(slope, -yaw, 0, 'YXZ')
      }
      if (j === 5 && !wild && r.mode !== 'rail') {
        const q = offset(mid, yaw, 0.45 * k)
        l.box(q.x, q.y + 0.054, q.z, 0.2, 0.06, 1.4, '#a4f6ff').rotation.set(
          slope,
          -yaw - k * 0.77,
          0,
          'YXZ',
        )
      }
    }
  }
}
