import type * as T from 'three'
import { Sculpt, pivot } from '../sculpt'
import type { Character } from './characters'
import type { Driver } from './simulation'

type Crab = Exclude<Character, 'ranger'>
const sides = [-1, 1]
const ink = '#32182c',
  cream = '#fff4da',
  gold = '#ffb21a'
const colors = {
  hamcrab: ['#ed2a22', '#ff6942'],
  princess: ['#ec287c', '#ff89b8'],
  zombie: ['#198e77', '#8ee63b'],
  crab: ['#f04116', '#ff9425'],
}

function crown(s: Sculpt) {
  s.cylinder(0, 0.54, 0, 0.23, 0.16, gold, 0.185)
  s.cylinder(0, 0.48, 0, 0.217, 0.045, '#ffdf54')
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    const x = Math.sin(a),
      z = Math.cos(a)
    s.cylinder(0.217 * x, 0.65, 0.217 * z, 0.016, 0.2, gold, 0.113, 6)
    s.ball(0.217 * x, 0.75, 0.217 * z, 0.04, 0.04, 0.04, cream, 10)
    s.ball(0.222 * x, 0.565, 0.222 * z, 0.046, 0.06, 0.046, i % 3 ? '#ff245f' : '#1edcfa', 12)
  }
  for (const k of sides) {
    s.oval(k * 0.173, 0.05, 0.52, 0.19, 0.205, 0.089, '#b40962', -0.08, 18).rotation.z = -0.48 * k
    s.ball(k * 0.16, 0.055, 0.585, 0.145, 0.125, 0.043, '#ff69aa', 12)
  }
  s.ball(0, 0.05, 0.605, 0.085, 0.092, 0.057, gold)
  s.ball(0, 0.05, 0.65, 0.058, 0.06, 0.04, '#45eaff')
}

function monster(s: Sculpt) {
  // The seam, bolts and tuft also read from the chase camera.
  for (const k of sides) {
    s.cylinder(0.595 * k, 0.016, 0.04, 0.053, 0.19, '#63779a').rotation.z = Math.PI / 2
    s.cylinder(0.685 * k, 0.016, 0.04, 0.103, 0.08, '#b5ced3', 0.103, 6).rotation.z = Math.PI / 2
    for (let i = 0; i < 3; i++)
      s.ball(
        k * 0.081,
        0.484,
        0.125 * (i - 1),
        0.101,
        0.102,
        0.107,
        i === 1 ? '#ff88a5' : '#f7608d',
        12,
      )
  }
  s.stroke(
    [
      [-0.4, -0.14, 0.402],
      [0, 0.02, 0.53],
      [0.345, 0.21, 0.33],
    ],
    0.018,
    ink,
  )
  for (let i = -2; i <= 2; i++)
    s.box(
      0.128 * i,
      0.058 * i + 0.025,
      0.523 - i * i * 0.021,
      0.032,
      0.138,
      0.043,
      '#d7f155',
    ).rotation.z = 0.42
}

function eye(s: Sculpt, big: boolean, undead: boolean) {
  if (big) s.ball(0, 0, 0, 0.135, 0.16, 0.122, cream)
  s.oval(0, 0, big ? -0.078 : 0, 0.076, 0.1, 0.057, ink, 0, 20)
  if (undead) {
    s.ball(0, 0, -0.045, 0.056, 0.075, 0.028, '#fff757')
    s.ball(0, 0, -0.07, 0.022, 0.037, 0.011, ink)
  }
  s.ball(0.023, 0.04, big ? -0.129 : -0.051, 0.023, 0.025, 0.013, '#ffffff', 10)
}

function hamsterFace(s: Sculpt, eyes: T.Group, kind: Exclude<Crab, 'crab'>) {
  const [shell, accent] = colors[kind]
  const zombie = kind === 'zombie'
  const pink = kind === 'princess'
  const fur = zombie ? '#92d783' : '#ffae4e'
  const muzzle = zombie ? '#dfffac' : cream
  if (zombie) monster(s)

  s.oval(0, -0.068, -0.313, 0.491, 0.397, 0.242, accent)
  s.oval(0, -0.086, -0.338, 0.456, 0.354, 0.235, fur)
  s.oval(0, -0.24, -0.403, 0.365, 0.183, 0.156, muzzle)
  s.ball(0, -0.263, -0.56, 0.091, 0.081, 0.027, ink)
  s.ball(0, -0.296, -0.583, 0.058, 0.029, 0.012, '#ff7491', 12)
  if (zombie) s.box(0.044, -0.234, -0.606, 0.049, 0.067, 0.028, cream, 0.008)
  for (const k of sides) {
    s.ball(k * 0.448, 0.267, -0.074, 0.167, 0.178, 0.114, shell)
    s.ball(k * 0.454, 0.276, -0.116, 0.143, 0.152, 0.108, fur)
    s.ball(k * 0.468, 0.283, -0.166, 0.098, 0.105, 0.068, '#ff9086')
    s.ball(k * 0.249, -0.196, -0.44, 0.197, 0.16, 0.109, muzzle)
    s.ball(k * 0.318, -0.153, -0.538, 0.075, 0.036, 0.014, zombie ? '#77ae5a' : '#ff8680')
    s.oval(k * 0.077, -0.199, -0.55, 0.105, 0.07, 0.058, muzzle, 0, 18)
    for (const j of [-1, 1])
      s.stroke(
        [
          [k * 0.295, -0.196, -0.545],
          [k * 0.45, -0.194 + j * 0.032, -0.53],
          [k * 0.574, -0.19 + j * 0.069, -0.505],
        ],
        0.009,
        ink,
        0.004,
      )
    s.ball(k * 0.159, 0.338, -0.351, 0.061, 0.071, 0.047, ink)
    s.ball(k * 0.168, 0.358, -0.391, 0.016, 0.016, 0.01, cream, 9)
    if (zombie && k < 0) {
      s.ball(-0.215, 0.002, -0.523, 0.098, 0.101, 0.031, '#543366')
      for (const j of sides)
        s.box(-0.215, 0.002, -0.552, 0.034, 0.145, 0.024, '#ffcd49', 0.008).rotation.z = j * 0.78
    } else {
      const pupil = pivot(eyes, 0.215 * k, 0, -0.021)
      pupil.rotation.y = -k * 0.33
      const pupilShape = new Sculpt(0.88)
      eye(pupilShape, false, zombie)
      if (pink) {
        for (const j of [0, 1])
          pupilShape.box(
            k * (0.069 - 0.024 * j),
            0.063 + 0.025 * j,
            -0.015,
            0.019,
            0.081,
            0.021,
            ink,
            0.008,
          ).rotation.z = -k * 0.84
      }
      pupilShape.bake(pupil, 0.14)
    }
  }
  s.oval(0, -0.141, -0.594, 0.057, 0.038, 0.03, '#8a3543', -0.38, 16)
  s.ball(0.009, -0.126, -0.619, 0.022, 0.01, 0.006, '#ffb298', 10)
}
function crabFace(s: Sculpt, accent: string) {
  s.oval(0, -0.16, -0.352, 0.426, 0.222, 0.17, '#ffbd50')
  s.stroke(
    [
      [-0.151, -0.11, -0.505],
      [0, -0.181, -0.526],
      [0.151, -0.11, -0.505],
    ],
    0.018,
    ink,
  )
  for (const k of sides) {
    s.ball(k * 0.295, -0.096, -0.478, 0.086, 0.038, 0.024, '#ff614d')
    for (let i = 0; i < 3; i++) {
      const x = k * (0.23 + 0.082 * i)
      s.ball(x, 0.085 + (i % 2) * 0.074, 0.474 - i * 0.044, 0.045, 0.045, 0.021, accent, 10)
      s.oval(
        k * (0.583 - i * 0.051),
        -0.112 - 0.1 * i,
        0.02,
        0.134,
        0.061,
        0.11,
        accent,
        0.07,
        12,
      ).rotation.z = k * (0.44 - 0.44 * i)
    }
  }
}

function face(s: Sculpt, head: T.Group, kind: Crab) {
  const [shell, accent] = colors[kind]
  const pink = kind === 'princess'
  const crab = kind === 'crab'
  const eyes = pivot(head, 0, -0.015, -0.511)
  s.oval(0, 0, 0, crab ? 0.633 : 0.571, crab ? 0.422 : 0.505, 0.52, shell, 0.07)
  if (pink) crown(s)
  if (crab) crabFace(s, accent)
  else hamsterFace(s, eyes, kind)
  s.bake(head, 0.27)
  const stalks = sides.map((k) => {
    const stalk = pivot(head, k * (pink ? 0.342 : 0.293), crab ? 0.28 : 0.363, crab ? -0.13 : 0.018)
    s.stroke(
      [
        [0, 0, 0],
        [k * 0.042, 0.139, 0],
        [k * 0.064, 0.249, -0.035],
      ],
      crab ? 0.079 : 0.031,
      shell,
      crab ? 0.059 : 0.023,
    )
    const tip = pivot(stalk, k * 0.064, 0.249, -0.035)
    s.bake(stalk)
    if (crab) eye(s, true, false)
    else s.ball(0, 0, 0, 0.071, 0.071, 0.071, accent)
    s.bake(tip, 0.3)
    return { stalk, tip }
  })
  return { eyes, stalks }
}

export function crabPilot(torso: T.Group, head: T.Group, kind: Crab) {
  const s = new Sculpt(0.88)
  const [shell, accent] = colors[kind]
  const { eyes, stalks } = face(s, head, kind)
  s.oval(0, 1.15, 0, 0.398, 0.554, 0.322, shell)
  s.oval(0, 1.129, -0.143, 0.316, 0.437, 0.223, cream)
  s.oval(0, 1.435, 0, 0.426, 0.138, 0.383, accent)
  if (kind === 'princess') {
    for (let i = 0; i < 12; i++)
      s.ball(
        0.363 * Math.sin((i * Math.PI) / 6),
        1.37,
        0.353 * Math.cos((i * Math.PI) / 6),
        0.061,
        0.061,
        0.061,
        cream,
        10,
      )
  }
  s.bake(torso)
  const sleeves = sides.map((k) => {
    const shoulder = pivot(torso, k * 0.373, 1.337, 0)
    const upper = pivot(torso),
      lower = pivot(torso),
      hand = pivot(torso)
    for (const link of [upper, lower]) {
      s.ball(0, -0.167, 0, 0.105, 0.252, 0.112, shell, 12)
      s.bake(link)
    }
    s.oval(0, 0, 0, 0.158, 0.171, 0.149, shell, 0.12, 18)
    s.oval(k * 0.096, 0.12, 0, 0.078, 0.157, 0.099, shell, 0.38, 16).rotation.z = -k * 0.32
    s.oval(-k * 0.086, 0.109, 0, 0.064, 0.127, 0.097, accent, 0.47, 16).rotation.z = k * 0.34
    s.bake(hand)
    return { shoulder, upper, lower, hand }
  })
  function animate(car: Driver, time: number, landing: number) {
    const blink = (time + car.id * 0.43) % 3.65
    eyes.scale.y = blink < 0.15 ? 1 - 0.92 * Math.sin((blink * Math.PI) / 0.15) : 1
    for (const [i, { stalk, tip }] of stalks.entries()) {
      stalk.rotation.z =
        (i ? 1 : -1) *
        (0.13 * Math.sin(time * 5) + landing * 0.47 - (kind === 'princess' ? 0.34 : 0))
      stalk.rotation.x = car.speed * 0.005 + 0.1 * Math.cos(time * 4 + i)
      if (kind === 'crab') tip.scale.y = eyes.scale.y
    }
  }
  return { sleeves, animate }
}
