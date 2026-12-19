import { reach as hookReach } from './grappleView'
import type { throwMotion } from './grenadeMotion'
import * as T from 'three'
import { bendLimb } from './limb'
import { danceBody, danceFoot, dancePose } from './dance'
import type { hamster } from './hamster'
import { duck } from './arena'
import { rangerFit, torsoBase } from './rangerFit'
import { posePairedHand } from './rangerPair'
import type { novaMotion } from './novaMotion'
import { drawMotion, pipMotion, type bashMotion } from './gearMotion'
import { ventPose } from './prism'
import { bash, gear, heatsUp } from './equipment'
import { fireflyMotion } from './fireflyMotion'
import type { Motion } from './motion'
import type { Pilot } from './arena'

type Rig = ReturnType<typeof hamster>
const { sin, cos, PI } = Math
const up = new T.Vector3(0, 1, 0)
const pole = new T.Vector3()
const hipPoint = new T.Vector3()
const grip = new T.Vector3()
const freeHand = new T.Vector3()
const throwTarget = new T.Vector3()

export function animateRanger(
  r: Rig,
  m: Motion,
  p: Pilot,
  t: number,
  showcase: boolean,
  actions: {
    punch: ReturnType<typeof bashMotion>
    nova: ReturnType<typeof novaMotion> | undefined
    toss: ReturnType<typeof throwMotion> | undefined
    reload: number
    recoil: number
  },
) {
  const { phase, air, stride, turn, dash, right, forward, bounce, landing, crouch, slide } = m
  const hook = hookReach(p.grapple)
  const { body, head, held, pack, pelvis } = r
  const { load, twist, jog, gait, across } = m.feet
  const side = Math.abs(across)
  // Hips rise as the weight passes over a straight walking leg. At a run
  // the low point moves to mid-stance and the high point to flight.
  const bob = gait * ((0.039 - 0.097 * jog) * cos(2 * phase - 0.24) - 0.014 * sin(2 * phase))
  const carryLow = showcase || p.ride >= 0 ? 0 : 1 - m.ready
  const breath = sin(t * (2.38 + 0.14 * sin(p.id * 3.9))) + 0.21 * sin(t * 4.65),
    step = sin(phase),
    impact = sin(PI * landing) * landing
  r.cape?.animate(t, m, p.ride >= 0)
  r.ornament(t, p.ride >= 0, p.dead, p.name)
  if (r.topper) {
    const { mount, design } = r.topper
    if (design === 'Propeller') mount.rotation.y = t * 9 + phase
    if (design === 'Sprout' || design === 'Lucky Duck') {
      mount.rotation.z = 0.09 * sin(t * 3) - 0.36 * turn + 0.14 * step * stride
      mount.rotation.x = 0.22 * bounce + 0.17 * impact
    }
  }
  const { lower, drawTime, outgoing } = m.swap
  const { kind: active, ammo } = outgoing ?? p.slots[p.slot]
  const sword = active === 'sword'
  const { punch, nova, toss, recoil } = actions
  const cut = nova?.cut ?? 0
  const swing = (nova?.flash ?? 0) + (nova && !ammo ? 0 : punch.swing)
  const reload = active === 'pistol' ? 0 : actions.reload
  const idle = (1 - m.speed) * (1 - air)
  const seated = p.ride >= 0 && p.seat !== 'gunner'
  body.position.y =
    (seated ? 0.91 : rangerFit.hips) +
    0.012 * breath +
    (showcase || seated ? 0 : -0.076) +
    bob * (1 - 0.56 * side) -
    gait * (0.038 + 0.065 * jog + 0.114 * side) -
    0.096 * m.brake -
    0.052 * air -
    0.147 * impact -
    0.242 * dash -
    0.034 * bounce
  // Sit back over the heels. The forward lean supplies part of the drop
  // so the knees still have room to fold even at the bottom of a stride.
  const lowHips = rangerFit.hips - duck + 0.12 + 0.012 * breath + 0.35 * bob - 0.05 * impact
  body.position.y += (lowHips - body.position.y) * crouch - 0.23 * slide
  body.position.z += (0.15 + 0.14 * gait) * (crouch - slide)
  body.rotation.x += (-0.41 - 0.05 * forward - body.rotation.x) * crouch + 0.55 * slide
  pelvis.position.copy(body.position)
  pelvis.rotation.set(
    -0.066 * forward,
    twist - 0.34 * across - 0.19 * turn,
    0.087 * load - 0.045 * m.bank,
    'YXZ',
  )
  // Lead with the support shoulder, keeping the equipment facing the reticle.
  const brace = showcase ? 0 : 0.13 * (1 - m.dualDraw) + (0.48 - 0.18 * crouch) * m.twoHanded
  body.rotation.y += showcase
    ? 0.13 * idle
    : -brace + 0.112 * carryLow * (1 - crouch) + 0.022 * breath * idle
  body.rotation.z *= 0.72
  body.rotation.z -= crouch * sin(body.rotation.x) * sin(body.rotation.y)
  body.rotation.x -= 0.23 * hook
  body.rotation.y -= 0.15 * hook
  head.position.set(
    0,
    rangerFit.helmet - torsoBase - 0.39 * bob - 0.065 * bounce - 0.016 * m.ready,
    -0.063 - 0.036 * gait,
  )
  head.rotation.set(
    p.pitch * 0.76 - body.rotation.x * 0.69 + 0.017 * breath + 0.019 * gait * sin(2 * phase - 0.62),
    -body.rotation.y * 0.9 - m.lead + 0.092 * idle * carryLow * sin(t * 1.04 + 0.42 * sin(t * 1.9)),
    -body.rotation.z * 0.61,
  )
  pack.rotation.x = 0.021 * breath + 0.14 * bounce + 0.037 * gait * sin(2 * phase - 0.64)
  pack.rotation.z = 0.043 * gait * cos(phase - 0.58) + 0.093 * m.bank
  const paired = p.dual && p.ride < 0 && !p.dead
  const progress = p.reload ? 1 - p.reload / gear[active].reload : 0
  const age =
    p.meleeTime > bash.duration - bash.recover ? Infinity : Math.max(0, gear[active].delay - p.cool)
  const pip =
    !paired && active === 'pistol' ? pipMotion(progress, age, ammo === 0, drawTime) : undefined
  const launcher = active === 'rocket' ? fireflyMotion(progress, age, true) : undefined
  const hot = !paired && heatsUp(active)
  const vent = hot ? ventPose(active, p[active].vent) : 0
  const relaxed =
    launcher || sword ? 0 : carryLow * (1 - actions.reload) * (1 - punch.swing) * (1 - crouch)
  held.group.visible = m.victory < 0 && !p.dead && p.ride < 0 && !m.danceWeight
  r.offhand.group.visible = paired && held.group.visible && hook < 0.6
  const swingArm = gait * sin(phase - 0.39) * (0.32 + 0.68 * relaxed)
  if (!paired) {
    held.show(
      active,
      ammo,
      t,
      swing,
      progress,
      hot && !p.cool ? Infinity : age,
      drawTime,
      hot ? p[active] : p.flux,
    )
    const carry = showcase ? 0.98 : 0
    // Keep the hands together but let their combined weight trail the shoulder.
    const carryAngle = relaxed * (1 + 0.25 * sin(p.id * 2.13) + 0.08 * breath)
    held.group.scale.setScalar(launcher ? 0.69 : 0.78)
    held.group.rotation.set(
      0.85 * p.pitch -
        body.rotation.x * 0.84 -
        (showcase ? 0.13 : 0.035 + 0.28 * m.sprint + 0.21 * carryAngle) +
        0.06 * swingArm +
        (launcher ? 0.13 * launcher.recoil : pip ? 0.24 * pip.kick : 0.18 * recoil) -
        (launcher ? 0.24 : 0.55) * reload -
        0.57 * Number(sword) -
        (pip ? pip.draw * 0.68 : drawMotion(drawTime) * 0.64) +
        0.24 * carry,
      (showcase ? 0.22 : brace - 0.2 * m.lead + 0.39 * carryAngle + 0.53 * twist * m.ready) +
        0.072 * swingArm +
        carry * 0.84 +
        cut +
        (launcher ? -0.07 : 0.22) * reload,
      -0.11 -
        0.16 * relaxed -
        0.079 * swingArm -
        (launcher ? 0.38 * launcher.lift - 0.08 * launcher.snap : 0.48 * reload) +
        1.22 * cut,
    )
    held.group.position.set(
      (showcase ? 0.352 - 0.136 * carry : 0.086 - 0.085 * relaxed) - 0.46 * cut + 0.042 * swingArm,
      1.22 +
        (showcase ? -0.054 * carry : 0.175 - 0.109 * m.sprint - 0.139 * carryAngle) +
        0.026 * swingArm -
        0.46 * bob +
        0.014 * breath +
        0.067 * recoil -
        0.09 * reload,
      (showcase ? -0.513 - 0.09 * carry : -0.445) + 0.085 * recoil - 0.22 * cut - 0.079 * swingArm,
    )
    if (!launcher && !sword) {
      held.group.position.y += 0.185 * crouch
      held.group.rotation.x += 0.085 * crouch
    }
    const tuck = lower + Math.max(0, drawMotion(drawTime))
    held.group.position.y -= tuck * 0.3
    held.group.position.x += tuck * 0.16
    held.group.rotation.x -= lower * 0.64
    held.group.rotation.z -= tuck * 0.42
    if (toss) {
      held.group.position.y -= 0.24 * toss.lower
      held.group.rotation.x -= 0.42 * toss.lower
    }
    if (hot) {
      held.group.rotation.z -= 0.32 * vent
      held.group.rotation.x += 0.21 * vent
      held.group.position.x += 0.12 * vent + (active === 'meteor' ? 0.11 : 0)
    }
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
  }
  const dance = m.danceWeight ? dancePose(m.danceAge) : undefined
  r.heart.visible = false
  if (dance) danceBody(r, m, dance)
  const cycle = t % 3.8
  const jump = Math.min(1, Math.max(0, (cycle - 0.28) / 1.16))
  const arc = 4 * jump * (1 - jump)
  const tuck = m.victory === 1 ? arc : 0
  const land =
    m.victory === 2 ? Math.max(0, Math.min(1, (cycle - 0.35) * 6, (1.86 - cycle) * 1.8)) : 0
  if (m.victory === 1) {
    const spin = Math.PI * 2 * jump * jump * (3 - 2 * jump)
    r.group.translateY(rangerFit.hips + arc * 1.01)
    r.group.rotateX(spin)
    r.group.translateY(-rangerFit.hips)
  }
  if (m.victory === 2) r.group.position.y += Math.max(0, 1 - cycle * 2.35) ** 2 * 0.9
  if (land || tuck) {
    pelvis.position.y -= land * 0.58
    body.position.y = pelvis.position.y
    body.rotation.x -= 0.7 * land + 0.36 * tuck
    head.rotation.x += 0.32 * land
  }
  r.legs.forEach(({ hip, thigh, shin, foot }, i) => {
    const k = i === 0 ? -1 : 1
    const boot = m.feet.boot(m, p, k, impact, showcase)
    foot.position.set(boot.x, boot.y, boot.z)
    foot.rotation.set(boot.pitch, boot.yaw, 0.063 * air * k, 'YXZ')
    foot.position.y += tuck * 0.59
    foot.position.z += tuck * 0.18 + land * k * 0.46
    if (dance) danceFoot(foot, k, dance, m.danceWeight)
    if (seated) foot.position.set(0.265 * k, 0.32, -0.65)
    hipPoint.copy(hip.position).applyQuaternion(pelvis.quaternion).add(pelvis.position)
    bendLimb(
      thigh,
      shin,
      hipPoint,
      foot.position,
      pole.set((0.23 - 0.19 * gait + 0.07 * crouch) * k - sin(boot.yaw), 0, -cos(boot.yaw)),
      rangerFit.legLink,
      0.369,
    )
    thigh.rotateY(0.42 * boot.yaw + 0.35 * pelvis.rotation.y)
    shin.rotateY(0.76 * boot.yaw)
    const { upper, lower, hand, shoulder } = r.sleeves[i]
    shoulder.position.y = rangerFit.shoulders - torsoBase + 0.012 * breath - k * 0.031 * swingArm
    shoulder.position.z = -0.048 * k * swingArm
    if (paired) {
      posePairedHand(r, m, p, t, k, shoulder.position, grip)
    } else {
      grip.set(i ? 0.046 : -0.124, -0.18, i ? 0.048 : -0.36)
      if (hot && !i) grip.set(-0.15 - 0.32 * vent, active === 'meteor' ? -0.23 : -0.14, -0.54)
      if (launcher) {
        const { reach, x, y, z } = launcher
        if (i) grip.set(0.046, -0.386, 0.12)
        else
          grip.set(-0.338 - 0.142 * reach + x, -0.23 + 0.29 * reach + y, -0.54 + 0.39 * reach + z)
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
          freeHand.set(-0.395, 0.74, -0.23 + 0.285 * step * stride),
          (1 - m.twoHanded) * (1 - (pip?.reach ?? 0)),
        )
        if (toss) {
          const { lift, drive, reach, follow } = toss
          throwTarget.set(
            -0.66 + 0.32 * drive,
            1.18 + 0.93 * lift - 0.44 * drive - 0.65 * follow + 0.37 * p.pitch * drive,
            0.34 * lift - 1.23 * drive + 0.51 * follow,
          )
          grip.lerp(throwTarget, reach)
        }
      }
    }
    if (!i && hook && p.grapple) {
      const at = p.grapple.at
      throwTarget.set(at.x - p.p.x, at.y - p.p.y - rangerFit.shoulders, at.z - p.p.z)
      throwTarget
        .applyAxisAngle(up, p.yaw)
        .normalize()
        .multiplyScalar(2 * rangerFit.armLink)
        .add(shoulder.position)
      grip.lerp(throwTarget, hook)
    }
    if (dance) {
      grip.lerp(dance.hand(k), m.danceWeight)
      shoulder.position.y += (0.045 * dance.pulse - 0.09 * k * dance.lean) * m.danceWeight
    }
    if (p.ride >= 0) grip.set(0.4 * k, 1.26, -0.58)
    if (m.victory >= 0) {
      grip.set(0.49 * k, 0.78, -0.16)
      if (m.victory === 0 && i) grip.set(0.27, 1.98 + 0.026 * sin(t * 4), -0.34)
      if (m.victory === 1) grip.set(k * 0.48, 0.86 + 0.18 * tuck, -0.18 - 0.46 * tuck)
      if (m.victory === 2)
        grip.set(k * 0.51, 0.77 + (i ? 0 : 0.47) * land, -0.13 + (i ? -0.34 : 0.65) * land)
      if (m.victory === 3) grip.set(0.62 * k, 2.18 + 0.13 * sin(t * 7 + k), -0.23)
    }
    const reachVector = grip.sub(shoulder.position)
    reachVector.clampLength(0, 2 * rangerFit.armLink + 0.032)
    hand.position.copy(shoulder.position).add(reachVector)
    hand.quaternion.copy(paired && !i ? r.offhand.group.quaternion : held.group.quaternion)
    if (dance) {
      hand.quaternion.slerp(
        new T.Quaternion().setFromEuler(new T.Euler(-0.2, 0.3 * k, -k * (0.62 + dance.lean))),
        m.danceWeight,
      )
    }
    bendLimb(
      upper,
      lower,
      shoulder.position,
      hand.position,
      pole.set(
        k * (0.44 + 0.65 * m.danceWeight),
        -1 + 0.52 * m.danceWeight,
        0.49 + 0.18 * m.danceWeight,
      ),
      rangerFit.armLink,
      0.335,
    )
    shoulder.rotation.z = k * (0.04 + air * 0.24 + 0.09 * stride * step * k)
    if (dance)
      shoulder.rotation.z +=
        k * (hand.position.y - shoulder.position.y + 0.35) * 0.55 * m.danceWeight
    if (r.claws[i]) {
      const { arm, claw, jaw } = r.claws[i]
      arm.rotation.z =
        -k * (0.21 + 0.53 * air + 0.13 * stride + 0.043 * sin(t * 2 + i) + 0.26 * impact)
      arm.rotation.x = 0.13 - 0.31 * bounce - 0.06 * k * step * stride
      claw.rotation.z = k * (0.35 + 0.08 * sin(t * 2.73 + i) - 0.29 * air)
      jaw.rotation.z = k * (0.04 + 0.18 * sin(t * 3.1 + i) + 0.21 * recoil + 0.23 * air)
    }
    const ear = r.ears[i]
    if (ear) ear.rotation.z = k * (0.035 * sin(t * 3.1 + i) + 0.17 * impact)
    const jet = r.jets[i]
    jet.visible = m.ignition > 0.04
    jet.scale.y = m.ignition * (1.07 + 0.13 * sin(t * 45 + i) + dash * 0.38)
    jet.rotation.set(-0.49 * forward - 0.91 * dash * forward, 0, -0.58 * right)
  })
}
