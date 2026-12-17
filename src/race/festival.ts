import * as T from 'three'
import { Shapes } from '../shapes'
import { paint, paw, randomSequence, texture } from '../surface'
import type { Course } from './tracks/compiler'

const orange = '#ff992e'
const cream = '#fff2d6'
const navy = '#23183f'
const rose = '#ff6193'
const aqua = '#5affef'

// The parade balloons are moored outside the rail. Their gondolas swing
// independently of the gas bags.
function mascot() {
  const shape = new Shapes()
  shape.ball(0, 0, 0, 1.04, 0.93, 0.93, orange, 28)
  shape.ball(0, -0.23, 0.21, 1, 0.68, 0.8, cream, 24)
  for (const k of [-1, 1]) {
    shape.ball(k * 0.68, 0.65, 0, 0.38, 0.39, 0.23, orange)
    shape.ball(k * 0.68, 0.66, 0.12, 0.27, 0.27, 0.16, '#ff838a')
    shape.ball(k * 0.59, -0.21, 0.59, 0.43, 0.38, 0.29, cream)
    shape.ball(k * 0.68, -0.17, 0.875, 0.128, 0.069, 0.027, '#ff9390')
    shape.ball(k * 0.441, 0.103, 0.87, 0.111, 0.148, 0.07, navy)
    shape.ball(k * 0.415, 0.163, 0.931, 0.043, 0.046, 0.021, '#fff')
    shape.ball(k * 0.098, -0.21, 1.012, 0.12, 0.079, 0.041, navy)
    shape.ball(k * 0.098, -0.168, 1.029, 0.119, 0.072, 0.03, cream)
    shape.box(k * 0.48, -0.937, 0, 0.027, 0.66, 0.027, navy).rotation.z = -k * 0.5
  }
  shape.ball(0, -0.106, 1.024, 0.092, 0.061, 0.045, '#9b434a')
  shape.cylinder(0, -0.822, 0, 0.45, 0.155, rose, 0.35, 20)
  const root = new T.Group()
  shape.finish(root, true)
  const gondola = new T.Group()
  shape.cylinder(0, -0.42, 0, 0.39, 0.19, navy, 0.3, 12)
  shape.cylinder(0, -0.37, 0, 0.407, 0.052, aqua, 0.407, 12)
  for (let i = 0; i < 6; i++)
    shape.ball((i - 2.5) * 0.103, -0.439, 0.335, 0.029, 0.029, 0.027, '#ffea76', 6)
  shape.lights(gondola)
  gondola.name = 'basket'
  gondola.position.y = -0.82
  root.add(gondola)
  return { root, gondola }
}

// Bake individual faces and rally flags into a strip. Separate rows let a
// wave travel around the stands without drawing each spectator separately.
function audience(seed: number) {
  const c = paint(1536, 256)
  const rand = randomSequence(seed)
  const paints = [orange, '#ef776a', '#907bf3', '#59e2df', '#fff2bc', '#afb4d8']
  for (let i = 0; i < 16; i++) {
    c.save()
    c.translate(i * 96 + 48, 199 - rand() * 19)
    c.rotate((rand() - 0.5) * 0.42)
    const fur = paints[Math.floor(rand() * paints.length)]
    const team = paints[(i + 2) % paints.length]
    const oval = (x: number, y: number, w: number, h: number, fill: string) => {
      c.fillStyle = fill
      c.beginPath()
      c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
      c.fill()
    }
    if (i % 4 === 0) {
      c.fillStyle = '#f6ffff'
      c.fillRect(32, -136, 4, 126)
      c.fillStyle = i % 8 ? rose : '#486cff'
      c.fillRect(34, -136, 80, 54)
      c.save()
      c.translate(74, -106)
      c.scale(29, 29)
      paw(c, '#fff')
      c.restore()
    }
    oval(0, 36, 32, 49, team)
    for (const k of [-1, 1]) {
      oval(k * 27, -32, 15, 16, fur)
      oval(k * 27, -32, 10, 10, '#ed9392')
      oval(k * 38, 4, 9, 16, cream)
    }
    oval(0, -3, 43, 35, fur)
    oval(0, 9, 43, 22, cream)
    for (const k of [-1, 1]) {
      oval(k * 16, -6, 5, 7, navy)
      oval(k * 27, 6, 6, 3, '#ff8692')
    }
    oval(0, 3, 5, 3, navy)
    oval(0, 13, 6, 6, '#ac434f')
    c.restore()
  }
  return new T.MeshBasicMaterial({ map: texture(c), side: T.DoubleSide, alphaTest: 0.5 })
}

function stands(scene: T.Group, { pose }: Course) {
  const fans = [audience(481), audience(915)]
  const row = new T.PlaneGeometry(19.8, 3.3)
  const seating = new Shapes()
  const trim = new Shapes()
  const rows: { crowd: T.Mesh; y: number; phase: number }[] = []
  for (const k of [-1, 1]) {
    for (let section = -3; section < 3; section++) {
      const frame = pose(section * 20 + 10, k * 16)
      const block = new T.Group()
      block.position.copy(frame.position)
      block.quaternion.copy(frame.rotation)
      block.rotateY((-k * Math.PI) / 2)
      scene.add(block)
      const color = section % 2 ? aqua : rose
      for (let i = 0; i < 3; i++) {
        seating.box(0, i * 1.21 - 0.8, -i * 1.4, 19.96, 3.02, 1.46, navy)
        trim.box(
          0,
          i * 1.21 + 0.65,
          -i * 1.4 + 0.76,
          19.93,
          0.17,
          0.09,
          i === 0 ? color : '#878ad1',
        )
        const crowd = new T.Mesh(row, fans[i % 2])
        crowd.position.set(0, i * 1.21 + 2.01, -i * 1.4)
        block.add(crowd)
        rows.push({ crowd, y: crowd.position.y, phase: section * 1.3 + i * 0.55 + k })
      }
      seating.box(0, 1.45, -4.33, 19.98, 7.3, 0.86, '#494578')
      seating.box(0, 5.62, -2.61, 20, 0.71, 5.5, navy).rotation.x = -0.13
      trim.box(0, 6, -0.02, 19.98, 0.31, 0.35, color)
      for (let i = -4; i <= 4; i++) trim.box(i * 2, 5.73, 0.06, 1.28, 0.108, 0.47, cream)
      seating.finish(block, true)
      trim.lights(block)
    }
  }
  return (time: number) => {
    for (const { crowd, y, phase } of rows) {
      const cheer = Math.max(0, Math.sin(time * 3.4 + phase))
      crowd.position.y = y + 0.31 * cheer * cheer + 0.046 * Math.sin(time * 11 + phase)
    }
  }
}

export function festival(scene: T.Scene, track: Course) {
  const { pose } = track
  const seats = new T.Group()
  scene.add(seats)
  const wave = stands(seats, track)
  const model = mascot()
  const floats = (
    track.theme === 'orbit'
      ? [
          [84, 34, 18, 9],
          [490, -42, 17, 13],
          [1410, 41, 20, 15],
          [1745, -48, 20, 12],
          [2260, 44, 13, 12],
        ]
      : [[84, 34, 18, 9]]
  ).map(([d, x, h, r]) => {
    const mount = new T.Group()
    const frame = pose(d, x, h)
    mount.position.copy(frame.position)
    mount.quaternion.copy(frame.rotation)
    const balloon = model.root.clone()
    balloon.scale.setScalar(r)
    mount.add(balloon)
    scene.add(mount)
    const basket = balloon.getObjectByName(model.gondola.name)
    return { balloon, basket, turn: -Math.sign(x) * 0.44 }
  })
  return (time: number, garage: boolean) => {
    seats.visible = !garage
    if (!garage) wave(time)
    for (const [i, { balloon, basket, turn }] of floats.entries()) {
      const phase = time * 0.87 + i
      balloon.position.y = Math.sin(phase) * 1.3
      balloon.rotation.set(0.13, turn + 0.18 * Math.sin(phase * 0.74), 0.11 * Math.cos(phase))
      if (basket) basket.rotation.z = -0.2 * Math.cos(phase - 0.49)
    }
  }
}
