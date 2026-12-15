import { detail } from './detail'
import { cabinSky } from './orbitSky'
import { impactTime } from './hullDamage'
import { hullFinish } from './hullFinish'
import * as T from 'three'
import { shell, equipment, setEvents } from './shipSets'
import { Shapes } from './shapes'
import { paint, texture, randomSequence } from './surface'
import { princess } from './princess'
import type { NovaSpeech } from './novaSpeech'
import {
  compartments,
  locks,
  hatchZ,
  podZ,
  opening,
  syncHatches,
  widths,
  heights,
} from './shipLayout'
import type { CampaignState } from './campaign'
import type { Block } from './arena'
import { sound, tone } from './audio'

const sides = [-1, 1]
const navy = '#101925',
  metal = '#38495e',
  rim = '#627b91',
  white = '#c2dae8',
  gold = '#fd9c40',
  black = '#070e1c',
  cyan = '#70f7ff'
const hues = ['#65eaff', '#5af2bf', '#ff632b', '#9e93ff', '#ff5555', '#66edff']
function billboard(
  root: T.Object3D,
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  yaw = 0,
) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false }),
  )
  mesh.position.set(x, y, z)
  mesh.rotation.y = yaw
  root.add(mesh)
  return mesh
}
function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const brush = c.createRadialGradient(x, y, 0, x, y, r)
  brush.addColorStop(0, color)
  brush.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = brush
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
function plating(scene: T.Group, n: number, center: number, blocks: Block[]) {
  const c = paint(1536, 1920),
    rand = randomSequence(90 + n),
    hue = hues[n]
  c.scale(64, 64)
  c.translate(12, 15)
  c.fillStyle = '#09101a'
  c.fillRect(-12, -15, 24, 30)
  for (let row = 0; row < 12; row++)
    for (let col = 0; col < 10; col++) {
      const x = -12 + col * 2.4,
        z = -15 + row * 2.5
      c.fillStyle = ['#354354', '#303e51', '#334254', '#38475c'][Math.floor(rand() * 4)]
      c.beginPath()
      c.roundRect(x + 0.02, z + 0.02, 2.36, 2.46, 0.11)
      c.fill()
      c.fillStyle = '#738599'
      c.fillRect(x + 0.1, z + 0.02, 2.2, 0.018)
      for (const a of [0.13, 2.27])
        for (const b of [0.15, 2.35]) {
          c.fillStyle = '#141e31'
          c.fillRect(x + a - 0.03, z + b - 0.03, 0.06, 0.06)
        }
      for (let j = 0; j < 4; j++) {
        c.fillStyle = '#121d2b'
        c.fillRect(x + 0.98 + j * 0.13, z + 0.16, 0.07, 0.27)
      }
    }
  for (let i = 0; i < 42000; i++) {
    c.fillStyle = i % 2 ? '#acc1ce19' : '#050c2522'
    c.fillRect(rand() * 24 - 12, rand() * 30 - 15, 0.016 + rand() ** 5 * 0.21, 0.014)
  }
  for (const sign of sides) {
    for (const x of [3.88, 10.68]) {
      c.fillStyle = '#0a1626'
      c.fillRect(sign * x - 0.24, -15, 0.48, 30)
      for (let i = 0; i < 150; i++) {
        c.fillStyle = '#4e5e6f'
        c.fillRect(sign * x - 0.18, i * 0.2 - 15, 0.36, 0.065)
      }
    }
    c.fillStyle = hue
    c.fillRect(sign * 3.44, -15, 0.048, 30)
    for (let i = -14; i < 15; i += 5) {
      glow(c, sign * 3.7, i, 2.3, hue + '48')
      glow(c, sign * 10, i, 4, hue + '50')
      c.fillStyle = '#d5efff'
      c.fillRect(sign * 3.88 - 0.064, i, 0.128, 1.3)
      c.fillStyle = '#c0d5df82'
      c.fillRect(sign * 3.15, i, 0.081, 1.3)
      for (let j = 0; j < 3; j++) {
        c.fillStyle = '#a1bed850'
        c.fillRect(sign * 2.9, i + j * 0.19, 0.16, 0.07)
      }
    }
  }
  // Painted identification and safety perimeter on each side of the hatches.
  c.save()
  c.globalAlpha = 0.72
  c.textAlign = 'center'
  for (const end of [-1, 1]) {
    const x = ((end === 1 ? (locks[n - 1] ?? 0) : (locks[n] ?? 0)) * 12) / widths[n]
    c.fillStyle = '#ffae44'
    for (let j = -12; j <= 12; j++) {
      c.save()
      c.translate(x + j * 0.31, end * 12.49)
      c.transform(1, 0, -0.52, 1, 0, 0)
      c.fillRect(-0.084, -0.18, 0.168, 0.36)
      c.restore()
    }
    c.fillStyle = '#d3e2e8'
    c.fillRect(x - 3.85, end * 12.18, 7.7, 0.044)
    c.fillRect(x - 3.85, end * 12.82, 7.7, 0.044)
  }
  c.font = '900 1.22px sans-serif'
  for (const k of sides) {
    for (const z of [-8, 2, 11]) {
      c.fillStyle = '#c1d5e0a6'
      c.fillText('0' + (n + 1), k * 5.44, z)
      c.fillRect(k * 5.44 - 0.86, z + 0.14, 1.72, 0.071)
      for (let i = 0; i < 10; i++) c.fillRect(k * 5.44 - 0.86 + i * 0.176, z + 0.29, 0.115, 0.06)
    }
  }
  if (n === 0) {
    c.fillStyle = '#c4d2da'
    c.font = '900 .57px sans-serif'
    c.fillText('STAND  CLEAR', 0, 6.73)
    for (let i = 0; i < 2; i++) {
      c.fillStyle = '#e99a46'
      c.fillRect(-3.2, 5.81 + i * 0.16, 6.4, 0.063)
    }
  }
  c.restore()
  for (const b of blocks) {
    if (
      !['cargo', 'stasis', 'coil', 'pod', 'bulk', 'relay'].includes(b.kind ?? '') ||
      Math.abs(b.z - center) > 15
    )
      continue
    for (let k = 16; k > 0; k--) {
      c.fillStyle = '#00051619'
      c.beginPath()
      c.roundRect(
        ((b.x - b.w * 0.5) * 12) / widths[n] - k * 0.067,
        b.z - center - b.d * 0.5 - k * 0.067,
        (b.w * 12) / widths[n] + k * 0.134,
        b.d + k * 0.134,
        k * 0.09,
      )
      c.fill()
    }
  }
  const floor = new T.Mesh(
    new T.PlaneGeometry(widths[n] * 2, 30),
    new T.MeshPhongMaterial({ map: texture(c), specular: 0x5c7097, shininess: 27 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.z = center
  floor.receiveShadow = true
  scene.add(floor)
  return floor
}
function placard(scene: T.Scene, n: number, x: number, z: number) {
  const c = paint(1024, 176)
  c.fillStyle = '#081526'
  c.fillRect(0, 0, 1024, 176)
  c.fillStyle = hues[n]
  c.fillRect(0, 0, 188, 176)
  c.fillStyle = '#071329'
  c.font = 'italic 900 126px sans-serif'
  c.fillText('0' + (n + 1), 11, 133, 156)
  c.fillStyle = '#edfdff'
  c.font = '900 82px sans-serif'
  c.fillText(compartments[n].toUpperCase(), 231, 118, 748)
  billboard(scene, c, x, 7.14, z + 0.63, 8.7, 1.5)
}
function crate(s: Shapes, l: Shapes, b: Block) {
  const { x, z, w, d, h } = b
  s.box(x, h * 0.5, z, w, h, d, metal, 0.1)
  s.box(x, h * 0.55, z, w * 0.94, h * 0.76, d + 0.05, navy, 0.09)
  for (const side of sides) {
    // Recessed clasps and diagonal bracing on the exposed ends.
    const u = x + side * (w * 0.5 + 0.013)
    s.box(u, h * 0.5, z, 0.075, h * 0.64, d * 0.88, navy, 0.032)
    for (const k of sides) {
      s.box(u + side * 0.049, h * 0.5, z + k * d * 0.234, 0.072, h * 0.54, d * 0.36, metal, 0.044)
      s.box(u + side * 0.09, h * 0.5, z + k * d * 0.232, 0.032, h * 0.52, 0.094, rim).rotation.x =
        k * 0.61
      const latch = x + side * w * 0.356
      s.box(latch, h * 0.47, z + k * (d * 0.5 + 0.071), 0.265, 0.29, 0.097, black, 0.035)
      s.box(latch, h * 0.47, z + k * (d * 0.5 + 0.121), 0.167, 0.151, 0.039, rim, 0.021)
    }
    s.box(x, h * 0.5, z + side * d * 0.5, w * 0.71, h * 0.56, 0.08, rim, 0.03)
    s.box(x, h * 0.5, z + side * d * 0.51, w * 0.54, h * 0.42, 0.095, metal, 0.03)
    s.box(x + side * w * 0.356, h * 0.5, z, 0.24, h + 0.02, d + 0.1, gold, 0.04)
    for (const y of [0.12, h - 0.12]) s.box(x, y, z, w + 0.035, 0.21, d + 0.1, navy, 0.043)
    l.box(x, h * 0.65, z + side * (d * 0.5 + 0.09), w * 0.26, 0.044, 0.035, cyan)
  }
}
function bulkhead(scene: T.Scene, s: Shapes, l: Shapes, n: number) {
  const x = locks[n],
    z = hatchZ(n),
    hue = hues[n]
  const parts: T.Group[] = []
  for (const k of sides) {
    const width = Math.max(widths[n], widths[n + 1])
    const w = width - 3.5 - x * k,
      p = k * (width - w / 2)
    s.box(p, 4.5, z, w, 9, 1, metal)
    s.box(p, 3.35, z, w - 0.6, 5.25, 1.012, navy, 0.23)
    s.box(p, 3.35, z, w - 1.42, 4.97, 1.028, rim, 0.15)
    s.box(p, 3.35, z, w - 1.65, 4.68, 1.041, metal, 0.21)
    for (let i = 0; i < 4; i++) s.box(p, 1.71 + 0.19 * i, z, w * 0.51, 0.094, 1.06, black)
    for (const a of sides) {
      const rail = p + a * (w * 0.5 - 1.11)
      s.box(rail, 3.53, z, 0.24, 4.06, 1.144, navy, 0.04)
      for (let i = 0; i < 5; i++) s.box(rail, 3.18 + i * 0.314, z, 0.26, 0.17, 1.184, rim)
    }
    for (const y of [0.38, 6.12, 8.61]) s.box(p, y, z, w, 0.36, 1.17, navy, 0.05)
    for (const sign of sides) {
      s.box(x + k * 3.98, 3.03, z + sign * 0.51, 0.86, 6.06, 0.92, rim, 0.12)
      s.box(x + k * 3.98, 2.85, z + sign * 0.92, 0.66, 4.96, 0.14, navy)
      l.box(x + k * 3.98, 3, z + sign * 1.01, 0.135, 4.38, 0.055, hue)
      l.box(p, 5.09, z + sign * 0.56, w * 0.46, 0.103, 0.08, '#d7faff')
    }
    const door = new T.Group(),
      panel = new Shapes(),
      lit = new Shapes()
    panel.box(0, 2.9, 0, 3.5, 5.8, 0.58, black, 0.046)
    panel.box(0, 2.9, 0, 3.33, 5.61, 0.62, '#5e7188', 0.15)
    panel.box(k * 0.28, 3.24, 0, 2.3, 4.14, 0.656, metal, 0.17)
    for (let i = 0; i < 6; i++)
      panel.box(k * 0.34, 1.87 + i * 0.31, 0, 1.6, 0.137, 0.69, navy, 0.034)
    for (const y of [0.54, 5.3]) panel.box(0, y, 0, 3.28, 0.19, 0.68, gold)
    lit.box(-k * 1.49, 2.9, 0, 0.07, 5.02, 0.68, '#ff553b')
    for (const sign of sides)
      for (const y of [-1, 1])
        lit.box(k * 0.14, 3.3 + y * 0.23, sign * 0.354, 0.52, 0.09, 0.04, '#ffb347').rotation.z =
          k * y * 0.72
    panel.finish(door, true)
    lit.lights(door)
    scene.add(door)
    parts.push(door)
  }
  const roof = Math.max(heights[n], heights[n + 1])
  if (roof > 9) {
    s.box(0, (roof + 9) / 2, z, Math.max(widths[n], widths[n + 1]) * 2, roof - 9, 1, metal)
    for (let i = -5; i <= 5; i++) {
      s.box(i * 2.15, (roof + 9) / 2, z, 1.9, roof - 9.5, 1.09, navy)
      l.box(i * 2.15, 9.34, z, 1.32, 0.11, 1.12, hue)
    }
  }
  s.box(x, 7.4, z, 7, 3.2, 1, navy)
  l.box(x, 5.84, z, 7, 0.11, 1.1, '#e8ffff')
  placard(scene, n + 1, x, z)
  return parts
}
function captive(scene: T.Scene) {
  const { root, animate } = princess()
  scene.add(root)
  const base = new Shapes(),
    lights = new Shapes()
  for (const k of sides) {
    const y = k === 1 ? 4.2 : 0.26
    base.cylinder(0, y, podZ, 1.92, 0.52, metal, 1.92, 16)
    base.cylinder(0, y - 0.21 * k, podZ, 1.68, 0.22, navy, 1.68, 16)
    lights.cylinder(0, y - 0.32 * k, podZ, 1.56, 0.065, '#ff97e4', 1.56, 24)
    base.box(k * 1.52, 2.3, podZ - 0.3, 0.35, 4, 0.65, rim, 0.1)
  }
  base.finish(scene, true)
  lights.lights(scene)
  const glass = new T.Mesh(
    new T.CylinderGeometry(1.48, 1.48, 3.4, 48, 1, true),
    new T.MeshBasicMaterial({
      color: '#ff81c7',
      transparent: true,
      opacity: 0.22,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  glass.position.z = podZ
  scene.add(glass)
  return (time: number, rescued: number, eye: T.Vector3, speech?: NovaSpeech) => {
    const t = Math.min(1, rescued)
    root.rotation.y = Math.PI + Math.atan2(eye.x, eye.z - podZ) * t
    glass.scale.y = Math.max(0.001, 1 - t)
    glass.position.y = 3.92 - 1.7 * (1 - t)
    root.position.set(
      0,
      0.63 + 0.05 * Math.sin(3 * time) + 0.28 * Math.sin(t * Math.PI),
      podZ + 0.42 * t,
    )
    animate(speech?.age ?? time, speech)
  }
}
export function flightDeck(scene: T.Scene, blocks: Block[]) {
  const hull = hullFinish()
  const stars = cabinSky(scene)
  scene.fog = new T.FogExp2('#284570', 0.0115)
  const key = new T.DirectionalLight('#cedfff', 2.45)
  key.position.set(-6, 13, 4)
  key.castShadow = true
  key.shadow.mapSize.set(1536, 1536)
  Object.assign(key.shadow.camera, {
    left: -22,
    right: 22,
    top: 22,
    bottom: -22,
    near: 0.2,
    far: 56,
  })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.021
  key.shadow.bias = -0.0002
  const fill = new T.DirectionalLight('#99deff', 1.14)
  fill.position.set(6, 4, -8)
  scene.add(key, key.target, fill, new T.HemisphereLight('#e7f2ff', '#766aa2', 1.41))
  const events = setEvents(scene)
  const actions: ((t: number) => void)[] = []
  const pod = captive(scene)
  const shutters: T.Group[][] = []
  const circuits: T.MeshBasicMaterial[] = []
  const pupils: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[] = []
  const panels: T.Group[] = []
  const coolant: T.Group[] = []
  for (let n = 0; n < 6; n++) {
    const room = new T.Group(),
      s = new Shapes(),
      l = new Shapes()
    const z = 75 - 30 * n,
      hue = hues[n]
    scene.add(room)
    panels.push(room)
    if (n !== 3) hull.finish(plating(room, n, z, blocks), true)
    const update = shell(room, s, l, n)
    if (update) actions.push(update)
    if (n === 0) {
      // Window bays, sloped pressure ribs, overhead utility channels.
      s.box(0, 9.25, z, 24, 0.5, 30, navy)
      s.box(0, 8.935, z, 6, 0.12, 29.9, black)
      for (const k of sides) {
        s.box(k * 12, 0.52, z, 0.58, 1.04, 30, navy)
        s.box(k * 12, 8.4, z, 0.58, 1.2, 30, navy)
        for (const y of [1.01, 7.88]) {
          s.box(k * 11.81, y, z, 0.49, 0.25, 30, rim)
          l.box(k * 11.53, y, z, 0.065, 0.052, 29.9, hue)
        }
        s.box(k * 4.44, 8.63, z, 0.74, 0.68, 29.9, metal)
        s.box(k * 4.44, 8.29, z, 0.59, 0.071, 29.8, black)
        for (let j = 0; j < 3; j++)
          s.cylinder(
            k * (5.34 + j * 0.46),
            8.43,
            z,
            0.16,
            29.9,
            j === 1 ? gold : rim,
            0.16,
            10,
          ).rotation.x = Math.PI / 2
        for (let b = 0; b < 6; b++) {
          const at = z - 12.5 + b * 5
          if (b === 0 || b === 5) {
            s.box(k * 12.23, 4.4, at, 0.48, 7.8, 5.02, metal)
            s.box(k * 11.96, 4.3, at, 0.18, 5.5, 4.3, navy, 0.078)
            for (const y of [2.4, 5.9]) l.box(k * 11.8, y, at, 0.08, 0.096, 2.7, hue)
            for (let t = 0; t < 6; t++) s.box(k * 11.82, 3.55 + 0.21 * t, at, 0.12, 0.083, 3.1, rim)
          }
          s.box(k * 11.68, 4.35, at - 2.5, 0.75, 8.7, 0.58, metal, 0.1)
          s.box(k * 11.33, 4.21, at - 2.5, 0.18, 6.42, 0.31, rim)
          s.box(k * 10.4, 7.52, at - 2.5, 0.72, 3.96, 0.68, rim, 0.11).rotation.z = k * 0.88
          l.box(k * 10.1, 7.25, at - 2.5, 0.09, 2.44, 0.44, hue).rotation.z = k * 0.88
          s.box(k * 6.86, 8.55, at - 2.5, 5.68, 0.74, 0.68, metal, 0.07)
          s.box(k * 2.35, 8.78, at, 4.05, 0.21, 4.7, metal)
          s.box(k * 2.52, 8.62, at, 2.12, 0.14, 3.87, black)
          l.box(k * 2.52, 8.52, at, 0.57, 0.07, 3.32, '#d7faff')
          l.box(k * 4.44, 8.24, at, 0.15, 0.062, 4.2, hue)
          for (let j = 0; j < 3; j++)
            s.box(k * 0.82, 8.56, at + (j - 1) * 0.92, 0.78, 0.26, 0.23, navy)
        }
      }
    }
    for (const b of blocks.filter((b) => Math.abs(b.z - z) < 15)) {
      equipment(s, l, b, n)
      if (b.kind === 'cargo') {
        const cargo = new T.Group(),
          shell = new Shapes(),
          lamps = new Shapes()
        crate(shell, lamps, { ...b, x: 0, z: 0, w: 1.38, d: 1.38, h: 1.22 })
        cargo.position.y = -0.61
        shell.finish(cargo)
        lamps.lights(cargo)
        const slot = detail(room, 'Cargo', cargo)
        slot.position.set(b.x, b.h / 2, b.z)
        slot.scale.set(b.w / 1.38, b.h / 1.22, b.d / 1.38)
      }
      if (b.kind === 'stasis') {
        for (let j = -1; j < 2; j++) {
          const at = z + j * 4.6 + 1
          s.cylinder(b.x, 2.5, at, 1.38, 4.7, '#105569', 1.38, 24)
          for (const y of [0.37, 4.7]) {
            s.cylinder(b.x, y, at, 1.65, 0.78, metal, 1.65, 20)
            l.cylinder(b.x, y + 0.43 * (y < 1 ? 1 : -1), at, 1.44, 0.123, hue, 1.44, 20)
          }
          for (let j = 0; j < 8; j++) {
            const a = (j * Math.PI) / 4,
              x = b.x + 1.4 * Math.cos(a),
              q = at + 1.4 * Math.sin(a)
            s.cylinder(x, 2.6, q, 0.09, 4, navy, 0.09, 8)
            l.cylinder(x + Math.cos(a) * 0.09, 2.6, q + Math.sin(a) * 0.09, 0.035, 3, hue, 0.035, 8)
          }
        }
      }
      if (b.kind === 'coil') {
        const rotor = new T.Group(),
          r = new Shapes()
        rotor.position.set(b.x, 8, b.z)
        room.add(rotor)
        coolant.push(rotor)
        s.cylinder(b.x, 8, b.z, 2.1, 16, black, 1.64, 20)
        for (let j = 0; j < 24; j++) {
          l.cylinder(b.x, 1.1 + j * 0.59, b.z, 2.24, 0.28, j % 2 ? '#ff8b38' : '#ff421c', 2.24, 28)
          const a = (j * 2 * Math.PI) / 24
          r.box(2.52 * Math.cos(a), 0, 2.52 * Math.sin(a), 0.29, 13.9, 0.44, metal).rotation.y = -a
        }
        for (const y of [0.68, 15.32]) s.cylinder(b.x, y, b.z, 2.34, 1.36, rim, 2.34, 24)
        r.finish(rotor, true)
      }
    }
    if (n < 5) {
      shutters.push(bulkhead(scene, s, l, n))
      const indicator = new T.Mesh(
        new T.BoxGeometry(2.9, 0.18, 1.4),
        new T.MeshBasicMaterial({ color: '#ff654b' }),
      )
      indicator.position.set(locks[n], 5.49, hatchZ(n))
      room.add(indicator)
      pupils.push(indicator)
    }
    if (n === 0) s.box(0, 4.5, 90.34, 25, 9, 0.68, metal)
    if (n === 5) {
      for (const k of sides) {
        s.box(k * 10, 4.5, -90, 5, 9, 0.8, metal)
        s.box(k * 7.6, 4.5, -89.4, 0.51, 9, 0.57, black)
        l.box(k * 7.25, 4.5, -89.38, 0.13, 8, 0.35, hue)
      }
      s.box(0, 8.54, -89.55, 16, 1.3, 1, navy)
      s.box(0, 0.6, -89.95, 16, 1.2, 1, navy)
    }
    const frame = s.finish(room, true)
    frame.castShadow = false
    hull.finish(frame)
    frame.layers.enable(2)
    hull.bake(l)
    const circuit = l.lights(room)
    circuits.push(circuit.material)
    circuit.layers.enable(2)
  }
  for (const pair of shutters)
    for (const door of pair)
      door.traverse((mesh) => {
        mesh.layers.enable(2)
        if (mesh instanceof T.Mesh && mesh.material instanceof T.MeshPhongMaterial)
          hull.finish(mesh)
      })
  let last = -1,
    unlocked = false
  return {
    reflect: hull.reflect,
    dispose() {
      events.dispose()
      hull.dispose()
    },
    update(c: CampaignState, camera: T.Camera, speech?: NovaSpeech) {
      const z = camera.position.z
      for (const act of actions) act(c.elapsed)
      events.update(c, camera)
      key.color.set(['#ffe5cf', '#68e6d5', '#ffb269', '#95cbff', '#cb98fb', '#c6eaff'][c.stage])
      key.intensity = [2.5, 1.56, 2, 3, 1.79, 2.48][c.stage]
      fill.intensity = [1, 0.37, 0.54, 1.36, 0.62, 0.92][c.stage]
      const age = c.roomTime - impactTime
      // Emergency batteries take over while the main bus recovers.
      const dip =
        c.stage === 0 && age > 0
          ? (1 - T.MathUtils.smoothstep(age, 1.1, 2.8)) * T.MathUtils.smoothstep(age, 0, 0.2)
          : 0
      circuits[0].color.setRGB(1 - 0.37 * dip, 1 - 0.81 * dip, 1 - 0.88 * dip)
      key.intensity *= 1 - 0.55 * dip
      fill.intensity *= 1 - 0.72 * dip
      if (dip > 0) hull.invalidate()
      stars.position.copy(camera.position)
      stars.rotation.y = 0.14 + 0.0015 * c.elapsed
      key.target.position.set(0, 0, z - 6)
      key.position.set(-8, 24, z + 4)
      panels.forEach((g, n) => (g.visible = Math.abs(z - (75 - 30 * n)) < 63))
      for (const rotor of coolant) rotor.rotation.y = c.elapsed * 0.49
      syncHatches(blocks, c)
      shutters.forEach((pair, n) => {
        const v = opening(c, n)
        if (v > 0 && v < 1) hull.invalidate()
        for (const [i, door] of pair.entries())
          door.position.set(locks[n] + sides[i] * (1.75 + v * 3.52), 0, hatchZ(n))
        pupils[n].material.color.set(v ? '#45ffb3' : '#ff5e43')
      })
      if (c.openTime && c.stage !== last) {
        last = c.stage
        sound('boost', 0.68, 0, 0.62)
        sound('latch', 0.52, 0, 0.62, 0.56)
      }
      if (!unlocked && c.rescued) {
        unlocked = true
        tone(354, 0.92, 1240, 0.075)
      }
      pod(c.elapsed, c.rescued, camera.position, speech)
    },
  }
}
