import * as T from 'three'
import type { Bomb } from './equipment'
import { assetMaterial } from './finish'
import { Plating } from './plating'
import { alloy, black, both, graphite, hardware, rubber, steel } from './prop'
import { Shapes } from './shapes'

const enamel = '#ed5a19'
const amber = '#ffb52e'

// The two rows of grippy, chamfered tiles leave a continuous fuse window.
// Even when the grenade is tumbling, part of the window faces the viewer.
function bounce(shell: Plating, fuse: Shapes) {
  shell.ball(0, -0.024, 0, 0.13, 0.133, 0.13, rubber, 12)
  shell.cylinder(0, -0.151, 0, 0.078, 0.02, graphite, 0.058)
  shell.cylinder(0, -0.162, 0, 0.049, 0.005, steel)
  fuse.cylinder(0, -0.165, 0, 0.031, 0.004, amber)
  shell.cylinder(0, -0.019, 0, 0.135, 0.047, black, 0.135, 24)
  fuse.cylinder(0, -0.019, 0, 0.137, 0.019, '#ff7514', 0.137, 24)
  fuse.cylinder(0, -0.019, 0, 0.138, 0.007, '#fff3ae', 0.138, 24)
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5
    shell.plate(0, 0, 0, graphite, [
      [-0.145, 0.017, 0.015, 0.061],
      [-0.115, 0.027, 0.016, 0.098],
      [-0.072, 0.035, 0.017, 0.123],
      [-0.037, 0.037, 0.017, 0.126],
    ]).rotation.y = angle
    shell.plate(0, 0, 0, enamel, [
      [-0.001, 0.037, 0.017, 0.126],
      [0.026, 0.035, 0.017, 0.123],
      [0.061, 0.028, 0.016, 0.099],
      [0.09, 0.017, 0.015, 0.062],
    ]).rotation.y = angle
    shell.box(
      0.142 * Math.sin(angle),
      -0.053,
      0.142 * Math.cos(angle),
      0.041,
      0.008,
      0.005,
      black,
    ).rotation.y = angle
  }
  for (const side of both) {
    for (const h of [0.038, 0.054]) {
      shell
        .box(side * 0.012, h, 0.159 - h * 0.68, 0.031, 0.008, 0.003, '#fff3d4')
        .rotation.set(-0.6, 0, -side * 0.56)
    }
  }
  shell.cylinder(0, 0.091, 0, 0.076, 0.019, black, 0.093)
  shell.cylinder(0, 0.104, 0, 0.066, 0.013, steel)
  shell.box(0, 0.132, 0, 0.109, 0.06, 0.083, graphite, 0.012)
  // Folded lever, recessed hinge bolt and the pull ring on the opposite side.
  shell.box(0.018, 0.164, 0, 0.169, 0.027, 0.092, steel, 0.008)
  shell.box(0.124, 0.104, 0, 0.028, 0.14, 0.092, steel, 0.007).rotation.z = 0.56
  shell.box(0.159, -0.012, 0, 0.027, 0.13, 0.092, steel, 0.007)
  shell.box(0.173, -0.012, 0, 0.008, 0.092, 0.061, enamel, 0.003)
  for (const y of [-0.034, -0.012, 0.01]) {
    shell.box(0.177, y, 0, 0.002, 0.011, 0.052, rubber).rotation.x = 0.42
  }
  shell.box(0.02, 0.177, 0, 0.091, 0.007, 0.055, black, 0.003)
  for (const side of both) {
    shell.cylinder(0.029, 0.134, side * 0.041, 0.021, 0.012, alloy).rotation.x = Math.PI / 2
    shell.cylinder(0.029, 0.134, side * 0.049, 0.011, 0.005, black, 0.011, 6).rotation.x =
      Math.PI / 2
    fuse.box(side * 0.016 + 0.02, 0.181, 0, 0.019, 0.003, 0.036, amber)
  }
  shell.box(-0.057, 0.131, 0, 0.053, 0.03, 0.048, amber, 0.006)
  shell.piece(new T.TorusGeometry(0.043, 0.008, 6, 20), -0.111, 0.12, 0, alloy).rotation.y = -0.32
}

// Five curved claws cup the luminous seed. Offset the upper and lower
// tips to leave an open channel of light around the waist.
function sticky(shell: Plating, fuse: Shapes) {
  fuse.ball(0, 0, 0, 0.125, 0.14, 0.125, '#a847ff', 16)
  fuse.cylinder(0, 0, 0, 0.127, 0.012, '#ffdeff', 0.127, 24)
  for (const side of both) {
    shell.cylinder(0, side * 0.135, 0, 0.058, 0.019, '#352457', 0.058, 10)
    fuse.ball(0, side * 0.14, 0, 0.044, 0.023, 0.044, '#ffabff', 10)
    for (let i = 0; i < 5; i++) {
      const yaw = ((2 * i + (side < 0 ? 1 : 0)) * Math.PI) / 5
      const roll = side > 0 ? 0 : Math.PI
      shell
        .plate(0, 0, 0, '#372370', [
          [-0.037, 0.011, 0.011, 0.153],
          [0.022, 0.05, 0.023, 0.138],
          [0.064, 0.062, 0.025, 0.12],
          [0.113, 0.044, 0.021, 0.082],
          [0.145, 0.021, 0.014, 0.051],
        ])
        .rotation.set(0, yaw, roll)
      shell
        .plate(0, 0, 0, '#8072ed', [
          [-0.017, 0.009, 0.009, 0.158],
          [0.048, 0.041, 0.013, 0.146],
          [0.104, 0.026, 0.013, 0.106],
          [0.137, 0.011, 0.008, 0.068],
        ])
        .rotation.set(0, yaw, roll)
      const x = Math.sin(yaw)
      const z = Math.cos(yaw)
      shell
        .cylinder(x * 0.154, side * 0.052, z * 0.154, 0.022, 0.015, '#24193c', 0.022, 8)
        .rotation.set(Math.PI / 2 - side * 0.43, yaw, 0, 'YXZ')
      fuse.ball(x * 0.162, side * 0.056, z * 0.162, 0.014, 0.014, 0.009, '#88efff', 7).rotation.y =
        yaw
    }
  }
}

function bake(kind: Bomb) {
  const shell = new Plating(1)
  const fuse = new Shapes()
  if (kind === 'pop') bounce(shell, fuse)
  else sticky(shell, fuse)
  const root = new T.Group()
  const body = shell.pbr(root, hardware)
  // Darken recessed faces, with violet light spilling into the Sticky's seams.
  const { position, color } = body.geometry.attributes
  const glow = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) + (kind === 'pop' ? 0.024 : 0)
    const depth = Math.hypot(position.getX(i), y, position.getZ(i))
    const shade = 0.36 + 0.64 * T.MathUtils.smoothstep(depth, 0.12, 0.157)
    color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade)
    if (kind === 'jelly' && depth < 0.145) {
      const k = T.MathUtils.clamp((0.145 - depth) * 42, 0, 1)
      glow[3 * i] = 0.18 * k
      glow[3 * i + 1] = 0.036 * k
      glow[3 * i + 2] = 0.54 * k
    }
  }
  body.geometry.setAttribute('glow', new T.BufferAttribute(glow, 3))
  const light = fuse.lights(root)
  light.geometry.deleteAttribute('normal')
  return { body: body.geometry, light: light.geometry }
}

// Bake while the match loads. Clone the CPU templates so disposing one
// grenade leaves every other live throw's GPU buffers intact.
const templates = { pop: bake('pop'), jelly: bake('jelly') }

// Drive the shell and the distant halo from the same accelerating fuse clock.
export function fusePulse(time: number) {
  return (0.5 + 0.5 * Math.cos(time * (27 - 6 * time))) ** 3
}

export function grenadeModel(kind: Bomb) {
  const { body, light } = templates[kind]
  const group = new T.Group()
  const fuse = new T.MeshBasicMaterial({ vertexColors: true })
  const shell = assetMaterial()
  shell.emissive.set(kind === 'pop' ? '#ff4008' : '#aa42ff')
  shell.emissiveIntensity = 0
  group.add(new T.Mesh(body.clone(), shell), new T.Mesh(light.clone(), fuse))
  return {
    group,
    update(time: number, attached: boolean) {
      const pulse = fusePulse(time)
      const final = 1 - T.MathUtils.smoothstep(time, 0, 0.26)
      fuse.color.setScalar(0.82 + (attached ? 2 : 1.4) * pulse + 3 * final)
      shell.emissiveIntensity = 0.7 * final + pulse * (attached ? 0.22 : 0.095)
    },
  }
}
