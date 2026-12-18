import type { Object3D } from 'three'
import { Plating } from './plating'
import {
  type Prop,
  black,
  rubber,
  steel,
  graphite,
  orange,
  copper,
  alloy,
  hardware,
  both,
} from './prop'
import { carbineRack, cometMotion, popcornMotion, stroke } from './gearMotion'

function slider(s: Prop, long: boolean) {
  const part = new Plating(1)
  part.box(0, 0, 0, 0.055, 0.082, 0.246, graphite, 0.012)
  part.box(-0.027, 0, 0, 0.021, 0.042, 0.193, steel, 0.006)
  part.box(-0.055, 0, 0.066, 0.086, 0.059, 0.051, alloy, 0.008)
  part.box(-0.104, 0, 0.066, 0.039, 0.087, 0.083, rubber, 0.009)
  for (let n = -1; n <= 1; n++)
    part.box(-0.125, 0, 0.066 + n * 0.022, 0.006, 0.063, 0.009, n ? steel : orange)
  const handle = part.pbr(s.group, hardware)
  handle.name = 'Charging handle'
  return (back: number) =>
    handle.position.set(long ? -0.17 : -0.214, 0.086, (long ? -0.19 : -0.29) + back * 0.213)
}

export function carbineHandle(s: Prop) {
  const slide = slider(s, false)
  return (age: number, t: number) => slide(Math.max(stroke(age, 0, 0.031, 0.105), carbineRack(t)))
}

export function cometReceiver(s: Prop) {
  const slide = slider(s, true)
  const part = new Plating(1)
  part.box(0, 0, 0, 0.174, 0.343, 0.237, graphite, 0.015)
  part.box(0, -0.144, 0, 0.2, 0.076, 0.26, black, 0.013)
  part.box(0, -0.102, 0, 0.192, 0.016, 0.245, '#61cca1', 0.004)
  for (const k of both) {
    part.box(k * 0.09, 0, 0, 0.016, 0.17, 0.195, steel, 0.006)
    for (let i = -1; i <= 1; i++)
      part.box(k * 0.1, 0, i * 0.054, 0.011, 0.134, 0.019, rubber, 0.004)
    part.cylinder(k * 0.04, 0.177, 0, 0.036, 0.215, copper).rotation.x = Math.PI / 2
  }
  const mag = part.pbr(s.group, hardware)
  mag.name = 'Comet magazine'
  s.motion((_time, _kick, t, _ammo, age) => {
    const m = cometMotion(age, t)
    slide(m.slide)
    mag.position.set(m.x, m.y - 0.296, m.z - 0.211)
    mag.rotation.set(-0.09 - 0.23 * m.pull, 0.17 * m.pull, -0.28 * m.pull)
  })
}

export function hull(group: Object3D) {
  const part = new Plating(1)
  part.cylinder(0, 0, 0, 0.038, 0.15, '#ed4a1b', 0.038, 16)
  part.cylinder(0, -0.071, 0, 0.039, 0.047, copper, 0.039, 16)
  part.cylinder(0, -0.095, 0, 0.044, 0.009, '#ffd680', 0.044, 16)
  part.cylinder(0, -0.1, 0, 0.017, 0.006, steel)
  part.cylinder(0, 0.056, 0, 0.04, 0.014, '#ffe7b0')
  return part.pbr(group, hardware)
}

export function popcornReceiver(s: Prop) {
  const part = new Plating(1)
  part.box(0, -0.187, 0, 0.444, 0.083, 0.336, black, 0.016)
  for (const side of both) {
    const x = side * 0.244
    part.box(x, -0.071, 0, 0.063, 0.25, 0.347, graphite, 0.021)
    part.box(x, 0.046, 0, 0.072, 0.039, 0.346, steel, 0.009)
    part.box(x, 0.067, -0.126, 0.071, 0.019, 0.071, orange, 0.005)
    for (let i = -2; i <= 2; i++)
      part.box(x + side * 0.031, -0.072, i * 0.057, 0.018, 0.18, 0.027, rubber, 0.006).rotation.x =
        -0.19
  }
  const grip = part.pbr(s.group, hardware)
  grip.name = 'Popcorn pump'
  const shell = hull(s.group)
  shell.name = 'Loader'
  shell.rotation.z = Math.PI / 2
  return (age: number, reload: number, ammo: number, reserve?: number) => {
    const { pump, insert, feed, rounds } = popcornMotion(age, reload, ammo, reserve)
    grip.position.z = -0.683 + pump * 0.292
    shell.visible = insert
    shell.position.set(-0.49 * (1 - feed), 0.23 + 0.27 * (1 - feed), -0.158 + rounds * 0.073)
    return rounds
  }
}

// Hinged radiator on the near side of the wheel and flame drum.
export function radiator(s: Prop, heavy: boolean) {
  const plate = new Plating(1)
  const r = heavy ? 0.31 : 0.242
  const paint = heavy ? '#b0d43d' : '#d72946'
  plate.box(0, 0.076, 0, 0.044, 0.17, 0.51, graphite, 0.012)
  plate.box(-0.02, 0.164, 0, 0.045, 0.037, 0.525, paint, 0.008)
  for (let i = -3; i <= 3; i++) {
    const z = 0.063 * i
    plate.box(-0.023, 0.064, z, 0.018, 0.11, 0.035, rubber, 0.004).rotation.x = -0.31
    plate.box(0.029, 0.066, z, 0.026, 0.134, 0.022, copper, 0.004)
  }
  for (const z of [-0.232, 0.232])
    plate.cylinder(0, 0, z, 0.037, 0.073, alloy).rotation.x = Math.PI / 2
  const shutter = plate.pbr(s.group, hardware)
  shutter.position.set(-r, 0.045, -0.46)
  shutter.name = 'Radiator'
  return (open: number, thrust: number) => {
    shutter.rotation.z = 1.38 * open + 0.18 * thrust
    shutter.position.z = -0.46 + 0.083 * thrust
  }
}
