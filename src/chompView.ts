import * as T from 'three'
import { pivot, Sculpt } from './sculpt'
import { ring } from './shapes'
import { footfall } from './footfall'
import { sound, tone } from './audio'
import { eggFlight, eggRadius, hatchTime, nestX, type Chomp } from './chomp'

const white = '#f9f5e1',
  rubber = '#202044',
  orange = '#ff6822',
  mint = '#85e82c'
const gold = '#ffbc19',
  ocean = '#008e77',
  cyan = '#59f8ff',
  ink = '#180e2a'
const sides = [-1, 1]

function egg(parent: T.Object3D) {
  const shell = new Sculpt(0.8)
  shell.oval(0, 0, 0, 0.68, 0.92, 0.68, '#fff6bb', 0.17)
  for (let n = 0; n < 11; n++) {
    const a = n * 2.4,
      y = n * 0.13 - 0.64
    const radius = 0.66 * (1 - y * 0.17) * Math.sqrt(1 - (y / 0.92) ** 2)
    shell.ball(
      Math.sin(a) * radius,
      y,
      Math.cos(a) * radius,
      0.16,
      0.17,
      0.16,
      n % 2 ? '#f54a8e' : '#7b41db',
    )
  }
  return shell.bake(parent)
}

function helmet(parent: T.Group) {
  const head = pivot(parent, 0, 4.07, -0.94)
  const face = new Sculpt(0.86)
  face.oval(0, 0.1, 0.12, 1.14, 1.16, 1.02, mint)
  face.box(0, 0, -0.74, 1.92, 0.8, 1.27, mint, 0.33)
  face.box(0, -0.38, -0.75, 1.66, 0.34, 1.09, '#501334', 0.16)
  for (let n = -3; n <= 3; n++) {
    face.cylinder(n * 0.215, -0.443, -1.25, 0.012, 0.23, white, 0.117, 7)
  }
  for (const k of sides) {
    face.ball(k * 0.5, 0.55, -0.73, 0.35, 0.43, 0.245, white)
    face.ball(k * 0.47, 0.54, -0.899, 0.205, 0.287, 0.12, ink)
    face.ball(k * 0.47 - 0.054, 0.65, -1.008, 0.062, 0.086, 0.028, white)
    face.ball(k * 0.53, 0.935, -0.684, 0.385, 0.092, 0.15, '#186442').rotation.z = k * 0.3
    face.ball(k * 0.44, 0.21, -1.345, 0.086, 0.064, 0.037, '#2c5e40')
    for (let i = 0; i < 3; i++)
      face.ball(
        k * (1.105 - i * 0.058),
        0.11 + i * 0.15,
        0.08 - i * 0.17,
        0.06,
        0.097,
        0.098,
        ocean,
      )
    // Ear seals with enamel disks and a band of pressure lights.
    for (const [x, r, col] of [
      [1.31, 0.56, rubber],
      [1.44, 0.48, white],
      [1.55, 0.35, orange],
      [1.63, 0.18, cyan],
    ] as const)
      face.cylinder(k * x, 0.06, 0.06, r, 0.16, col, r, 22).rotation.z = Math.PI / 2
  }
  face.stroke(
    [
      [-1.28, 0, 0.18],
      [-0.96, 1.06, 0.18],
      [0, 1.46, 0.18],
      [0.96, 1.06, 0.18],
      [1.28, 0, 0.18],
    ],
    0.119,
    white,
  )
  face.stroke(
    [
      [1.46, 0.3, 0.06],
      [1.56, 0.87, 0.15],
      [1.67, 1.45, 0.24],
    ],
    0.045,
    rubber,
  )
  face.ball(1.67, 1.45, 0.24, 0.16, 0.16, 0.16, '#ff376b')
  face.bake(head)
  const jaw = pivot(head, 0, -0.37, -0.1)
  const chin = new Sculpt(0.86)
  chin.box(0, -0.23, -0.62, 1.74, 0.35, 1.27, '#f3db73', 0.17)
  chin.ball(0, -0.045, -0.81, 0.61, 0.095, 0.37, '#ff6593')
  chin.bake(jaw)
  const glass = new T.Mesh(
    new T.SphereGeometry(1.53, 36, 26),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec3 normalV,eye;
      void main(){
        vec4 at=modelViewMatrix*vec4(position,1.);
        normalV=normalMatrix*normal;
        eye=-at.xyz;
        gl_Position=projectionMatrix*at;
      }`,
      fragmentShader: `
      varying vec3 normalV,eye;
      void main(){
        vec3 n=normalize(normalV);
        float rim=1.-max(0.,dot(n,normalize(eye)));
        float glint=smoothstep(.988,.996,dot(n,normalize(vec3(-.55,.65,.52))));
        gl_FragColor=vec4(.42+glint,.94,1.,.045+.89*rim*rim+.58*glint);
        #include <colorspace_fragment>
      }`,
    }),
  )
  head.add(glass)
  return { head, jaw }
}

export function spaceRex(root: T.Group) {
  const body = pivot(root)
  const suit = new Sculpt(0.8)
  suit.oval(0, 2.1, 0, 1.23, 1.37, 1.22, orange)
  suit.ball(0, 2.05, -0.32, 1.03, 1.17, 1.05, white)
  for (const [y, r, col] of [
    [1.47, 1.24, rubber],
    [1.59, 1.24, gold],
    [2.98, 1.24, rubber],
    [3.1, 1.26, white],
    [3.22, 1.18, cyan],
  ] as const)
    suit.cylinder(0, y, y < 2 ? 0 : -0.68, r, 0.13, col, r, 28)
  suit.box(0, 2.24, -1.278, 1.12, 0.63, 0.23, rubber, 0.1)
  suit.box(-0.15, 2.25, -1.406, 0.56, 0.27, 0.04, cyan, 0.018)
  for (const k of sides)
    suit.ball(0.32, 2.25 + k * 0.117, -1.4, 0.079, 0.079, 0.05, k > 0 ? gold : orange)
  suit.box(0, 2.44, 1, 1.45, 1.68, 0.77, rubber, 0.2)
  suit.box(0, 2.5, 1.37, 1.14, 1.44, 0.22, white, 0.09)
  for (const k of sides) {
    suit.cylinder(k * 0.86, 2.38, 1.05, 0.32, 1.51, white)
    for (const y of [1.73, 2.98]) suit.cylinder(k * 0.86, y, 1.05, 0.34, 0.18, orange)
    suit.cylinder(k * 0.86, 1.48, 1.05, 0.38, 0.32, rubber, 0.26)
    suit.cylinder(k * 0.86, 1.3, 1.05, 0.34, 0.062, cyan)
  }
  suit.bake(body)
  const tail = pivot(body, 0, 1.65, 0.78)
  const scales = new Sculpt(0.9)
  scales.stroke(
    [
      [0, 0, 0],
      [0, -0.34, 1.17],
      [0, -0.4, 2.5],
      [0, 0.19, 3.8],
    ],
    0.71,
    mint,
    0.052,
  )
  for (let n = 0; n < 6; n++) {
    const z = 0.92 + n * 0.45
    scales.cylinder(
      0,
      0.23 + 0.12 * Math.cos(n * 1.14),
      z,
      0.01,
      0.7 - n * 0.057,
      orange,
      0.24 - n * 0.02,
      6,
    ).rotation.x = 0.41
  }
  scales.bake(tail)
  const limbs = sides.map((k) => {
    const arm = pivot(body, 1.13 * k, 2.49, -0.34)
    const sleeve = new Sculpt(0.8)
    sleeve.ball(0, 0, 0, 0.39, 0.4, 0.41, white)
    sleeve.stroke(
      [
        [0, 0, 0],
        [0.19 * k, -0.39, -0.12],
        [0.2 * k, -0.39, -0.62],
      ],
      0.24,
      orange,
    )
    sleeve.cylinder(0.2 * k, -0.39, -0.61, 0.253, 0.18, rubber).rotation.x = Math.PI / 2
    sleeve.ball(0.2 * k, -0.36, -0.89, 0.271, 0.28, 0.33, white)
    sleeve.ball(0.09 * k, -0.17, -0.8, 0.15, 0.18, 0.15, white)
    sleeve.bake(arm)
    const leg = pivot(root, k * 0.78, 1.54, 0)
    const boot = new Sculpt(0.85)
    boot.oval(0, -0.19, 0, 0.6, 0.75, 0.72, orange)
    boot.cylinder(0, -0.86, 0, 0.465, 0.72, white)
    for (const h of [-0.62, -0.78]) boot.cylinder(0, h, 0, 0.49, 0.103, rubber)
    boot.box(0, -1.24, -0.24, 1.1, 0.59, 1.54, white, 0.19)
    boot.box(0, -1.433, -0.24, 1.13, 0.21, 1.59, rubber, 0.092)
    for (let t = -1; t <= 1; t++) boot.ball(t * 0.31, -1.25, -0.96, 0.14, 0.162, 0.27, gold)
    boot.bake(leg)
    return { arm, leg, k }
  })
  return { ...helmet(body), limbs, tail, body }
}

export function chompView(scene: T.Scene) {
  const root = pivot(scene)
  const { head, jaw, limbs, tail, body } = spaceRex(root)
  const shadow = footfall().mesh
  shadow.scale.set(2.6, 2.3, 1)
  scene.add(shadow)
  const pod = egg(scene)
  const warning = pivot(scene)
  ring(warning, eggRadius, 0.18, 0.1, '#ff3363')
  ring(warning, eggRadius - 0.26, 0.054, 0.1, '#fff2a1')
  const countdown = ring(warning, eggRadius, 0.12, 0.12, '#ffcf00')
  let flying = false,
    gone = false
  return (c: Chomp, t: number, distance: number) => {
    const launch = c.flight > 0,
      dead = c.wait > 0
    const progress = 1 - c.flight / eggFlight
    const leaving = dead ? Math.min(1, (hatchTime - c.wait) / 0.88) : 0
    root.visible = leaving < 1
    root.position.set(c.p.x, leaving * leaving * 13, c.p.z)
    root.rotation.y = -c.yaw + leaving * 14
    root.scale.setScalar((1 - leaving) * (1 + c.flash * 0.48))
    shadow.position.set(c.p.x, 0.13, c.p.z)
    shadow.visible = !dead
    const beat = c.stride * 10
    body.position.y = 0.105 * Math.abs(Math.sin(beat))
    body.rotation.z = 0.045 * Math.sin(beat)
    tail.rotation.y = 0.42 * Math.sin(beat * 0.52)
    head.rotation.x =
      (launch ? 0.32 * Math.sin(progress * Math.PI) : 0.04 * Math.sin(t * 3)) + c.flash
    jaw.rotation.x = -(
      0.09 +
      0.055 * Math.sin(t * 5) +
      (launch ? 0.38 * Math.sin(progress * Math.PI) : 0)
    )
    for (const { k, leg, arm } of limbs) {
      const step = k * Math.sin(beat)
      leg.rotation.x = step * 0.36
      leg.position.y = 1.54 + Math.max(0, k * Math.cos(beat)) * 0.21
      arm.rotation.x = launch || dead ? 1.24 + 0.27 * Math.sin(t * 18) : -step * 0.32
    }
    warning.visible = launch
    warning.position.set(c.mark.x, c.mark.y, c.mark.z)
    countdown.scale.setScalar(1 - progress)
    pod.visible = launch || (dead && leaving === 1)
    if (launch) {
      pod.position.set(
        c.p.x + (c.mark.x - c.p.x) * progress,
        5.3 * (1 - progress) + (c.mark.y + 0.72) * progress + 35 * progress * (1 - progress),
        c.p.z + (c.mark.z - c.p.z) * progress,
      )
      pod.rotation.set(progress * 10, 0, 0)
      pod.scale.setScalar(1.27)
    } else if (dead) {
      pod.position.set(nestX, 0.96, 0)
      pod.rotation.set(0, t, Math.sin(t * 12) * (c.wait < 3 ? 0.31 : 0.07))
      pod.scale.setScalar(1)
    }
    if (distance < 42) {
      if (launch && !flying) {
        tone(144, 0.4, 650, 0.062, 'triangle')
        tone(280, 0.6, 125, 0.041, 'sawtooth')
      }
      if (dead && !gone) tone(186, 0.83, 1860, 0.067, 'triangle')
      if (gone && !dead) sound('latch', 0.43, 0, 0.66)
    }
    flying = launch
    gone = dead
  }
}
