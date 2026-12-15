import * as T from 'three'
import type { hamster } from './hamster'
import { rangerFit, torsoBase } from './rangerFit'
import type { novaMotion } from './novaMotion'
import { pipMotion, type bashMotion } from './gearMotion'
import { bash, gear } from './equipment'
import { fireflyMotion } from './fireflyMotion'
import type { Motion } from './motion'
import type { Pilot } from './arena'

type Rig = ReturnType<typeof hamster>
const down = new T.Vector3(0, -1, 0)
const { sin, cos, PI } = Math

function align(node: T.Group, from: T.Vector3, to: T.Vector3, length: number) {
  const axis = to.clone().sub(from)
  node.position.copy(from)
  node.scale.y = axis.length() / length
  node.quaternion.setFromUnitVectors(down, axis.normalize())
}
// Two equal links fold toward a pole in the plane through the end points.
// Solve hands in torso space and legs in root space to keep planted boots still.
function bend(
  first: T.Group,
  second: T.Group,
  start: T.Vector3,
  end: T.Vector3,
  pole: T.Vector3,
  length: number,
  meshLength: number,
) {
  const axis = end.clone().sub(start)
  const half = axis.length() * 0.5
  axis.normalize()
  pole.addScaledVector(axis, -pole.dot(axis)).normalize()
  const joint = start
    .clone()
    .lerp(end, 0.5)
    .addScaledVector(pole, Math.sqrt(Math.max(0.001, length * length - half * half)))
  align(first, start, joint, meshLength)
  align(second, joint, end, meshLength)
}

export function animateRanger(
  r: Rig,
  m: Motion,
  p: Pilot,
  t: number,
  showcase: boolean,
  actions: {
    punch: ReturnType<typeof bashMotion>
    nova?: ReturnType<typeof novaMotion>
    toss: number
    reload: number
    recoil: number
  },
) {
  const { phase, air, stride, turn, dash, right, forward, bounce, landing } = m
  const { body, head, held, pack } = r
  const breath = sin(t * 2.52),
    step = sin(phase),
    impact = sin(PI * landing) * landing
  if (r.topper) {
    const { mount, design } = r.topper
    if (design === 'Propeller') mount.rotation.y = t * 9 + phase
    if (design === 'Sprout' || design === 'Lucky Duck') {
      mount.rotation.z = 0.09 * sin(t * 3) - 0.36 * turn + 0.14 * step * stride
      mount.rotation.x = 0.22 * bounce + 0.17 * impact
    }
  }
  const active = p.slots[p.slot].kind
  const sword = active === 'sword'
  const { punch, nova, toss, recoil } = actions
  const cut = nova?.cut ?? 0
  const swing = (nova?.flash ?? 0) + (nova && !p.slots[p.slot].ammo ? 0 : punch.swing)
  const reload = active === 'pistol' ? 0 : actions.reload
  const idle = (1 - m.speed) * (1 - air)
  const seated = p.ride >= 0 && p.seat !== 'gunner'
  body.position.y =
    (seated ? 0.91 : rangerFit.hips) +
    0.012 * breath +
    0.038 * stride * sin(2 * phase - 1.08) -
    0.147 * impact -
    0.085 * dash -
    0.034 * bounce
  // Lead with the support shoulder, keeping the equipment facing the reticle.
  const brace = showcase ? 0 : 0.13 + 0.48 * m.twoHanded
  body.rotation.y += (showcase ? 0.13 * idle : -brace) - 0.12 * stride * step
  body.rotation.z *= 0.72
  head.position.set(
    0,
    rangerFit.helmet - torsoBase - 0.017 * stride * sin(2 * phase) - 0.065 * bounce,
    -0.045,
  )
  head.rotation.set(
    p.pitch * 0.49 - body.rotation.x * 0.64 + 0.015 * breath,
    -body.rotation.y * 0.64 - 0.65 * turn + 0.13 * idle * sin(t * 1.04),
    -body.rotation.z * 0.61,
  )
  pack.rotation.x = 0.021 * breath + 0.14 * bounce
  const progress = p.reload ? 1 - p.reload / gear[active].reload : 0
  const age =
    p.meleeTime > bash.duration - bash.recover ? Infinity : Math.max(0, gear[active].delay - p.cool)
  const pip =
    active === 'pistol'
      ? pipMotion(progress, age, p.slots[p.slot].ammo === 0, p.swapTime)
      : undefined
  const launcher = active === 'rocket' ? fireflyMotion(progress, age, true) : undefined
  held.show(active, p.slots[p.slot].ammo, t, swing, progress, age, p.swapTime, p.flux)
  const carry = showcase ? 0.98 : 0
  held.group.scale.setScalar(launcher ? 0.69 : 0.78)
  held.group.rotation.set(
    0.66 * p.pitch -
      0.13 +
      (launcher ? 0.13 * launcher.recoil : pip ? 0.24 * pip.kick : 0.18 * recoil) -
      (launcher ? 0.24 : 0.55) * reload -
      0.57 * Number(sword) -
      (pip ? pip.draw * 0.68 : p.swapTime * 2.5) +
      0.24 * carry,
    (showcase ? 0.22 : brace) + carry * 0.84 + cut + (launcher ? -0.07 : 0.22) * reload,
    -0.11 - (launcher ? 0.38 * launcher.lift - 0.08 * launcher.snap : 0.48 * reload) + 1.22 * cut,
  )
  held.group.position.set(
    (showcase ? 0.352 - 0.136 * carry : 0.126) - 0.46 * cut,
    1.22 - 0.054 * carry + 0.04 * step * stride + 0.067 * recoil - 0.09 * reload,
    (showcase ? -0.513 - 0.09 * carry : -0.445) + 0.085 * recoil - 0.22 * cut,
  )
  if (launcher) {
    // Brace outside the helmet and roll the pod towards the off hand.
    held.group.position.x += 0.245 - 0.095 * launcher.lift
    held.group.position.y += 0.082 + 0.035 * launcher.recoil
    held.group.position.z += 0.115 + 0.08 * launcher.recoil - 0.19 * launcher.lift
  }
  if (pip) {
    held.group.rotation.x += 0.54 * pip.turn + 0.12 * pip.flip
    held.group.rotation.y += 0.33 * pip.turn - 0.41 * pip.flip
    held.group.rotation.z += -0.55 * pip.turn + 0.69 * pip.flip
    held.group.position.y += 0.16 * pip.turn + 0.032 * pip.seat
    held.group.position.z += 0.07 * pip.turn
  }
  if (nova) {
    held.group.rotation.z += 0.32 - 0.72 * nova.coil
    held.group.rotation.x += 0.23 * cut - 0.28 * nova.drop
    held.group.position.y += 0.19 * cut - 0.13 * nova.drop
    held.group.position.x += 0.16 * nova.coil
  }
  if (p.meleeTime) {
    held.group.rotation.x += 0.74 * punch.pitch
    held.group.rotation.y += 0.86 * punch.yaw
    held.group.rotation.z += punch.roll * 0.68
    held.group.position.x += 0.12 * punch.wind - 0.15 * punch.drive - 0.12 * punch.follow
    held.group.position.y += 0.17 * punch.drive - 0.09 * punch.wind
    held.group.position.z += 0.1 * punch.wind - 0.207 * punch.drive
  }
  r.legs.forEach(({ hip, thigh, shin, foot }, i) => {
    const k = i === 0 ? -1 : 1
    const lift = Math.max(0, cos(phase) * k) * stride
    const reach = step * k * (1 - air) * (0.436 + 0.094 * m.sprint)
    // Keep the armored boots apart as the stance narrows on a side step.
    const tuck = air * (i ? 0.46 : 0.24) * (0.89 + 0.41 * Math.tanh(p.v.y / 5)) + 0.24 * dash
    foot.position.set(
      k * (0.256 + 0.05 * impact) + reach * right * 0.16,
      rangerFit.ankle + 0.281 * lift + 0.34 * tuck,
      0.055 * k - reach * forward + 0.49 * tuck,
    )
    foot.rotation.set(-0.35 * lift * forward - 0.85 * tuck, -k * 0.143, 0.063 * air * k)
    if (seated) foot.position.set(0.265 * k, 0.32, -0.65)
    const hipPoint = hip.position
      .clone()
      .add(r.torso.position)
      .applyQuaternion(body.quaternion)
      .add(body.position)
    bend(
      thigh,
      shin,
      hipPoint,
      foot.position,
      new T.Vector3(0.255 * k, 0, -1),
      rangerFit.legLink,
      0.369,
    )
    const { upper, lower, hand, shoulder } = r.sleeves[i]
    const grip = new T.Vector3(i ? 0.046 : -0.124, -0.18, i ? 0.048 : -0.36)
    if (launcher) {
      const { reach, x, y, z } = launcher
      if (i) grip.set(0.046, -0.386, 0.12)
      else grip.set(-0.338 - 0.142 * reach + x, -0.23 + 0.29 * reach + y, -0.54 + 0.39 * reach + z)
    }
    if (pip && !i)
      grip.set(
        -0.095 - 0.078 * pip.pull,
        -0.421 - 0.64 * pip.pull + 0.34 * pip.flip,
        0.12 + 0.11 * pip.pull,
      )
    grip
      .multiplyScalar(held.group.scale.x)
      .applyQuaternion(held.group.quaternion)
      .add(held.group.position)
    if (!i) {
      grip.lerp(
        new T.Vector3(-0.395, 0.74, -0.23 + 0.285 * step * stride),
        (1 - m.twoHanded) * (1 - (pip?.reach ?? 0)),
      )
      grip.lerp(new T.Vector3(-0.571, 1.66, -0.43), toss)
    }
    if (p.ride >= 0) grip.set(0.4 * k, 1.26, -0.58)
    const reachVector = grip.sub(shoulder.position)
    reachVector.clampLength(0, 2 * rangerFit.armLink + 0.032)
    hand.position.copy(shoulder.position).add(reachVector)
    hand.quaternion.copy(held.group.quaternion)
    bend(
      upper,
      lower,
      shoulder.position,
      hand.position,
      new T.Vector3(k * 0.44, -1, 0.49),
      rangerFit.armLink,
      0.335,
    )
    shoulder.rotation.z = k * (0.04 + air * 0.24 + 0.09 * stride * step * k)
    const { arm, claw, jaw } = r.claws[i]
    arm.rotation.z =
      -k * (0.21 + 0.53 * air + 0.13 * stride + 0.043 * sin(t * 2 + i) + 0.26 * impact)
    arm.rotation.x = 0.13 - 0.31 * bounce - 0.06 * k * step * stride
    claw.rotation.z = k * (0.35 + 0.08 * sin(t * 2.73 + i) - 0.29 * air)
    jaw.rotation.z = k * (0.04 + 0.18 * sin(t * 3.1 + i) + 0.21 * recoil + 0.23 * air)
    r.ears[i].rotation.z = k * (0.035 * sin(t * 3.1 + i) + 0.17 * impact)
    r.feelers[i]?.rotation.set(
      0.08 * breath + 0.73 * bounce + 0.23 * forward,
      0,
      -0.55 * turn + k * 0.074 * sin(t * 3 + i),
    )
    const jet = r.jets[i]
    jet.visible = m.ignition > 0.04
    jet.scale.y = m.ignition * (1.07 + 0.13 * sin(t * 45 + i) + dash * 0.38)
    jet.rotation.set(-0.49 * forward - 0.91 * dash * forward, 0, -0.58 * right)
  })
}
