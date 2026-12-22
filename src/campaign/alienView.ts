import * as T from 'three'
import type { Pilot } from '../arena'
import { detail, type ModelName } from '../detail'
import { bendLimb } from '../limb'
import { pivot } from '../sculpt'
import { Shapes } from '../shapes'
import type { Action, Alien, AlienKind } from './alien'

// Joints in arena units. They match the root pivots in art/Aliens.blend.
type Build = {
  name: 'Squeaker' | 'Alpha' | 'Bulwark' | 'Crusher' | 'Stalker'
  gun?: ModelName
  /** Left and right. The Crusher carries a different weapon on each. */
  forearms: [ModelName, ModelName]
  /** From the gun's pivot to the middle of its grip. */
  grip: [number, number, number]
  color: string
  hips: number
  head: [number, number]
  headScale: number
  jaw: [number, number]
  shoulder: [number, number]
  arm: number
  leg: number
  hip: number
  ankle: number
  /** Half the distance a planted foot travels under the body. */
  stride: number
  step: number
  cruise: number
  /** Feet spread, toes turned out and knees bowed. */
  wide: number
  toes: number
  bow: number
  stagger: number
  /** Side-to-side roll and vertical bounce of the walk. */
  waddle: number
  bounce: number
  /** Spring response in Hz and its damping ratio. Below one overshoots. */
  spring: [number, number]
  girth: number
}
type Biped = Exclude<AlienKind, 'nibbler'>
const builds: Record<Biped, Build> = {
  squeaker: {
    name: 'Squeaker',
    forearms: ['SqueakerForearm', 'SqueakerForearm'],
    gun: 'SqueakerPistol',
    grip: [0, -0.09, 0.07],
    color: '#1f8f78',
    hips: 0.62,
    head: [0.68, -0.04],
    headScale: 1,
    jaw: [0.06, 0.04],
    shoulder: [0.47, 0.5],
    arm: 0.34,
    leg: 0.28,
    hip: 0.23,
    ankle: 0.085,
    stride: 0.33,
    step: 0.2,
    cruise: 4.5,
    wide: 1.6,
    toes: 0.5,
    bow: 0.75,
    stagger: 0.08,
    waddle: 0.2,
    bounce: 0.05,
    spring: [3.1, 0.46],
    girth: 0.4,
  },
  alpha: {
    name: 'Alpha',
    forearms: ['AlphaForearm', 'AlphaForearm'],
    gun: 'AlphaRifle',
    grip: [0, -0.15, 0.1],
    color: '#5a34b8',
    hips: 1.36,
    head: [1.14, -0.13],
    headScale: 1.18,
    jaw: [0.03, 0],
    shoulder: [0.62, 0.86],
    arm: 0.5,
    leg: 0.615,
    hip: 0.28,
    ankle: 0.13,
    stride: 0.62,
    step: 0.32,
    cruise: 6,
    wide: 1.45,
    toes: 0.28,
    bow: 0.35,
    stagger: 0.36,
    waddle: 0.05,
    bounce: 0.09,
    spring: [2.7, 0.58],
    girth: 0.42,
  },
  bulwark: {
    name: 'Bulwark',
    forearms: ['BulwarkForearm', 'BulwarkForearm'],
    gun: 'SqueakerPistol',
    grip: [0, -0.09, 0.07],
    color: '#b98a2c',
    hips: 1.05,
    head: [0.88, -0.26],
    headScale: 1.05,
    jaw: [0.02, 0],
    shoulder: [0.5, 0.62],
    arm: 0.42,
    leg: 0.47,
    hip: 0.25,
    ankle: 0.11,
    stride: 0.42,
    step: 0.16,
    cruise: 4,
    wide: 1.5,
    toes: 0.35,
    bow: 0.5,
    stagger: 0.3,
    waddle: 0.09,
    bounce: 0.05,
    spring: [2.3, 0.7],
    girth: 0.42,
  },
  crusher: {
    name: 'Crusher',
    forearms: ['CrusherClaw', 'CrusherCannon'],
    grip: [0, 0, 0],
    color: '#33475e',
    hips: 1.6,
    head: [1.02, -0.64],
    headScale: 1.2,
    jaw: [0, 0],
    shoulder: [1.08, 1.14],
    arm: 0.78,
    leg: 0.7,
    hip: 0.5,
    ankle: 0.2,
    stride: 0.8,
    step: 0.3,
    cruise: 5,
    wide: 1.3,
    toes: 0.3,
    bow: 0.35,
    stagger: 0.25,
    waddle: 0.11,
    bounce: 0.12,
    spring: [1.8, 0.62],
    girth: 0.75,
  },
  stalker: {
    name: 'Stalker',
    forearms: ['StalkerForearm', 'StalkerForearm'],
    gun: 'StalkerRifle',
    grip: [0, -0.1, 0.06],
    color: '#8b7a92',
    hips: 1.62,
    head: [1.04, -0.06],
    headScale: 1.15,
    jaw: [0.015, 0],
    shoulder: [0.33, 0.72],
    arm: 0.56,
    leg: 0.77,
    hip: 0.16,
    ankle: 0.12,
    stride: 0.7,
    step: 0.34,
    cruise: 6,
    wide: 1.6,
    toes: 0.2,
    bow: 0.25,
    stagger: 0.5,
    waddle: 0.03,
    bounce: 0.06,
    spring: [3, 0.6],
    girth: 0.25,
  },
}
type Joint = 'Body' | 'Head' | 'Jaw' | 'Arm' | 'Thigh' | 'Shin' | 'Foot'

// Hands are placed from the shoulder in arm lengths: out, up, forward. They
// ignore the torso's lean, so a loose arm hangs and a gun arm stays level.
const channels = [
  'lean',
  'drop',
  'tilt',
  'jaw',
  'gun',
  'blade',
  'rightOut',
  'rightUp',
  'rightOn',
  'leftOut',
  'leftUp',
  'leftOn',
] as const
type Channel = (typeof channels)[number]
type Pose = Record<Channel, number>
type Hand = [number, number, number]
const pose = (
  [lean, drop, tilt, jaw, gun, blade]: [number, number, number, number, number, number],
  [rightOut, rightUp, rightOn]: Hand,
  [leftOut, leftUp, leftOn]: Hand = [rightOut, rightUp, rightOn],
): Pose => ({
  lean,
  drop,
  tilt,
  jaw,
  gun,
  blade,
  rightOut,
  rightUp,
  rightOn,
  leftOut,
  leftUp,
  leftOn,
})
type Stance = Action | 'low' | 'coil' | 'dive' | 'release'
// A silhouette per decision. Columns: lean, crouch, head tilt, jaw, gun pitch
// and how far the gun shoulder leads.
type Poses = Partial<Record<Stance, Pose>> & Record<'guard' | 'fight', Pose>
const poses: Record<Biped, Poses> = {
  squeaker: {
    sleep: pose([0.5, 1, -0.5, 0.12, -0.6, 0], [0.4, -1.2, 0.7], [0.5, -1.2, 0.6]),
    guard: pose([0.44, 0.38, 0.04, 0.04, -1, 0], [0.35, -1.7, 0.45], [0.45, -1.75, 0.35]),
    startle: pose([-0.3, 0, 0.2, 0.7, 1.2, 0], [1, 1.2, 0.3]),
    fight: pose([0.4, 0.55, 0, 0.1, 0, 0.55], [-0.05, 0, 1.9], [0.9, -1.2, -0.35]),
    low: pose([0.5, 0.8, 0, 0.12, 0, 0.5], [-0.05, 0.05, 1.9], [0.7, -1.4, 0.3]),
    cover: pose([0.7, 0.9, 0.1, 0.12, 0.6, 0.1], [-0.3, -0.5, 0.9], [-0.35, 1.3, 0.7]),
    search: pose([0.5, 0.42, 0.05, 0.06, -0.25, 0.35], [0.05, -0.55, 1.6], [0.6, -1.6, 0]),
    charge: pose([0.5, 0.2, 0, 0.5, 0, 0], [0.3, 0, 1.6]),
    flee: pose([0.12, 0.08, 0.25, 0.75, 1.6, 0], [0.55, 1.75, 0.1]),
    cower: pose([0.8, 1, -0.35, 0.3, 1.3, 0], [-0.4, 1.35, 0.7]),
    suppress: pose([0.5, 0.8, 0, 0.3, 0, 0.5], [-0.05, 0.1, 1.9], [0.8, -1.3, 0.2]),
    taunt: pose([-0.2, 0.1, 0.2, 0.7, 1, 0], [0.9, 1, 0.4]),
    throw: pose([-0.18, 0.3, 0.05, 0.3, -0.8, -0.7], [0.4, -1.1, 0.8], [0.7, 1.35, -1]),
    release: pose([0.62, 0.35, 0, 0.6, -0.8, 0.7], [0.5, -1.2, -0.5], [0.1, 0.2, 1.85]),
    coil: pose([0.5, 0.8, 0, 0.1, 0, 0], [0.4, -1, 0.5]),
    dive: pose([0.6, 0.9, 0, 0.5, 0, 0], [0.8, 0, 1]),
    martyr: pose([0.15, 0.1, 0.2, 0.9, 1.4, 0], [0.5, 1.6, 0.4], [0.35, 1.7, 0.5]),
  },
  alpha: {
    sleep: pose([0.7, 1, -0.4, 0.1, -0.8, 0], [0.2, -1.3, 0.7]),
    guard: pose([0.34, 0.2, 0.04, 0.04, -0.75, 0.15], [0.2, -1.55, 0.85], [0.4, -1.75, 0.2]),
    startle: pose([-0.32, 0.12, 0.42, 0.8, 0.9, 0], [1.35, 0.6, 0.55], [1.4, 0.75, 0.5]),
    fight: pose([0.56, 0.42, 0, 0.08, 0, 0.5], [-0.1, -0.12, 1.9], [0.75, -1.25, -0.1]),
    low: pose([0.86, 1.08, 0.02, 0.1, 0, 0.42], [-0.1, 0.12, 1.9], [0.6, -1.15, 0.75]),
    cover: pose([0.95, 1.05, -0.05, 0.1, -0.5, 0], [-0.1, -0.8, 0.9], [0.25, -0.9, 0.95]),
    search: pose([0.66, 0.5, 0.04, 0.05, -0.12, 0.35], [0, -0.45, 1.65], [0.6, -1.5, 0.35]),
    charge: pose([0.95, 0.42, 0.12, 0.7, -0.3, -0.35], [0.7, -0.5, -0.9], [0.55, 0.1, 1.55]),
    flee: pose([0.5, 0.2, 0.1, 0.4, 0, 0], [0.4, -0.8, 1]),
    cower: pose([0.9, 1, -0.2, 0.2, 0, 0], [0, 0, 1]),
    suppress: pose([0.7, 0.8, 0, 0.35, 0, 0.45], [-0.1, 0.05, 1.9], [0.6, -1.2, 0.5]),
    taunt: pose([-0.34, 0.1, 0.45, 0.9, 0.7, 0], [1.4, 0.4, 0.7], [1.45, 0.5, 0.7]),
    throw: pose([-0.1, 0.4, 0, 0.3, -0.6, -0.75], [0.3, -1, 0.9], [0.8, 1.2, -1.1]),
    release: pose([0.85, 0.5, 0, 0.8, -0.6, 0.75], [0.6, -1, -0.5], [0.1, 0.1, 1.85]),
    coil: pose([0.95, 0.95, -0.15, 0.1, -0.4, 0], [0.5, -1.1, -0.4], [0.5, -1.1, -0.4]),
    dive: pose([0.8, 1, 0, 0.35, 0.2, 0.3], [0.1, -0.2, 1.6], [0.9, -0.5, 0.8]),
  },
  bulwark: {
    // The left hand carries the shield, so it stays up in every pose.
    guard: pose([0.3, 0.2, 0, 0.03, -0.8, 0], [0.3, -1.4, 0.7], [-0.1, -0.6, 1.25]),
    fight: pose([0.42, 0.42, 0, 0.06, 0, 0.12], [0.35, -0.25, 1.8], [-0.35, -0.5, 1.35]),
    startle: pose([0.55, 0.7, 0.1, 0.4, 0, 0.1], [0.3, -0.5, 1.4], [-0.45, -0.3, 1.45]),
    cover: pose([0.75, 0.95, 0, 0.1, -0.5, 0], [0, -0.8, 0.9], [-0.4, -0.2, 1.1]),
    recover: pose([-0.4, 0.25, 0.4, 0.75, 0.9, 0.5], [1.3, 0.5, 0.2], [1.5, 0.1, -0.2]),
  },
  crusher: {
    guard: pose([0.28, 0.14, 0, 0.03, 0, 0], [0.25, -1.75, 0.35], [0.3, -1.8, 0.4]),
    fight: pose([0.35, 0.28, 0, 0.08, 0, 0.35], [0.1, -0.35, 1.75], [0.05, -1.05, 1.25]),
    startle: pose([-0.22, 0.05, 0.25, 0.9, 0, 0], [1.2, 0.5, 0.5], [1.2, 0.6, 0.5]),
    charge: pose([0.85, 0.4, 0, 0.6, 0, -0.5], [0.6, -1, -0.8], [-0.1, -0.35, 1.6]),
    recover: pose([1.05, 0.7, -0.35, 0.5, 0, 0.55], [0.5, -1.6, 0.8], [0.2, -1.7, 1]),
  },
  stalker: {
    guard: pose([0.16, 0.1, 0, 0.02, 0.5, 0.2], [-0.2, -1, 0.7], [-0.45, -0.7, 1.3]),
    fight: pose([0.5, 0.85, 0, 0.05, 0, 0.55], [-0.25, -0.25, 0.75], [-0.75, -0.2, 1.6]),
    aim: pose([0.5, 0.85, 0, 0.04, 0, 0.55], [-0.25, -0.22, 0.75], [-0.75, -0.18, 1.6]),
    leap: pose([0.75, 0.9, 0.1, 0.3, 0.7, 0], [0.7, 0.2, -0.7], [0.9, 0.5, -0.5]),
    startle: pose([-0.1, 0, 0.1, 0.4, 0.8, 0], [0.4, -0.3, 1]),
  },
}

type Limb = { first: T.Group; second: T.Group }
type Leg = Limb & { foot: T.Group }
type Sprung = { at: number; rate: number }
type Rig = {
  group: T.Group
  body: T.Group
  head: T.Group
  jaw: T.Group
  lids: T.Group | undefined
  arms: Limb[]
  legs: Leg[]
  gun: T.Group
  shield: ReturnType<typeof shieldGlow> | undefined
  guard: ReturnType<typeof carriedShield> | undefined
  cape: T.Group | undefined
  spark: ReturnType<typeof chargeGlow>
  beam: T.Mesh<T.CylinderGeometry, T.MeshBasicMaterial> | undefined
  pose: Record<Channel, Sprung>
  pitch: Sprung
  roll: Sprung
  look: Sprung
  /** Gait position in whole strides. */
  phase: number
  /** The way the legs point. It trails the torso and catches up in steps. */
  stance: number
  stepping: boolean
  forward: number
  surge: number
  cool: number
  sinceHit: number
  fall: number
  sprawl: number
  start: { y: number; lean: number }
}

const still = (at = 0): Sprung => ({ at, rate: 0 })
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const unit = (n: number) => Math.min(1, Math.max(0, n))
const smooth = (n: number) => unit(n) ** 2 * (3 - 2 * unit(n))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

function settle(s: Sprung, target: number, [hertz, damping]: [number, number], dt: number) {
  const stiff = (2 * Math.PI * hertz) ** 2,
    drag = 2 * damping * 2 * Math.PI * hertz
  for (let left = dt; left > 0; left -= 1 / 120) {
    const step = Math.min(left, 1 / 120)
    s.rate += ((target - s.at) * stiff - s.rate * drag) * step
    s.at += s.rate * step
  }
  return s.at
}

// Light only the silhouette, so a hit flares around the body instead of hiding it.
function shieldGlow() {
  const uniforms = { strength: { value: 0 } }
  const material = Object.assign(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying vec3 n, eye;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.);
          n = normalMatrix * normal;
          eye = -p.xyz;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec3 n, eye;
        uniform float strength;
        void main() {
          float rim = pow(1. - abs(dot(normalize(n), normalize(eye))), 3.);
          gl_FragColor = vec4(vec3(.3, .82, 1.) * rim * strength, rim * strength);
          #include <colorspace_fragment>
        }`,
    }),
    { uniforms },
  )
  return new T.Mesh(new T.SphereGeometry(1, 32, 20), material)
}

function mount(parent: T.Object3D, name: ModelName, color: string, size: number, mirror = false) {
  // A plain volume holds the silhouette until the Blender model arrives.
  const shape = new Shapes()
  shape.ball(0, name.endsWith('Head') ? size * 0.6 : -size * 0.5, 0, size, size, size, color, 10)
  detail(parent, name, shape.finish(parent), { mirror })
}

// A curved field of cells between four clamps. It cools from cyan to red as it
// weakens, so its strength is readable without a bar.
function carriedShield(parent: T.Object3D) {
  const group = pivot(parent)
  mount(group, 'BulwarkShield', '#d9c8a5', 0.1)
  const uniforms = { power: { value: 1 }, flare: { value: 0 }, time: { value: 0 } }
  const material = Object.assign(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 at; varying vec3 n, eye;
        void main() {
          at = uv;
          vec4 p = modelViewMatrix * vec4(position, 1.);
          n = normalMatrix * normal; eye = -p.xyz;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec2 at; varying vec3 n, eye;
        uniform float power, flare, time;
        float hexEdge(vec2 p) {
          p = abs(p);
          return max(dot(p, vec2(.5, .8660254)), p.x);
        }
        void main() {
          vec2 q = (at - .5) * vec2(7., 10.);
          vec2 s = vec2(1., 1.7320508);
          vec4 cell = floor(vec4(q, q - vec2(.5, 1.)) / s.xyxy) + .5;
          vec4 h = vec4(q - cell.xy * s, q - (cell.zw + .5) * s);
          vec2 local = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw;
          float line = smoothstep(.40, .49, hexEdge(local));
          float rim = pow(1. - abs(dot(normalize(n), normalize(eye))), 2.);
          float oval = length((at - .5) * 2.);
          float mask = 1. - smoothstep(.93, 1., oval);
          float border = smoothstep(.82, .96, oval);
          vec3 hue = mix(vec3(1., .12, .06), vec3(.06, .85, 1.), smoothstep(.1, .75, power));
          float flicker = power < .3 ? .7 + .3 * sin(time * 40.) : 1.;
          float glow = .16 + line * .5 + border * .75 + rim * .35 + flare * (.5 + line);
          gl_FragColor = vec4(hue * (1. + flare) + line * .25, glow * mask * flicker);
          #include <colorspace_fragment>
        }`,
    }),
    { uniforms },
  )
  const panel = new T.PlaneGeometry(1.42, 2.15, 12, 16)
  const { position } = panel.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / 0.71,
      y = position.getY(i) / 1.075
    position.setZ(i, (x * x + y * y) * 0.2 - 0.14)
  }
  panel.computeVertexNormals()
  const field = new T.Mesh(panel, material)
  group.add(field)
  return { group, field, uniforms }
}

// Every heavy attack gathers light at the muzzle before it leaves.
function chargeGlow(parent: T.Object3D, color: string) {
  const mesh = new T.Mesh(
    new T.SphereGeometry(1, 14, 10),
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  mesh.visible = false
  parent.add(mesh)
  return mesh
}

function build(kind: Biped, yaw: number): Rig {
  const plan = builds[kind]
  const { name, color } = plan
  const group = new T.Group()
  const part = (parent: T.Object3D, joint: Joint, size: number, mirror = false) =>
    mount(parent, `${name}${joint}`, color, size, mirror)
  const body = pivot(group, 0, plan.hips)
  part(body, 'Body', plan.arm * 1.2)
  const head = pivot(body, 0, ...plan.head)
  head.scale.setScalar(plan.headScale)
  part(head, 'Head', plan.arm)
  const jaw = pivot(head, 0, ...plan.jaw)
  part(jaw, 'Jaw', plan.arm * 0.5)
  const lids = kind === 'squeaker' ? pivot(head) : undefined
  if (lids) mount(lids, 'SqueakerLids', color, 0.01)
  const limbs = [true, false].map((mirror) => {
    const arm = { first: pivot(body), second: pivot(body) }
    part(arm.first, 'Arm', plan.arm * 0.4, mirror)
    mount(arm.second, plan.forearms[mirror ? 0 : 1], color, plan.arm * 0.4, mirror)
    const leg = { first: pivot(group), second: pivot(group), foot: pivot(group) }
    leg.foot.rotation.order = 'YXZ'
    part(leg.first, 'Thigh', plan.leg * 0.4, mirror)
    part(leg.second, 'Shin', plan.leg * 0.4, mirror)
    part(leg.foot, 'Foot', plan.ankle, mirror)
    return { arm, leg }
  })
  const gun = pivot(body)
  if (plan.gun) mount(gun, plan.gun, '#2b2547', 0.1)
  const guard = kind === 'bulwark' ? carriedShield(body) : undefined
  const cape = kind === 'stalker' ? pivot(body, 0, 0.84, 0.2) : undefined
  if (cape) mount(cape, 'StalkerCape', '#5a1530', 0.1)
  const spark = chargeGlow(group, kind === 'stalker' ? '#ff4f9a' : '#7dff4a')
  let beam: Rig['beam']
  if (kind === 'stalker') {
    beam = new T.Mesh(
      new T.CylinderGeometry(1, 1, 1, 6, 1, true),
      new T.MeshBasicMaterial({
        color: '#ff3d6e',
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    beam.visible = false
  }
  let shield: Rig['shield']
  if (kind === 'alpha') {
    shield = shieldGlow()
    shield.scale.set(1.15, 1.6, 1.25)
    group.add(shield)
  }
  const { guard: rest } = poses[kind]
  return {
    group,
    body,
    head,
    jaw,
    lids,
    arms: limbs.map((side) => side.arm),
    legs: limbs.map((side) => side.leg),
    gun,
    shield,
    guard,
    cape,
    spark,
    beam,
    pose: {
      lean: still(rest.lean),
      drop: still(rest.drop),
      tilt: still(rest.tilt),
      jaw: still(rest.jaw),
      gun: still(rest.gun),
      blade: still(rest.blade),
      rightOut: still(rest.rightOut),
      rightUp: still(rest.rightUp),
      rightOn: still(rest.rightOn),
      leftOut: still(rest.leftOut),
      leftUp: still(rest.leftUp),
      leftOn: still(rest.leftOn),
    },
    pitch: still(),
    roll: still(),
    look: still(),
    phase: 0,
    stance: yaw,
    stepping: false,
    forward: 0,
    surge: 0,
    cool: 0,
    sinceHit: Infinity,
    fall: 0,
    sprawl: 1,
    start: { y: plan.hips, lean: 0 },
  }
}

const start = new T.Vector3()
const end = new T.Vector3()
const pole = new T.Vector3()
const footing = new T.Vector3()
const turn = new T.Quaternion()
const inverse = new T.Quaternion()
const euler = new T.Euler(0, 0, 0, 'YXZ')

function placeArm(rig: Rig, plan: Build, index: number, [out, up, on]: Hand, gunPitch: number) {
  const { body, arms, gun } = rig
  const side = index ? 1 : -1
  start.set(side * plan.shoulder[0], plan.shoulder[1], 0)
  // Shoulder and target in the group's upright space, then back into the torso.
  end.copy(start).applyQuaternion(body.quaternion).add(body.position)
  end.x += side * out * plan.arm
  end.y = Math.max(plan.ankle, end.y + up * plan.arm)
  end.z -= on * plan.arm
  inverse.copy(body.quaternion).invert()
  end.sub(body.position).applyQuaternion(inverse).sub(start)
  end.clampLength(plan.arm * 0.45, plan.arm * 1.97).add(start)
  pole.set(side * 0.9, -0.55, 0.6)
  bendLimb(arms[index].first, arms[index].second, start, end, pole, plan.arm, plan.arm)
  if (side < 0) return
  turn.setFromEuler(euler.set(gunPitch, 0, 0))
  gun.quaternion.copy(inverse).multiply(turn)
  pole.set(...plan.grip).applyQuaternion(gun.quaternion)
  gun.position.copy(end).sub(pole)
}

function placeLeg(rig: Rig, plan: Build, index: number, twist: number, target: T.Vector3) {
  const { first, second, foot } = rig.legs[index]
  const side = index ? 1 : -1
  start.set(side * plan.hip, 0, 0).applyAxisAngle(T.Object3D.DEFAULT_UP, twist)
  start.add(rig.body.position)
  target
    .sub(start)
    .clampLength(plan.leg * 0.35, plan.leg * 2.1)
    .add(start)
  foot.position.copy(target)
  pole.set(side * plan.bow, 0, -1).applyAxisAngle(T.Object3D.DEFAULT_UP, twist)
  bendLimb(first, second, start, foot.position, pole, plan.leg, plan.leg)
}

function headLevel(rig: Rig, look: number, tilt: number, steady: number) {
  // Predators keep a level head over a moving body.
  inverse.copy(rig.body.quaternion).invert()
  turn.setFromEuler(euler.set(tilt, look, 0))
  turn.premultiply(inverse)
  rig.head.quaternion.setFromEuler(euler.set(tilt, look, 0)).slerp(turn, steady)
}

// A mouth on legs gets a rig of its own. It only has to bounce, chew and scuttle.
type Critter = {
  group: T.Group
  body: T.Group
  jaw: T.Group
  tail: T.Group
  legs: T.Group[]
  phase: number
  fall: number
}
function critter(): Critter {
  const group = new T.Group()
  const color = '#e0507a'
  const body = pivot(group, 0, 0.46, 0.18)
  mount(body, 'NibblerBody', color, 0.4)
  const jaw = pivot(body, 0, 0.01, 0.16)
  mount(jaw, 'NibblerJaw', color, 0.3)
  const tail = pivot(body, 0, -0.02, 0.4)
  mount(tail, 'NibblerTail', color, 0.08)
  const legs = [
    [0.3, -0.1],
    [-0.3, -0.1],
    [0.28, 0.42],
    [-0.28, 0.42],
  ].map(([x, z]) => {
    const leg = pivot(group, x, 0.36, z)
    mount(leg, 'NibblerLeg', color, 0.1, x < 0)
    return leg
  })
  return { group, body, jaw, tail, legs, phase: 0, fall: 0 }
}

const sightRange = 78

export class AlienView {
  private rigs = new Map<number, Rig>()
  private critters = new Map<number, Critter>()
  constructor(private scene: T.Scene) {}

  /** Build everything while the arena loads, never in the middle of a fight. */
  prepare(players: readonly Pilot[]) {
    for (const p of players) {
      if (p.alien?.kind === 'nibbler') this.critter(p)
      else if (p.alien) this.rig(p, p.alien.kind)
    }
  }
  private rig(p: Pilot, kind: Biped) {
    let rig = this.rigs.get(p.id)
    if (!rig) {
      this.rigs.set(p.id, (rig = build(kind, p.yaw)))
      this.scene.add(rig.group)
      if (rig.beam) this.scene.add(rig.beam)
    }
    return rig
  }
  private critter(p: Pilot) {
    let rig = this.critters.get(p.id)
    if (!rig) {
      this.critters.set(p.id, (rig = critter()))
      this.scene.add(rig.group)
    }
    return rig
  }

  draw(p: Pilot, alien: Alien, dt: number, time: number, calm: boolean, viewer: T.Vector3) {
    const far = Math.hypot(p.p.x - viewer.x, p.p.z - viewer.z) > sightRange
    if (alien.kind === 'nibbler') {
      const rig = this.critter(p)
      rig.group.visible = !far
      if (!far) this.scuttle(rig, p, alien, dt, time)
      return
    }
    const rig = this.rig(p, alien.kind)
    rig.group.visible = !far
    if (rig.beam) rig.beam.visible = false
    if (far) return
    const plan = builds[alien.kind]
    rig.group.position.set(p.p.x, p.p.y, p.p.z)
    rig.group.rotation.set(0, -p.yaw, 0)
    if (p.dead) {
      rig.spark.visible = false
      if (rig.guard) rig.guard.field.visible = false
      this.collapse(rig, plan, p, dt)
      return
    }
    rig.fall = 0
    rig.gun.visible = true
    this.live(rig, plan, p, { ...alien, kind: alien.kind }, dt, time, calm)
    this.accessories(rig, plan, p, alien, time)
    if (rig.shield) {
      const flash =
        p.shield > 0
          ? Math.max(0, 1 - p.sinceHit / 0.3) * 0.34
          : p.broken * (0.3 + 0.2 * Math.sin(time * 70))
      rig.shield.position.y = rig.body.position.y + 0.25
      rig.shield.visible = flash > 0.01
      rig.shield.material.uniforms.strength.value = flash * 2.4
    }
  }

  private accessories(rig: Rig, plan: Build, p: Pilot, alien: Alien, time: number) {
    const { guard, cape, spark, beam, arms, body, gun, group } = rig
    // Hold shield and cape upright against the torso's lean.
    inverse.copy(body.quaternion).invert()
    if (guard) {
      const wrist = arms[0].second
      guard.group.position
        .set(0, -plan.arm, 0)
        .applyQuaternion(wrist.quaternion)
        .add(wrist.position)
      turn.setFromEuler(euler.set(alien.stun > 0 ? 0.9 : 0.06, alien.stun > 0 ? 0.8 : -0.1, 0))
      guard.group.quaternion.copy(inverse).multiply(turn)
      const { power, flare, time: clock } = guard.uniforms
      power.value = alien.plate / alien.plateMax
      flare.value = Math.max(0, 1 - alien.plateHit / 0.25)
      clock.value = time
      guard.field.visible = alien.plate > 0
    }
    if (cape) {
      const speed = Math.hypot(p.v.x, p.v.z)
      const swing = Math.min(1.1, speed * 0.07 + Math.max(0, -p.v.y) * 0.05)
      turn.setFromEuler(euler.set(swing + Math.sin(time * 2.3 + p.id) * 0.05, 0, 0))
      cape.quaternion.copy(inverse).multiply(turn)
    }
    const charging = alien.heat > 0.02 && alien.kind !== 'squeaker'
    const lit = alien.action === 'martyr'
    spark.visible = charging || lit
    if (spark.visible) {
      const heavy = alien.kind === 'crusher'
      // Crusher shells leave the arm itself. Everyone else fires from the gun.
      const from = heavy ? arms[1].second : gun
      pole.set(0, heavy ? -0.95 : 0.05, heavy ? 0 : alien.kind === 'stalker' ? -1.5 : -0.5)
      if (lit) pole.set(0, 0.25, 0)
      pole.applyQuaternion(from.quaternion).add(from.position)
      spark.position.copy(pole).applyQuaternion(body.quaternion).add(body.position)
      const size = (heavy ? 0.5 : 0.2) * (0.35 + alien.heat) * (1 + Math.sin(time * 45) * 0.12)
      spark.scale.setScalar(
        lit ? 0.16 + 0.12 * Math.abs(Math.sin(time * (8 + alien.heat * 30))) : size,
      )
      spark.material.color.set(
        lit ? '#ff7a2a' : heavy || alien.kind === 'bulwark' ? '#7dff4a' : '#ff4f9a',
      )
    }
    if (!beam || !alien.beam) return
    group.updateMatrixWorld()
    start.set(0, 0.02, -1.5).applyMatrix4(gun.matrixWorld)
    end.set(alien.beam.x, alien.beam.y, alien.beam.z)
    pole.subVectors(end, start)
    const length = pole.length()
    beam.visible = length > 0.5
    beam.position.copy(start).addScaledVector(pole, 0.5)
    beam.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, pole.normalize())
    // Thin while it hunts. Thick and steady once it has chosen.
    const locked = alien.heat >= 1
    beam.scale.set(locked ? 0.035 : 0.014, length, locked ? 0.035 : 0.014)
    beam.material.opacity = locked ? 1 : 0.35 + alien.heat * 0.35
  }

  private scuttle(rig: Critter, p: Pilot, alien: Alien, dt: number, time: number) {
    const { group, body, jaw, tail, legs } = rig
    group.position.set(p.p.x, p.p.y, p.p.z)
    group.rotation.set(0, -p.yaw, 0)
    if (p.dead) {
      // Pop. One quick swell and it is gone.
      rig.fall += dt
      const swell = Math.min(1, rig.fall / 0.12)
      group.scale.setScalar(1 + swell * 0.5)
      group.visible = rig.fall < 0.12
      return
    }
    rig.fall = 0
    group.scale.setScalar(1)
    const speed = Math.hypot(p.v.x, p.v.z)
    const pace = Math.min(1, speed / 2)
    const asleep = alien.action === 'sleep'
    const flying = alien.action === 'leap'
    rig.phase += dt * (speed * 2.6 + 0.001)
    const beat = rig.phase
    const breath = Math.sin(time * (asleep ? 1.8 : 5) + p.id * 1.7)
    body.position.y =
      0.46 - (asleep ? 0.16 : 0) + Math.abs(Math.sin(beat)) * 0.14 * pace + breath * 0.015
    body.rotation.set(
      flying ? 0.55 : Math.cos(beat * 2) * 0.1 * pace - (asleep ? 0.12 : 0),
      0,
      Math.sin(beat) * 0.16 * pace,
    )
    const chew = alien.action === 'swarm' ? 0.35 + Math.abs(Math.sin(time * 11 + p.id)) * 0.4 : 0.06
    jaw.rotation.x = -(flying ? 1.15 : alien.action === 'startle' ? 0.6 : asleep ? 0.02 : chew)
    tail.rotation.set(0, Math.sin(time * (asleep ? 1 : 9) + p.id) * 0.5, 0)
    for (const [index, leg] of legs.entries()) {
      const side = index % 3 === 0 ? 0 : Math.PI
      const swing = flying ? (index < 2 ? 1.1 : -1.1) : Math.sin(beat + side) * 0.8 * pace
      leg.rotation.x = swing + (asleep ? (index < 2 ? 0.9 : -0.9) : 0)
    }
  }

  private react(rig: Rig, p: Pilot, small: boolean) {
    // A hit shoves the torso. The springs turn that into a stagger and recovery.
    if (p.sinceHit < rig.sinceHit) {
      const force = p.shield > 0 ? 2.2 : small ? 6 : 4.5
      const side = Math.sin(p.life * 12.9 + p.shield * 7.1) < 0 ? -1 : 1
      rig.pitch.rate += force
      rig.roll.rate += force * 0.8 * side
      rig.pose.leftOut.rate += force * 1.5
    }
    if (p.cool > rig.cool + 0.02 && !p.meleeTime) {
      rig.pose.rightOn.rate -= small ? 11 : 7
      rig.pose.gun.rate += small ? 9 : 4
      rig.pitch.rate += small ? 1.4 : 0.6
    }
    rig.sinceHit = p.sinceHit
    rig.cool = p.cool
  }

  private live(
    rig: Rig,
    plan: Build,
    p: Pilot,
    alien: Alien & { kind: Biped },
    dt: number,
    time: number,
    calm: boolean,
  ) {
    const { body, head, jaw, lids } = rig
    const small = alien.kind === 'squeaker'
    const soldier = small || alien.kind === 'alpha'
    const { action, held } = alien
    const speed = Math.hypot(p.v.x, p.v.z)
    const travel = speed > 0.3 ? wrap(Math.atan2(p.v.x, -p.v.z) - p.yaw) : 0
    const diving = p.dash > 1.75
    const roaring =
      !small && (action === 'startle' || action === 'taunt' || (action === 'charge' && held < 0.55))
    let stance: Stance = action
    if (diving) stance = 'dive'
    // Sink first, then explode upwards. The wind-up is what sells the roar.
    else if (roaring) stance = held < 0.17 ? 'coil' : 'startle'
    else if (action === 'throw' && held > 0.4) stance = 'release'
    else if (action === 'peek') stance = 'fight'
    else if (soldier && action === 'fight' && (small ? speed < 0.8 : p.crouched)) stance = 'low'
    this.react(rig, p, small)

    const forward = Math.cos(travel) * speed
    rig.surge += ((forward - rig.forward) / Math.max(dt, 1 / 240) - rig.surge) * unit(dt * 9)
    rig.forward = forward
    const book = poses[alien.kind]
    // Anything without a pose of its own borrows the closest useful one.
    const calmly = action === 'guard' || action === 'search'
    const target = book[stance] ?? (calmly ? book.guard : book.fight)
    for (const key of channels) {
      const quick: [number, number] =
        key === 'jaw' || roaring || diving || action === 'throw'
          ? [plan.spring[0] * 1.9, 0.62]
          : plan.spring
      settle(rig.pose[key], target[key], quick, dt)
    }
    const at = (key: Channel) => rig.pose[key].at
    const pace = unit(speed / 1.2)
    const effort = speed / plan.cruise

    // Legs. They face the way the body is going, up to a comfortable twist.
    // Standing still, they stay put until the torso has wound up, then step.
    const backwards = Math.abs(travel) > 1.75
    const along = backwards ? wrap(travel + Math.PI) : travel
    const aimed = p.yaw + T.MathUtils.clamp(along * 0.7, -0.95, 0.95) * pace
    const lag = wrap(aimed - rig.stance)
    if (Math.abs(lag) > 0.6) rig.stepping = true
    if (Math.abs(lag) < 0.05) rig.stepping = false
    if (pace > 0.3 || rig.stepping) rig.stance += lag * (1 - Math.exp(-dt * (pace > 0.3 ? 11 : 7)))
    const twist = -T.MathUtils.clamp(wrap(rig.stance - p.yaw), -1.2, 1.2)

    const amplitude = plan.stride * Math.min(1.15, 0.45 + effort * 0.6)
    const duty = mix(0.62, 0.42, unit(effort - 0.3))
    const shuffle = rig.stepping && pace < 0.3 ? 1 : 0
    rig.phase += (speed * dt * duty) / (2 * amplitude) + shuffle * dt * 1.7
    const active = Math.max(pace, shuffle)
    const beat = rig.phase * 2 * Math.PI
    const bounce = -Math.cos(beat * 2) * plan.bounce * active * Math.min(1.3, 0.5 + effort)
    const sway = Math.sin(beat - 0.5) * active

    // Torso. Lean into acceleration, pitch over the brakes and breathe at rest.
    const panic = action === 'flee' || action === 'martyr' ? 1 : 0
    const breath = Math.sin(time * (action === 'sleep' ? 1.7 : small ? 4.2 : 2.6) + p.id)
    const shiver =
      !calm && (action === 'cower' || (roaring && held > 0.2)) ? Math.sin(time * 50) : 0
    const leap = diving ? Math.sin(unit((2.2 - p.dash) / 0.45) * Math.PI) : 0
    const hop = small && action === 'startle' ? Math.max(0, Math.sin(held * 9)) * 0.42 : 0
    const push = T.MathUtils.clamp(rig.surge * 0.016, -0.3, 0.3)
    const pitch = settle(rig.pitch, 0, [plan.spring[0], 0.4], dt)
    const tip = settle(rig.roll, 0, [plan.spring[0], 0.4], dt)
    const swipe =
      small || alien.kind === 'stalker' || !p.meleeTime ? 0 : unit((0.82 - p.meleeTime) / 0.34)
    const lean = at('lean') + push + (panic ? 0.1 * Math.sin(beat * 2) : 0)
    body.position.set(
      Math.cos(twist) * sway * plan.waddle * 0.4,
      Math.max(
        plan.ankle + plan.leg * 0.55,
        plan.hips - at('drop') * plan.leg * 1.25 + bounce + breath * 0.012,
      ) +
        hop +
        leap * 0.45,
      0,
    )
    body.quaternion.setFromEuler(
      euler.set(
        -lean + pitch * 0.12,
        at('blade') +
          twist * 0.35 -
          Math.sin(beat) * active * 0.14 -
          Math.sin(swipe * Math.PI) * 0.9,
        -sway * plan.waddle * (1 + panic * 0.7) +
          tip * 0.1 +
          shiver * 0.025 -
          Math.sin(travel) * (leap * 0.9 + pace * 0.09),
      ),
    )

    // Heads dart between points of interest, then hold.
    const idle = action === 'guard' || action === 'search'
    const glance = Math.sin(Math.floor(time * 0.7 + p.id * 0.37) * 78.2 + p.id * 9.1)
    const look = settle(rig.look, idle ? glance * 0.95 : 0, [3.4, 0.7], dt)
    const aiming = action === 'fight' || action === 'suppress' || action === 'aim' ? p.pitch : 0
    const chatter = alien.barkAge < 0.9 ? Math.abs(Math.sin(alien.barkAge * 17)) * 0.35 : 0
    const gape = T.MathUtils.clamp(at('jaw') + chatter + breath * panic * 0.06, 0, 0.95)
    headLevel(
      rig,
      look + shiver * 0.04,
      at('tilt') + aiming * 0.8 + gape * (small ? 0.5 : 0.25),
      0.85,
    )
    // Rear the skull back as the mouth opens, or the chest armour hides the scream.
    head.position.y = plan.head[0] + gape * (small ? 0.17 : 0.06)
    jaw.rotation.x = -gape
    if (lids) lids.visible = action === 'sleep' || (time * 0.31 + p.id * 0.37) % 1 < 0.035

    for (const index of [0, 1]) {
      const side = index ? 1 : -1
      const armed =
        side > 0 &&
        (stance === 'fight' ||
          stance === 'low' ||
          stance === 'aim' ||
          stance === 'suppress' ||
          stance === 'search')
      const loose = armed ? 0.12 : 0.55
      const flail = panic * Math.sin(time * 17 + index * 2.4 + p.id)
      const hand: Hand =
        side > 0
          ? [at('rightOut'), at('rightUp') + p.pitch * (armed ? 1.7 : 0), at('rightOn')]
          : [at('leftOut'), at('leftUp'), at('leftOn')]
      hand[0] += flail * 0.85
      hand[1] += flail * side * 0.35 + breath * 0.02
      // Arms swing against the legs unless they are busy with a weapon.
      hand[2] += Math.sin(beat) * side * active * loose + flail * 0.25
      if (swipe && side < 0) {
        const cut = smooth((swipe - 0.3) / 0.45)
        hand[0] = mix(1.5, -1.1, cut)
        hand[1] = mix(0.7, -0.5, cut)
        hand[2] = mix(0.1, 1.5, Math.sin(cut * Math.PI * 0.6))
      }
      placeArm(rig, plan, index, hand, at('gun') + (armed ? p.pitch : 0))

      // A foot is planted for part of the stride and moves back exactly as fast
      // as the body moves forward. The rest is a quick, high recovery.
      const cycle = (((rig.phase + index * 0.5) % 1) + 1) % 1
      const swing = unit((cycle - duty) / (1 - duty))
      const reach = cycle < duty ? 1 - (2 * cycle) / duty : -1 + 2 * smooth(swing)
      const lift =
        Math.sin(swing * Math.PI) * plan.step * active * Math.min(1.25, 0.55 + effort * 0.6)
      const stride = reach * amplitude * pace
      const planted = 1 - pace
      const ground = twist - travel
      end.set(
        side * plan.hip * plan.wide * mix(1, 0.8, unit(effort - 0.5)),
        0,
        -side * plan.stagger * plan.leg * planted * (stance === 'guard' ? 0.4 : 1),
      )
      end.applyAxisAngle(T.Object3D.DEFAULT_UP, twist)
      end.x += Math.sin(travel) * stride + body.position.x * 0.3
      end.z -= Math.cos(travel) * stride
      end.y = plan.ankle + lift + hop + leap * 0.5
      footing.copy(end)
      rig.legs[index].foot.rotation.set(
        -Math.sin(swing * Math.PI) * 0.75 * active * Math.cos(ground) - leap * 0.5,
        twist - side * plan.toes,
        0,
      )
      placeLeg(rig, plan, index, twist, footing)
    }
  }

  // Knees go first, then the torso, then the arms slap down. Runners pitch
  // onto their faces. Anything standing is as likely to fold over backwards.
  private collapse(rig: Rig, plan: Build, p: Pilot, dt: number) {
    const { body, jaw, lids, shield, gun } = rig
    if (!rig.fall) {
      euler.setFromQuaternion(body.quaternion)
      rig.start = { y: body.position.y, lean: euler.x }
      rig.sprawl = plan.name === 'Squeaker' || rig.forward > 2.5 ? 1 : -1
    }
    rig.fall += dt
    const buckle = smooth(rig.fall / 0.26)
    const topple = unit((rig.fall - 0.12) / 0.42) ** 2
    const rest = unit((rig.fall - 0.54) / 0.35)
    const bump = Math.sin(rest * Math.PI) * 0.09 * plan.arm * (rig.fall > 0.54 ? 2 : 0)
    const { sprawl } = rig
    const roll = (p.id % 2 ? 1 : -1) * 0.22 * topple
    const kneel = mix(rig.start.y, plan.ankle + plan.leg * 0.7, buckle)
    body.position.set(0, mix(kneel, plan.girth, topple) + bump, 0)
    body.quaternion.setFromEuler(
      euler.set(mix(rig.start.lean, sprawl > 0 ? -1.5 : 1.42, topple), roll * 1.4, roll),
    )
    headLevel(rig, roll * 2.5, sprawl > 0 ? 0.35 * topple : -0.25 * topple, 0.15)
    jaw.rotation.x = -0.5 * topple
    if (lids) lids.visible = rig.fall > 0.3
    if (shield) shield.visible = false
    gun.visible = false
    for (const index of [0, 1]) {
      const side = index ? 1 : -1
      const limp = 1 - topple
      placeArm(
        rig,
        plan,
        index,
        [
          mix(0.9, 1.25, topple),
          0.7 * limp - 1.4 * topple,
          sprawl * mix(0.2, 1.1 + index * 0.4, topple),
        ],
        0,
      )
      end.set(
        side * plan.hip * mix(plan.wide, 1.9, topple),
        plan.ankle,
        sprawl * plan.leg * mix(0.3, 1.6 - index * 0.35, topple),
      )
      rig.legs[index].foot.rotation.set(sprawl * -1.1 * topple, -side * 0.7, 0)
      placeLeg(rig, plan, index, 0, footing.copy(end))
    }
  }
}
