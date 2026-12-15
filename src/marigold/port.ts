import * as T from 'three'
import { Shapes } from '../shapes'
import { board } from '../landmarks'
import { paint, randomSequence, texture } from '../surface'
import { pivot } from '../sculpt'
import { cargo, furniture, houses, palms, quays, stalls } from './mission'

const white = '#fff2d6',
  trim = '#244056',
  coral = '#ed572f',
  blue = '#138ca5',
  gold = '#ffb832'
const sides = [-1, 1]
function deck(scene: T.Scene, s: Shapes, bridge: T.Object3D) {
  const span = new Shapes()
  const c = paint(512)
  const rand = randomSequence(931)
  c.fillStyle = '#bc8c65'
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 8; i++) {
    c.fillStyle = ['#e1ba86', '#e5c597', '#edc592', '#efc997'][i % 4]
    c.fillRect(0, i * 64 + 2, 512, 61)
    for (let n = 0; n < 75; n++) {
      c.fillStyle = 'rgba(134,78,36,.12)'
      c.fillRect(rand() * 512, i * 64 + rand() * 64, rand() * 160, 1 + rand() * 2)
    }
    for (const x of [6, 506])
      for (const y of [15, 49]) {
        c.fillStyle = '#93684e'
        c.beginPath()
        c.arc(x, i * 64 + y, 2.2, 0, Math.PI * 2)
        c.fill()
      }
  }
  for (const [index, q] of quays.entries()) {
    const { x, z, w, d } = q
    const map = texture(c)
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.set(w / 5, d / 5)
    const deck = new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshPhongMaterial({ map, shininess: 1, specular: 0x111111 }),
    )
    deck.rotation.x = -Math.PI / 2
    deck.position.set(x, 0, z)
    deck.receiveShadow = true
    const surface = index === 1 ? span : s
    if (index === 1) bridge.add(deck)
    else scene.add(deck)
    surface.box(x, -0.46, z, w, 0.88, d, trim)
    surface.box(x, -0.29, z, w + 0.06, 0.18, d + 0.06, white)
    for (let i = 2; i < w; i += 5)
      for (const k of sides) {
        surface.cylinder(x - w / 2 + i, -2.4, z + k * (d / 2 - 0.6), 0.42, 4, trim)
      }
    if (index !== 1) surface.box(x, -3.3, z, w - 0.6, 4.9, d - 1, '#ae7757')
  }
  // Mooring posts, rails and suspension cables frame the crossing.
  for (const k of sides) {
    const x = -26 + k * 5.7
    span.box(x, 1, 5, 0.16, 0.15, 49, white)
    span.box(x, 0.45, 5, 0.09, 0.08, 49, trim)
    for (let z = -19; z < 30; z += 3) span.box(x, 0.51, z, 0.24, 1.1, 0.24, coral)
    for (const z of [-11, 21]) {
      span.box(x, 5, z, 0.74, 10, 0.75, coral)
      span.box(x, 9.3, z, 0.8, 0.44, 0.8, white)
      span.ball(x, 10, z, 0.42, 0.42, 0.42, gold)
    }
    for (let i = 0; i < 16; i++) {
      const y = 2.2 + 7 * ((i - 7.5) / 8) ** 2
      span.box(x, y / 2, -10 + 2 * i, 0.09, y, 0.09, trim)
      const slope = (14 * (i - 7.5)) / 128
      span.box(x, y, -10 + 2 * i, 0.17, 0.17, 2.1 * Math.hypot(slope, 1), white).rotation.x =
        -Math.atan(slope)
    }
    span.box(-26 + 4.4 * k, 0.018, 5, 0.18, 0.025, 65, white)
  }
  for (let i = -21; i <= 33; i += 4) span.box(-26, 0.018, i, 0.19, 0.021, 2.2, gold)
  span.finish(bridge)
  for (const z of [29, -18]) {
    for (let i = -46; i <= 46; i += 4) {
      if (Math.abs(i + 26) < 7) continue
      s.cylinder(i, 0.44, z, 0.22, 1.32, trim)
      s.cylinder(i, 1, z, 0.245, 0.2, gold)
      if (i < 45 && Math.abs(i + 24) > 7) s.box(i + 2, 0.84, z, 4, 0.09, 0.09, white)
    }
  }
}
function village(s: Shapes) {
  for (const [i, { x, z, w, d, h }] of houses.entries()) {
    const front = z > 0 ? -1 : 1
    const accent = [blue, coral, '#2ca993', gold][i % 4]
    s.box(x, h / 2, z, w, h, d, white, 0.24)
    s.box(x, h, z, w + 0.5, 0.52, d + 0.4, accent, 0.16)
    s.box(x, h + 0.56, z, w - 0.48, 0.6, d - 0.5, white)
    s.box(x, h + 1, z, 3.8, 1.3, 4, accent, 0.2)
    s.cylinder(x - 2, h + 1.6, z, 0.25, 3, trim)
    s.ball(x - 2, h + 3, z, 0.34, 0.34, 0.34, gold)
    const back = z - (front * d) / 2
    for (let y = 2; y < h - 0.5; y += 3) {
      for (const k of sides) {
        s.box(x + k * 2.35, y, back, 2.4, 1.64, 0.13, trim)
        s.box(x + k * 2.35, y, back - 0.08 * front, 2.1, 1.34, 0.1, blue)
        s.box(x + k * 2.35, y, back - 0.15 * front, 0.1, 1.4, 0.1, white)
        s.box(x + k * 2.35, y - 0.86, back - 0.3 * front, 2.73, 0.27, 0.68, accent)
      }
    }
    const face = z + front * (d / 2)
    s.box(x, 1.65, face, 2.2, 3.3, 0.22, trim)
    for (let j = 0; j < h - 1.6; j += 3.4) {
      s.box(x, j + 0.25, face, w, 0.24, 0.25, accent)
      for (const k of sides) {
        s.box(x + k * 2.7, j + 1.89, face, 2.4, 1.92, 0.17, trim)
        s.box(x + k * 2.7, j + 1.96, face + 0.1 * front, 2.1, 1.5, 0.1, '#3b93a4')
        s.box(x + k * 2.7, j + 1.96, face + 0.2 * front, 0.1, 1.64, 0.1, white)
        s.box(x + k * 2.7, j + 2.99, face + 0.4 * front, 2.82, 0.15, 1.1, accent).rotation.x =
          front * 0.23
      }
    }
  }
  for (const [index, { x, z }] of stalls.entries()) {
    const color = index % 2 ? coral : blue
    s.box(x, 0.58, z, 5, 1.16, 2, '#ac5934', 0.09)
    for (const k of sides) s.cylinder(x + 2.3 * k, 1.7, z, 0.08, 3.4, white)
    for (let j = 0; j < 11; j++) {
      const striped = j % 2 ? white : color
      s.box(x - 2.5 + j * 0.5, 3.28, z, 0.51, 0.15, 3.2, striped).rotation.x = 0.12
      s.box(x - 2.5 + j * 0.5, 2.92, z + 1.52, 0.51, 0.47, 0.16, striped, 0.07)
      for (let k = 0; k < 3; k++)
        s.ball(
          x - 2.15 + j * 0.43,
          1.26,
          z - 0.44 + k * 0.4,
          0.215,
          0.21,
          0.215,
          [gold, coral, '#94bf3c'][k],
          6,
        )
    }
  }
}
function barracks(scene: T.Scene, s: Shapes, open: boolean) {
  for (const { x, z, w, d } of furniture) {
    if (open && z === 56) continue
    if (w === 2.1) {
      for (const y of [0.5, 2.65]) {
        s.box(x, y, z, w, 0.33, d, trim, 0.14)
        s.box(x, y + 0.24, z, w - 0.12, 0.33, d - 0.14, white, 0.15)
        s.box(x, y + 0.46, z - 1.68, w - 0.3, 0.23, 1.1, white, 0.11)
        s.box(x, y + 0.45, z + 0.68, w, 0.21, 3.3, blue, 0.1)
        s.box(x, y + 0.58, z - 0.46, w, 0.06, 0.36, gold)
      }
      for (const side of sides) s.box(x - Math.sign(x), 1.9, z + side * 2.4, 0.15, 3.8, 0.15, coral)
    } else s.box(x, 2.5, z, w, 5, d, white)
  }
  s.box(0, 5, 50, 11, 0.5, 13, trim)
  for (const side of sides) {
    s.box(side * 4.74, 2.4, 44, 0.64, 5, 0.8, coral)
    s.box(side * 4.74, 1.18, 44, 0.67, 0.34, 0.83, white)
    s.box(side * 4.74, 2.2, 44, 0.75, 2, 0.19, trim)
    s.box(side * 3.1, 4.64, 49, 0.16, 0.15, 8, gold)
  }
  s.box(0, 4.57, 44, 10, 0.76, 0.9, coral)
  const name = board(scene, 'RANGER HQ', white, 4.15)
  name.position.set(0, 3.56, 55.69)
  name.rotation.y = Math.PI
  name.visible = !open
  board(scene, '01   /   QUAY', gold, 3.12).position.set(0, 4.54, 44.47)
}
export function lighthouse(s: Shapes, scene: T.Object3D) {
  const root = pivot(scene, 4, 0, -79)
  const tower = new Shapes()
  for (let i = 0; i < 6; i++)
    tower.cylinder(0, 2 + i * 4, 0, 4 - (i + 1) * 0.31, 4, i % 2 ? coral : white, 4 - i * 0.31, 36)
  tower.box(0, 1.9, 3.84, 2, 3.8, 0.3, trim, 0.14)
  tower.cylinder(0, 24, 0, 3.8, 1, trim, 3.4, 32)
  tower.cylinder(0, 26.5, 0, 2.4, 4, '#ffc752', 2.4, 24)
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6
    tower.cylinder(2.4 * Math.cos(a), 26.5, 2.4 * Math.sin(a), 0.12, 4, trim)
    tower.cylinder(3.55 * Math.cos(a), 25.1, 3.55 * Math.sin(a), 0.075, 1.4, white)
  }
  tower.cylinder(0, 25.8, 0, 3.7, 0.12, white, 3.7, 36)
  tower.cylinder(0, 28.6, 0, 3, 0.44, trim)
  tower.cylinder(0, 30, 0, 0.24, 2.68, coral, 3.25, 32)
  tower.cylinder(0, 32.6, 0, 0.09, 3.4, trim)
  tower.box(1.46, 33.4, 0, 2.83, 1.18, 0.13, gold)
  tower.finish(root)
  s.box(4, 0.78, -73.8, 1.15, 1.56, 1, trim, 0.1)
  s.box(4, 1.56, -73.8, 1.27, 0.16, 1.08, '#4ef4fe').rotation.x = 0.24
  const light = pivot(root, 0, 27, 0)
  const bulb = new Shapes()
  bulb.ball(0, 0, 2.4, 0.92, 0.92, 0.57, '#fffac9')
  bulb.lights(light)
  return light
}
export function palm(s: Shapes, x: number, z: number, h: number) {
  for (let i = 0; i < 10; i++)
    s.cylinder(
      x + Math.sin(i * 0.18) * 0.65,
      ((i + 0.5) * h) / 10,
      z,
      0.23,
      h / 9,
      '#94522d',
      0.32,
      8,
    )
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4
    const l = 1.5 + Math.cos(i) * 0.45
    const leaf = s.ball(
      x + 0.65 + Math.sin(a) * l,
      h + 0.25,
      z + Math.cos(a) * l,
      0.72,
      0.24,
      l * 1.35,
      i % 2 ? '#529548' : '#74b339',
      8,
    )
    leaf.rotation.set(-0.42 * Math.cos(i), a, 0, 'YXZ')
  }
}
export function port(scene: T.Scene, open = false, bridge: T.Object3D = scene) {
  const s = new Shapes()
  deck(scene, s, bridge)
  barracks(scene, s, open)
  village(s)
  const light = lighthouse(s, scene)
  for (const { x, z } of palms) {
    s.cylinder(x, 0.44, z, 1.23, 0.92, white, 1)
    s.cylinder(x, 0.89, z, 1.12, 0.14, blue)
    palm(s, x, z, 5.9 + Math.sin(x + z))
  }
  for (const x of [-16, 16]) {
    s.cylinder(x, 3.5, 32, 0.13, 7, trim)
    for (let i = 0; i < 16; i++) {
      const u = i / 16,
        y = 8 - 5 * u * (1 - u)
      s.box(x + u * 16 - 7.5, y, 32, 1.1, 0.045, 0.045, trim).rotation.z = (u - 0.5) * 0.62
      s.cylinder(
        x + u * 16 - 7.5,
        y - 0.4,
        32,
        0.46,
        0.86,
        [coral, white, blue, gold][i % 4],
        0.01,
        3,
      )
    }
    for (const k of sides) s.cylinder(x + 8 * k, 4, 32, 0.08, 8, trim)
  }
  // Keep the walk through the stalls clear. Cargo and life rings hug the quay.
  for (const { x, z } of cargo) {
    s.box(x, 0.57, z, 1.65, 1.12, 1.36, trim, 0.08)
    s.box(x, 0.65, z, 1.74, 0.65, 1.41, blue)
    for (const side of sides) s.box(x + 0.55 * side, 0.61, z, 0.1, 1.23, 1.49, gold)
    const hoop = s.piece(new T.TorusGeometry(0.44, 0.108, 8, 24), x, 1.6, z, coral)
    hoop.rotation.y = x
    s.box(x, 1.6, z, 0.11, 1.02, 0.08, white)
  }
  board(scene, 'MORNING MARKET', gold, 7).position.set(-11, 4.3, -35.92)
  const garage = board(scene, 'PIP’S GARAGE', white, 6)
  garage.position.set(-31, 4.3, 46.84)
  garage.rotation.y = Math.PI
  s.cylinder(4, 0.03, -31, 2.52, 0.045, trim, 2.52, 40)
  s.cylinder(4, 0.065, -31, 2.36, 0.044, blue, 2.36, 40)
  for (const k of sides) {
    s.box(4 + k * 0.54, 0.104, -31, 0.26, 0.04, 1.66, white).rotation.y = -k * 0.79
    s.box(4 + k * 2.35, 0.027, -38, 0.17, 0.025, 7, white)
    for (let i = 0; i < 3; i++)
      s.box(4 + k * 0.41, 0.023, -35 - i * 2, 0.24, 0.02, 1.28, gold).rotation.y = -k * 0.79
  }
  board(scene, 'LIGHTHOUSE', white, 4.2).position.set(4, 3.1, -74.7)
  s.finish(scene)
  return light
}

// A tiny repeated accident links the real morning and its museum copy.
export function morningCup(scene: T.Scene) {
  const s = new Shapes()
  s.box(2.12, 1, 46, 1.3, 0.12, 1.5, trim)
  s.cylinder(2.12, 0.5, 46, 0.11, 1, coral)
  s.finish(scene)
  const cup = pivot(scene)
  s.cylinder(0, 0.16, 0, 0.18, 0.31, white, 0.14)
  s.cylinder(0, 0.317, 0, 0.15, 0.01, '#925132')
  s.piece(new T.TorusGeometry(0.103, 0.023, 7, 18), 0.17, 0.16, 0, coral)
  s.finish(cup)
  const spill = pivot(scene, 1.06, 0.01, 46)
  s.ball(0, 0, 0, 0.42, 0.014, 0.29, '#905238')
  s.finish(spill)
  return (time: number, caught = false) => {
    const t = caught ? 0 : Math.min(1, Math.max(0, time - 1.6) * 1.45)
    cup.position.set(1.59 - t * 0.52, Math.max(0.18, 1.06 - t * t * 1.4), 46)
    cup.rotation.z = t * 1.58
    spill.visible = t > 0.8
    spill.scale.setScalar(Math.max(0, (t - 0.8) * 5))
  }
}
