import * as T from 'three'
import { detail, type ModelName } from '../detail'
import { pivot } from '../sculpt'
import { Shapes } from '../shapes'
import type { Biped } from './alien'
import { carriedShield, chargeGlow, eyeGlow, shieldGlow, sightBeam } from './alienGlow'
import { anatomy, type Build } from './anatomy'
import { Feet } from './gait'
import { still, type Sprung } from './spring'
import { gaits, stanceOf, type Channel, type Pose } from './stances'
import { Tail } from './tail'

type Limb = { first: T.Group; second: T.Group }
type Leg = Limb & { hock: T.Group | undefined; foot: T.Group }
export type Rig = {
  plan: Build
  group: T.Group
  /** Everything below the root. It turns over in rolls, trips and deaths. */
  frame: T.Group
  hips: T.Group
  body: T.Group
  neck: T.Group | undefined
  head: T.Group
  jaw: T.Group
  lids: T.Group | undefined
  sac: T.Group | undefined
  frills: T.Group[]
  tanks: T.Group | undefined
  tail: Tail | undefined
  arms: Limb[]
  legs: Leg[]
  gun: T.Group
  shield: ReturnType<typeof shieldGlow> | undefined
  guard: (ReturnType<typeof carriedShield> & { group: T.Group }) | undefined
  cape: T.Group | undefined
  spark: ReturnType<typeof chargeGlow>
  beam: ReturnType<typeof sightBeam> | undefined
  feet: Feet
  pose: Record<Channel, Sprung>
  target: Pose
  /** Reactions on top of the pose: hits, recoil, footfalls and loose gear. */
  pitch: Sprung
  roll: Sprung
  twist: Sprung
  bob: Sprung
  squash: Sprung
  rattle: Sprung
  look: Sprung
  heading: number
  velocity: T.Vector3
  surge: T.Vector3
  cool: number
  wounds: number
  /** Raising its fists for a ground pound. */
  winding: boolean
  hurt: number
  dive: { x: number; z: number; age: number }
  fall: number
  /** Already gone to pieces. */
  burst: boolean
  knock: { x: number; z: number; force: number }
}

export function mount(
  parent: T.Object3D,
  name: ModelName,
  color: string,
  size: number,
  mirror = false,
  tint?: string,
) {
  // A plain volume holds the silhouette until the Blender model arrives.
  const shape = new Shapes()
  shape.ball(0, name.endsWith('Head') ? size * 0.6 : -size * 0.5, 0, size, size, size, color, 10)
  detail(parent, name, shape.finish(parent), { mirror, tint })
}

// SAFETY: every channel is written by the loop over the same record.
const sprung = (pose: Pose) =>
  Object.fromEntries(Object.entries(pose).map(([key, at]) => [key, still(at)])) as Record<
    Channel,
    Sprung
  >

export function buildRig(kind: Biped, at: T.Vector3, yaw: number, scale = 1): Rig {
  const plan = anatomy[kind]
  const { name, color, arm, leg } = plan
  const group = new T.Group()
  const frame = pivot(group)
  const part = (parent: T.Object3D, joint: string, size: number, mirror = false) =>
    // SAFETY: `detail` throws at load time for a part the asset does not have.
    mount(parent, `${name}${joint}` as ModelName, color, size, mirror, plan.tint)
  const hips = pivot(frame, 0, plan.hips)
  const body = pivot(frame, 0, plan.hips)
  part(body, 'Body', arm * 1.2)
  const head = pivot(body, 0, ...plan.head)
  head.scale.setScalar(plan.headScale)
  part(head, 'Head', arm)
  const jaw = pivot(head, 0, ...plan.jaw)
  part(jaw, 'Jaw', arm * 0.5)
  const sac = plan.sac && pivot(plan.neck ? body : jaw, 0, ...plan.sac)
  if (sac) part(sac, 'Sac', arm * 0.3)

  let neck: T.Group | undefined, lids: T.Group | undefined, tanks: T.Group | undefined
  const frills: T.Group[] = []
  if (plan.neck) {
    part(hips, 'Hips', arm * 0.8)
    neck = pivot(body)
    part(neck, 'Neck', arm * 0.5)
    for (const mirror of [true, false]) {
      const frill = pivot(head, mirror ? -0.16 : 0.16, 0.17)
      part(frill, 'Frill', 0.05, mirror)
      frills.push(frill)
    }
  }
  if (kind === 'squeaker') {
    lids = pivot(head)
    part(lids, 'Lids', 0.01)
    tanks = pivot(body, 0, 0.42, 0.44)
    part(tanks, 'Tanks', arm * 0.8)
  }
  if (kind === 'infected') {
    eyeGlow(head)
    // The one that is really in charge, holding on to the back of the head.
    const rider = pivot(body, 0, 0.78, 0.62)
    rider.rotation.x = -0.7
    rider.scale.setScalar(0.85)
    mount(rider, 'NibblerBody', '#e0507a', 0.3)
    mount(pivot(rider, 0, 0.01, 0.16), 'NibblerJaw', '#e0507a', 0.2)
    mount(pivot(rider, 0, -0.02, 0.4), 'NibblerTail', '#e0507a', 0.08)
  }
  const limbs = [true, false].map((mirror) => {
    const upper = { first: pivot(body), second: pivot(body) }
    part(upper.first, 'Arm', arm * 0.4, mirror)
    mount(upper.second, plan.forearms[mirror ? 0 : 1], color, arm * 0.4, mirror, plan.tint)
    const lower = {
      first: pivot(frame),
      second: pivot(frame),
      hock: plan.hock && pivot(frame),
      foot: pivot(frame),
    }
    lower.foot.rotation.order = 'YXZ'
    part(lower.first, 'Thigh', leg * 0.4, mirror)
    part(lower.second, 'Shin', leg * 0.4, mirror)
    if (lower.hock) part(lower.hock, 'Hock', leg * 0.3, mirror)
    part(lower.foot, 'Foot', plan.ankle, mirror)
    return { upper, lower }
  })
  const gun = pivot(body)
  if (plan.gun) mount(gun, plan.gun, '#2b2547', 0.1)
  let guard: Rig['guard'], cape: T.Group | undefined, shield: Rig['shield']
  if (kind === 'bulwark') {
    const holder = pivot(body)
    mount(holder, 'BulwarkShield', '#d9c8a5', 0.1)
    guard = { group: holder, ...carriedShield(holder) }
  } else if (kind === 'stalker') {
    cape = pivot(body, 0, 0.84, 0.2)
    mount(cape, 'StalkerCape', '#5a1530', 0.1)
  } else if (kind === 'alpha') {
    shield = shieldGlow()
    shield.scale.set(1.15, 1.6, 1.25)
    group.add(shield)
  }
  let tail: Tail | undefined
  if (plan.tail) {
    const { links, taper } = plan.tail
    const chain = Array.from({ length: links }, (_, i) => {
      const link = pivot(frame)
      link.scale.setScalar(taper ** i)
      part(link, i === links - 1 ? 'TailTip' : 'Tail', arm * 0.4)
      return link
    })
    tail = new Tail(chain, { ...plan.tail, length: plan.tail.length * scale })
  }
  const target = { ...stanceOf(kind, 'guard') }
  return {
    plan,
    group,
    frame,
    hips,
    body,
    neck,
    head,
    jaw,
    lids,
    sac,
    frills,
    tanks,
    tail,
    arms: limbs.map((side) => side.upper),
    legs: limbs.map((side) => side.lower),
    gun,
    shield,
    guard,
    cape,
    spark: chargeGlow(frame, kind === 'stalker' ? '#ff4f9a' : '#7dff4a'),
    beam: kind === 'stalker' ? sightBeam() : undefined,
    feet: new Feet({
      p: at,
      v: new T.Vector3(),
      yaw,
      width: plan.width,
      split: plan.split * target.split * plan.leg,
      gait: gaits.prowl,
    }),
    pose: sprung(target),
    target,
    pitch: still(),
    roll: still(),
    twist: still(),
    bob: still(),
    squash: still(),
    rattle: still(),
    look: still(),
    heading: yaw,
    velocity: new T.Vector3(),
    surge: new T.Vector3(),
    cool: 0,
    wounds: 0,
    winding: false,
    hurt: Infinity,
    dive: { x: 0, z: 0, age: Infinity },
    fall: 0,
    burst: false,
    knock: { x: 0, z: 1, force: 0 },
  }
}
