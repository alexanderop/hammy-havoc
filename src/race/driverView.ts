import * as T from 'three'
import type { Character } from './characters'
import { crabPilot } from './crabPilot'
import { ranger } from '../ranger'
import { bendLimb } from '../limb'
import { hipSocket, rangerFit, torsoBase } from '../rangerFit'
import { pivot } from '../sculpt'
import { Shapes } from '../shapes'
import { trickPhase } from './motion'
import { itemProp } from './itemView'
import type { Driver, Power } from './simulation'

function steeringWheel(root: T.Group) {
  const rim = pivot(root)
  const s = new Shapes()
  s.piece(new T.TorusGeometry(0.37, 0.055, 8, 24), 0, 0, 0, '#15152b')
  s.box(0, 0, 0, 0.74, 0.082, 0.08, '#59647f')
  s.box(0, -0.17, 0, 0.08, 0.32, 0.08, '#59647f')
  s.box(0, 0.37, 0, 0.074, 0.115, 0.115, '#ffe040')
  s.ball(0, 0, 0, 0.14, 0.12, 0.099, '#ff9420')
  s.finish(rim)
  return rim
}

export type Reaction = {
  garage: boolean
  rival: number
  rear: boolean
  place: number
  coast: number
}

function seatedRanger(root: T.Group, torso: T.Group, head: T.Group, skin: number) {
  const pilot = ranger(root, torso, head, 1, skin, -1)
  for (const limb of pilot.legs)
    limb.thigh.visible = limb.shin.visible = limb.foot.visible = limb.hip.visible = false
  pilot.pelvis.visible = pilot.pack.visible = false
  if (pilot.cape) pilot.cape.mesh.visible = false
  function animate(car: Driver, time: number, landing: number) {
    pilot.ornament(time, true, 0, car.name)
    if (pilot.topper?.design === 'Propeller') pilot.topper.mount.rotation.y = time * 10 + car.d
    for (const [i, ear] of pilot.ears.entries())
      ear.rotation.z = (i ? 1 : -1) * (0.055 * Math.sin(time * 6) + landing * 0.26)
  }
  return { sleeves: pilot.sleeves, animate }
}

export function driverView(body: T.Group, skin: number, character: Character) {
  const root = pivot(body, 0, 0.955, 0.13)
  root.scale.setScalar(1.23)
  const torso = pivot(root, 0, -hipSocket)
  const head = pivot(torso, 0, rangerFit.helmet - torsoBase)
  head.scale.setScalar(1.03)
  const pilot =
    character === 'ranger'
      ? seatedRanger(root, torso, head, skin)
      : crabPilot(torso, head, character)
  const rim = steeringWheel(root)
  const props = new Map<Power, T.Mesh>()
  const handProp = pivot(pilot.sleeves[0].hand)
  const grip = new T.Vector3(),
    gesture = new T.Vector3(),
    pole = new T.Vector3(),
    inverse = new T.Quaternion()
  let previous: Driver['power'] = '',
    hadReserve = false,
    raise = 0,
    toss = 0,
    glance = 0,
    previewTime = 0,
    reveal = 0
  return (
    car: Driver,
    time: number,
    dt: number,
    lean: number,
    drive: number,
    landing: number,
    { garage, rival, rear, place, coast }: Reaction,
  ) => {
    const held = car.power
    const promoted = hadReserve && !car.reserve && !!held
    hadReserve = !!car.reserve
    if (held !== previous || promoted) {
      if (previous) {
        const mesh = props.get(previous)
        if (mesh) mesh.visible = false
      }
      if (held) {
        let mesh = props.get(held)
        if (!mesh) {
          mesh = itemProp(held)
          handProp.add(mesh)
          props.set(held, mesh)
        }
        mesh.visible = true
        reveal = 1
      } else if (!car.finish && car.d > 0) toss = 1
      previous = held
    }
    if (car.d < 0 && !car.speed) raise = toss = reveal = 0
    const show = Math.sin(Math.PI * reveal)
    const throwArm = Math.sin(Math.PI * toss)
    reveal = Math.max(0, reveal - dt * 2.15)
    toss = Math.max(0, toss - dt * 3.6)
    raise += ((held || toss ? 1 : 0) - raise) * (1 - Math.exp(-dt * 17))
    const salute = T.MathUtils.smoothstep(coast, 0.28, 1.04)
    const wave = Math.sin(coast * 7.6)
    const cheer = car.trick
      ? Math.sin(Math.PI * trickPhase(car))
      : place === 1
        ? salute * (0.89 + 0.11 * wave)
        : 0
    const podium = place === 2 || place === 3
    const nod = place > 3 ? salute * (0.28 + 0.14 * Math.sin(coast * 4.4)) : 0
    const tuck = car.boost ? 0.14 : car.launch && !car.speed ? 0.22 : 0
    const bob = Math.sin(time * 3 + car.id) * 0.024
    previewTime = garage ? previewTime + dt : 0
    const greeting = garage
      ? T.MathUtils.smoothstep(previewTime, 0, 0.34) *
        (1 - T.MathUtils.smoothstep(previewTime, 1.22, 1.55))
      : 0
    const look = garage
      ? 0.34 + 0.08 * Math.sin(time * 2)
      : car.stun || car.air
        ? 0
        : rear
          ? 1.52
          : car.drift
            ? 0
            : rival
    glance += (look - glance) * (1 - Math.exp(-dt * 8))
    const jolt = car.stun * Math.sin(car.stun * 14)
    // Pivot the suit around the seat. The wheel stays on the chassis as the shoulders move.
    root.rotation.set(
      -0.1 - drive * 0.14 - tuck + landing * 0.12 + jolt * 0.23 + cheer * 0.16 - nod * 0.38,
      -lean * 0.16 + 0.17 * raise - glance * 0.21,
      -lean * 0.41 + jolt * 0.18,
      'YXZ',
    )
    torso.position.y = -hipSocket + bob - landing * 0.09 + show * 0.055 + cheer * 0.18
    head.rotation.set(
      0.08 + drive * 0.08 + tuck * 0.6 - 0.19 * show - 0.16 * cheer - nod,
      -lean * 0.45 +
        0.43 * show -
        glance * 0.85 +
        salute * (place > 3 ? Math.sin(coast * 2.7) * 0.34 : -0.37),
      -lean * 0.15 - 0.13 * show + 0.12 * glance,
    )
    if (garage) {
      head.rotation.x += 0.1
      head.rotation.z += greeting * (character === 'zombie' ? -0.32 : 0.11)
    }
    pilot.animate(car, time, landing)
    rim.rotation.set(-0.46, 0, -car.steer * 0.7, 'XYZ')
    // Convert grips from the seat's unrotated frame into the driver's torso frame.
    inverse.copy(root.quaternion).invert()
    rim.position.set(0, character === 'ranger' ? 0.58 : 0.415, -0.685).applyQuaternion(inverse)
    rim.quaternion.premultiply(inverse)
    for (const [i, arm] of pilot.sleeves.entries()) {
      const k = i ? 1 : -1
      grip
        .set(k * 0.37, 0, 0)
        .applyQuaternion(rim.quaternion)
        .add(rim.position)
        .sub(torso.position)
      if (!i)
        grip.lerp(
          gesture.set(
            -1.04 + throwArm * 0.27,
            1.66 + 0.26 * show + 0.17 * throwArm,
            0.15 + 0.44 * throwArm,
          ),
          raise,
        )
      if (!held || i) {
        const spread = car.trickSide ? 1.18 : 0.73
        grip.lerp(gesture.set(k * spread, 2.03 + 0.17 * Math.sin(time * 11 + i), -0.09), cheer)
      }
      if (podium && i) {
        grip.lerp(gesture.set(0.87 + wave * 0.26, 1.94 + wave * 0.062, -0.18), salute)
      }
      const hello = i && greeting ? Math.sin(previewTime * (character === 'crab' ? 16 : 11)) : 0
      if (i && greeting) {
        grip.lerp(gesture.set(0.92 + 0.09 * hello, 1.91 + 0.056 * hello, -0.28), greeting)
      }
      arm.hand.position.copy(grip)
      arm.hand.rotation.set(0, 0, k * 0.21 - hello * greeting * 0.56)
      bendLimb(
        arm.upper,
        arm.lower,
        arm.shoulder.position,
        grip,
        pole.set(k * 0.68, -1, 0.42),
        rangerFit.armLink,
        0.335,
      )
    }
    handProp.position.set(-0.05, held === 'Banana' ? 0.11 : 0.43 + show * 0.13, 0)
    handProp.rotation.set(0.12, 0.42 * Math.sin(time * 4) + show * 2 * Math.PI, 0.22)
    handProp.scale.setScalar(raise * (1 + 0.5 * show))
  }
}
