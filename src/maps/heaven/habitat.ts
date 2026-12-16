import * as T from 'three'
import { paint, paw, randomSequence, texture } from '../../surface'
import type { Shapes } from '../../shapes'
import type { Block } from '../../arena'

export const cream = '#fff2ce',
  caramel = '#bb5b31',
  honey = '#ffb52e',
  mint = '#23dfbc',
  teal = '#067e8a',
  espresso = '#63314a'
export const both = [-1, 1]
export const team = (z: number) => (z > 0 ? '#ff5346' : '#149af3')

// Warm paper flakes, darker at the foot of the timber and around the edge of the tray.
export function bedding(scene: T.Scene, blocks: Block[], r: number, d: number) {
  const c = paint(2048),
    rand = randomSequence(1037)
  c.translate(1024, 1024)
  c.scale(1024 / r, 1024 / d)
  c.fillStyle = '#edb771'
  c.fillRect(-r, -d, 2 * r, 2 * d)
  const chips = ['#e6a05d', '#f2ca89', '#ffdf9a', '#efb576', '#ffcc7e', '#d99352']
  for (let i = 0; i < 18_000; i++) {
    const x = (rand() * 2 - 1) * r,
      z = (rand() * 2 - 1) * d
    c.save()
    c.translate(x, z)
    c.rotate(rand() * Math.PI)
    const w = rand() * 0.65 + 0.16,
      h = rand() * 0.17 + 0.05
    c.fillStyle = '#a94c292b'
    c.fillRect(0, 0.045, w, h)
    c.fillStyle = chips[i % chips.length]
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#fff9cc5b'
    c.fillRect(0, 0, w * 0.85, h * 0.24)
    c.restore()
  }
  for (const sign of both) {
    c.save()
    if (sign < 0) c.rotate(Math.PI)
    // Follow the paw prints around the outside of the hut to the express.
    for (let i = 0; i < 7; i++) {
      c.save()
      c.translate(i * 1.52 + 1.6, d - 5.3 + (i % 2 ? 0.24 : -0.24))
      c.rotate(Math.PI / 2)
      c.scale(0.78, 0.78)
      paw(c, espresso)
      c.restore()
    }
    for (let z = d - 7; z > 20.7; z -= 1.5) {
      c.beginPath()
      c.moveTo(10.03, z + 0.33)
      c.lineTo(11, z - 0.36)
      c.lineTo(11.97, z + 0.33)
      c.lineJoin = 'round'
      for (const [width, color] of [
        [0.72, espresso],
        [0.42, honey],
      ] as const) {
        c.lineWidth = width
        c.strokeStyle = color
        c.stroke()
      }
    }
    c.restore()
  }
  for (const b of blocks) {
    if (b.bottom || b.kind === 'step' || b.kind === 'turbine') continue
    for (let i = 12; i > 0; i--) {
      const gap = i * 0.115
      c.fillStyle = 'rgba(102,37,29,' + 0.105 * (1 - i / 13) + ')'
      c.beginPath()
      c.roundRect(b.x - b.w / 2 - gap, b.z - b.d / 2 - gap, b.w + 2 * gap, b.d + 2 * gap, gap)
      c.fill()
    }
  }
  // The four breaks in the ceramic dish line up with the diagonal approaches.
  for (const [radius, color] of [
    [6.2, '#9b4a32'],
    [6.1, '#19838d'],
    [5.85, mint],
    [5.53, cream],
    [5.32, '#ffdea4'],
    [5.1, '#ffedbf'],
  ] as const) {
    c.fillStyle = color
    c.beginPath()
    c.arc(0, 0, radius, 0, Math.PI * 2)
    c.fill()
  }
  c.save()
  c.scale(3.1, 3.1)
  paw(c, '#efa65e')
  c.restore()
  const floor = new T.Mesh(
    new T.PlaneGeometry(2 * r, 2 * d),
    new T.MeshPhongMaterial({ map: texture(c), shininess: 3, specular: 0x100b06 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)
}

function face(s: Shapes, x: number, y: number, z: number, side: number) {
  // Wood-inlay hamster portraits make the two home doors recognizable from midfield.
  for (const k of both) {
    s.ball(x + k * 0.93, y + 0.79, z, 0.48, 0.48, 0.12, caramel)
    s.ball(x + k * 0.93, y + 0.79, z + side * 0.09, 0.3, 0.3, 0.08, '#ff8b79')
  }
  s.ball(x, y, z, 1.43, 1.12, 0.21, honey)
  for (const k of both) {
    s.ball(x + k * 0.43, y - 0.38, z + side * 0.15, 0.66, 0.47, 0.12, cream)
    s.ball(x + k * 0.53, y + 0.22, z + side * 0.21, 0.125, 0.18, 0.075, espresso, 10)
    s.ball(x + k * 0.84, y - 0.11, z + side * 0.21, 0.21, 0.115, 0.07, '#ff765e', 10)
  }
  s.ball(x, y - 0.15, z + side * 0.265, 0.15, 0.1, 0.085, espresso, 10)
  s.box(x, y - 0.39, z + side * 0.29, 0.22, 0.29, 0.075, 'white', 0.03)
}

export function timber(s: Shapes, b: Block) {
  const { x, z, w, d, h, kind } = b,
    color = team(z)
  if (kind === 'step') {
    s.box(x, h / 2, z, w, h, d, caramel)
    s.box(x, h - 0.084, z, w + 0.02, 0.168, d, '#ffcb83', 0.035)
    for (const k of both) s.box(x + k * (w / 2 - 0.14), h - 0.11, z, 0.28, 0.22, d + 0.012, color)
    return
  }
  if (kind === 'canopy') {
    s.box(x, h - 0.74, z, w, 1.12, d, caramel, 0.15)
    s.box(x, h - 0.36, z, w + 0.25, 0.61, d + 0.22, color, 0.13)
    for (const k of both) {
      s.box(x, h - 0.75, z + k * (d / 2 + 0.03), w, 0.16, 0.12, cream)
      for (let j = -5; j <= 5; j++)
        s.box(x + j * 1.26, h - 0.27, z + k * (d / 2 + 0.06), 1.22, 0.54, 0.43, color, 0.145)
    }
    return
  }
  const cap = kind === 'base' ? 1.3 : 0.42
  const n = Math.ceil((h - cap) / 0.72)
  const size = (h - cap) / n
  for (let i = 0; i < n; i++) {
    s.box(x, (i + 0.5) * size, z, w, size, d, i % 2 ? '#e78a48' : '#f9a758', 0.058)
  }
  for (const side of both)
    for (const end of both) {
      const u = x + side * (w / 2 - 0.17),
        v = z + end * (d / 2 - 0.17)
      s.box(u, (h - cap) / 2, v, 0.43, h - cap, 0.43, caramel, 0.057)
      for (const y of [0.37, h - cap - 0.37]) s.ball(u, y, v, 0.24, 0.135, 0.24, cream, 8)
    }
  s.box(x, 0.13, z, w + 0.06, 0.26, d + 0.06, espresso, 0.08)
  if (kind === 'base') {
    const sign = Math.sign(z)
    face(s, x, 2.1, z + (sign * d) / 2, sign)
    const v = z - sign * (d / 2 + 0.04)
    s.cylinder(x, 2, v, 1.28, 0.22, cream, 1.28, 24).rotation.x = Math.PI / 2
    s.cylinder(x, 2, v - sign * 0.05, 1.08, 0.23, teal, 1.08, 24).rotation.x = Math.PI / 2
    s.box(x, 2, v - sign * 0.18, 0.14, 2.2, 0.12, cream)
    s.box(x, 2, v - sign * 0.18, 2.2, 0.14, 0.12, cream)
  } else {
    s.box(x, h - 0.28, z, w + 0.08, 0.28, d + 0.08, kind === 'cargo' ? teal : color, 0.08)
    s.box(x, h - 0.09, z, w + 0.18, 0.18, d + 0.18, cream, 0.08)
    if (kind === 'cargo')
      for (const k of both)
        s.box(x, h / 2, z + (k * d) / 2, w * 0.78, 0.16, 0.083, cream).rotation.z = 0.39
  }
}

export function dish(s: Shapes, b: Block) {
  const { x, z, w, d } = b
  s.box(x, 0.46, z, w, 0.92, d, teal, 0.28)
  s.box(x, 0.84, z, w + 0.04, 0.29, d + 0.04, mint, 0.14)
  s.box(x, 1, z, w, 0.1, d, cream, 0.043)
  for (let i = -3; i <= 3; i++) {
    const k = i * 0.61
    s.ball(x + (z ? k : 0), 0.44, z + (x ? k : 0), z ? 0.14 : 0.51, 0.14, x ? 0.14 : 0.51, honey, 8)
  }
}

export function signpost(scene: T.Scene, sign: number, d: number) {
  const c = paint(768, 192)
  c.fillStyle = espresso
  c.beginPath()
  c.roundRect(0, 0, 768, 192, 50)
  c.fill()
  c.strokeStyle = honey
  c.lineWidth = 9
  c.stroke()
  c.fillStyle = cream
  c.font = 'italic 1000 118px sans-serif'
  c.textAlign = 'center'
  c.fillText('TUBES', 300, 141, 435)
  c.lineWidth = 30
  c.lineJoin = 'round'
  for (const x of [574, 645]) {
    c.beginPath()
    c.moveTo(x, 43)
    c.lineTo(x + 53, 96)
    c.lineTo(x, 149)
    c.stroke()
  }
  const signboard = new T.Mesh(
    new T.PlaneGeometry(2.4, 0.6),
    new T.MeshBasicMaterial({ map: texture(c), alphaTest: 0.5 }),
  )
  signboard.position.set(3.73 * sign, 0.74, (d - 7.15) * sign)
  if (sign < 0) signboard.rotation.y = Math.PI
  scene.add(signboard)
}
