import * as T from 'three'
import { randomSequence } from '../surface'
import type { Course } from './tracks/compiler'

// A six-sided quartz prism. Vary the facet brightness from root to tip
// in the mesh so all the different heights and hues share one material.
function quartz() {
  const vertices: number[] = []
  const colors: number[] = []
  function point(i: number, y: number, r: number, light: number) {
    const a = (i * Math.PI) / 3
    vertices.push(Math.cos(a) * r, y, Math.sin(a) * r)
    colors.push(light, light, light)
  }
  for (let i = 0; i < 6; i++) {
    const shine = [0.26, 0.84, 0.42, 0.65, 0.23, 0.55][i]
    const shoulder = (side: number) => point(side, 0.71, 1, shine)
    const base = (side: number) => point(side, 0, 0.66, shine * 0.06)
    base(i)
    shoulder(i)
    base(i + 1)
    shoulder(i)
    shoulder(i + 1)
    base(i + 1)
    point(i, 0.71, 1, shine * 1.65)
    point(0, 1, 0.12, 3.8)
    point(i + 1, 0.71, 1, shine * 1.65)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geo
}

export function crystals(scene: T.Scene, { pose }: Course) {
  const rand = randomSequence(1537)
  const tint = ['#7664ff', '#2cddff', '#fa72dd', '#4991ff', '#5df4e9'].map((c) => new T.Color(c))
  const clusters = 22
  const size = 7
  const mesh = new T.InstancedMesh(
    quartz(),
    new T.MeshBasicMaterial({ vertexColors: true }),
    clusters * size,
  )
  const stone = new T.Object3D()
  for (let i = 0; i < clusters; i++) {
    const sign = i % 3 ? 1 : -1
    const d = 1328 + i * 11.4
    const reach = 31 + rand() * 22
    const height = 14 + rand() * 26
    for (let n = 0; n < size; n++) {
      const frame = pose(d + rand() * 11, sign * (reach + rand() * 10), -11 - rand() * 6)
      const length = height * (n === 0 ? 1 : 0.23 + rand() * 0.49)
      const radius = 1.6 + length * 0.098
      stone.position.copy(frame.position)
      stone.quaternion.copy(frame.rotation)
      stone.rotateX((rand() - 0.5) * 0.86)
      stone.rotateZ(sign * (rand() - 0.67) * 0.53)
      stone.rotateY(rand() * Math.PI)
      stone.scale.set(radius, length, radius)
      stone.updateMatrix()
      mesh.setMatrixAt(i * size + n, stone.matrix)
      mesh.setColorAt(i * size + n, tint[(i + (n % 3)) % tint.length])
    }
  }
  scene.add(mesh)
}
