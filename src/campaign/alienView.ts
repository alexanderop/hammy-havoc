import * as T from 'three'
import type { Pilot } from '../arena'
import { bendLimb } from '../limb'
import { isSmall, rooted, type Alien, type Biped } from './alien'
import { buildRig, type Rig } from './alienRig'
import type { Footfall } from './gait'
import { slams } from './gestures'
import { settle } from './spring'
import { Swarm } from './swarm'
import {
  channels,
  gaitFor,
  gaits,
  play,
  snapOf,
  stanceOf,
  type Channel,
  type Stance,
} from './stances'

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const unit = (n: number) => Math.min(1, Math.max(0, n))
const smooth = (n: number) => unit(n) ** 2 * (3 - 2 * unit(n))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const { clamp } = T.MathUtils
const up = T.Object3D.DEFAULT_UP

const start = new T.Vector3()
const end = new T.Vector3()
const pole = new T.Vector3()
const toe = new T.Vector3()
const root = new T.Vector3()
const turn = new T.Quaternion()
const inverse = new T.Quaternion()
const euler = new T.Euler(0, 0, 0, 'YXZ')
const upward = new T.Vector3(0, 1, 0)

type Frame = {
  p: Pilot
  alien: Alien
  kind: Biped
  dt: number
  time: number
  /** Reduced motion drops shivers and other fast noise. */
  calm: boolean
}
const rollTime = 0.62
/** Which way a flat world direction points for something facing `yaw`. */
const localize = (x: number, z: number, yaw: number) => ({
  x: x * Math.cos(yaw) + z * Math.sin(yaw),
  z: z * Math.cos(yaw) - x * Math.sin(yaw),
})
// Two octaves of slow drift. Nothing alive holds perfectly still.
const drift = (t: number, seed: number) =>
  Math.sin(t * 0.83 + seed * 2.1) * 0.6 + Math.sin(t * 1.97 + seed * 5.3) * 0.4

const blowOf = (kind: Biped) => slams[kind === 'bulwark' ? 'bulwark' : 'crusher'].blow
const roarsAt = (kind: Biped, { action, held }: Alien) =>
  !isSmall(kind) &&
  (action === 'startle' || action === 'taunt' || (action === 'charge' && held < 0.55))

function stanceFor({ p, alien, kind }: Frame, speed: number): Stance {
  const { action, held } = alien
  // Sink first, then explode upwards. The wind-up is what sells the roar.
  if (roarsAt(kind, alien)) return held < 0.17 ? 'coil' : 'startle'
  if (action === 'throw' && held > 0.4) return 'release'
  if (action === 'slam') {
    if (held < blowOf(kind) - 0.1) return 'raise'
    // The arm carries on past the target and leaves the front wide open.
    return held > blowOf(kind) + 0.2 ? 'recover' : 'slam'
  }
  if (action === 'aim' && !p.crouched) return 'pop'
  if (action === 'peek') return speed < 1 ? 'pop' : 'fight'
  if (action === 'guard' && speed > 0.6) return 'strut'
  if (action !== 'fight') return action
  if (kind === 'squeaker' ? speed < 0.8 : kind === 'alpha' && p.crouched) return 'low'
  return 'fight'
}

/** Tips the whole frame towards a direction, pivoting at a height. */
function tumble({ frame }: Rig, x: number, z: number, angle: number, height: number) {
  pole.set(z, 0, -x)
  frame.quaternion.setFromAxisAngle(pole.lengthSq() ? pole.normalize() : pole.set(1, 0, 0), angle)
  pole.set(0, height, 0).applyQuaternion(frame.quaternion)
  frame.position.set(-pole.x, height - pole.y, -pole.z)
}

function placeArm(rig: Rig, index: number, hand: number[], gunPitch: number) {
  const { body, arms, gun, plan } = rig
  const [out, rise, on] = hand
  const side = index ? 1 : -1
  start.set(side * plan.shoulder[0], plan.shoulder[1], 0)
  // Shoulder and target in the frame's upright space, then back into the torso.
  end.copy(start).applyQuaternion(body.quaternion).add(body.position)
  end.x += side * out * plan.arm
  end.y = Math.max(plan.ankle, end.y + rise * plan.arm)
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

/** `target` is the ankle in frame space. `peel` lifts the heel off the toes. */
function placeLeg(rig: Rig, index: number, yaw: number, target: T.Vector3, peel: number) {
  const { plan, legs, hips } = rig
  const { first, second, hock, foot } = legs[index]
  const side = index ? 1 : -1
  start
    .set(side * plan.hip, 0, 0)
    .applyQuaternion(hips.quaternion)
    .add(hips.position)
  foot.position.copy(target)
  end.copy(target)
  if (hock && plan.hock) {
    // The heel hangs behind the toes. It swings up and over as the leg pushes off.
    const slope = plan.hock.slope + clamp(1.15 - target.distanceTo(start), 0, 0.5) * 0.7 - peel
    pole.set(0, Math.cos(slope), Math.sin(slope)).applyAxisAngle(up, yaw)
    end.addScaledVector(pole, plan.hock.length)
  } else {
    // Rolling onto the toes carries the ankle up with it.
    end.y += Math.max(0, peel) * plan.ankle * 0.9
    foot.position.y = end.y
  }
  end
    .sub(start)
    .clampLength(plan.leg * 0.3, plan.leg * 1.99)
    .add(start)
  pole.set(side * plan.bow, 0, -1).applyAxisAngle(up, yaw)
  bendLimb(first, second, start, end, pole, plan.leg, plan.bone)
  if (hock && plan.hock) {
    toe.subVectors(end, foot.position)
    hock.position.copy(end)
    hock.scale.y = toe.length() / plan.hock.length
    turn.setFromAxisAngle(up, yaw)
    hock.quaternion.setFromUnitVectors(upward, toe.normalize()).multiply(turn)
  } else foot.position.copy(end)
}

/** Heads stay level over a moving body. Returns nothing: it writes the skull and neck. */
function placeHead(
  rig: Rig,
  tilt: number,
  look: number,
  cock: number,
  crane: number,
  gape: number,
) {
  const { body, head, neck, plan } = rig
  inverse.copy(body.quaternion).invert()
  if (neck && plan.neck) {
    start.set(0, ...plan.head)
    end
      .set(-Math.sin(look) * 0.3 * Math.sin(crane), Math.cos(crane), -Math.sin(crane))
      .applyQuaternion(inverse)
    head.position.copy(start).addScaledVector(end, plan.neck.length)
    neck.position.copy(start)
    // Turn the scutes toward the chest while the neck swings.
    neck.quaternion.setFromUnitVectors(upward, end)
    neck.scale.y = plan.neck.length / plan.neck.model
    // The throat hangs from the underside of the neck, wherever that points.
    if (!rig.sac) return level(rig, tilt, look, cock)
    rig.sac.position.copy(start).addScaledVector(end, plan.neck.length * 0.42)
    pole.set(0, -Math.sin(crane), -Math.cos(crane)).applyQuaternion(inverse)
    rig.sac.position.addScaledVector(pole, 0.15)
    rig.sac.quaternion.copy(neck.quaternion)
  } else head.position.set(0, plan.head[0] + gape * (rig.lids ? 0.17 : 0.06), plan.head[1])
  level(rig, tilt, look, cock)
}
function level({ head, body }: Rig, tilt: number, look: number, cock: number) {
  inverse.copy(body.quaternion).invert()
  turn.setFromEuler(euler.set(tilt, look, cock))
  head.quaternion.copy(turn)
  head.quaternion.slerp(turn.premultiply(inverse), 0.88)
}

const sightRange = 78
/** Seconds it takes to step out of a door. */
const emerge = 0.6
// Where a body comes to rest: arms out, arms up, and how far one knee folds.
const sprawls = [
  [1.15, 0.8, 0.75, 1.15, 0.62],
  [0.5, 1.4, 1.5, -0.1, 0.3],
  [1.35, 1.35, 0.1, 0.15, 0.12],
  [0.35, 0.4, -0.7, 1.55, 0.85],
]

export class AlienView {
  readonly rigs = new Map<number, Rig>()
  private swarm: Swarm | undefined
  /** Called for every foot that comes down, for dust, sound and shake. */
  onStep: ((p: Pilot, step: Footfall, weight: number) => void) | undefined
  /** A body was torn apart for good. */
  onBurst: ((p: Pilot) => void) | undefined
  /** A ground pound landed. */
  onSlam: ((p: Pilot) => void) | undefined
  constructor(private scene: T.Scene) {}

  /** Build everything while the arena loads, never in the middle of a fight. */
  prepare(players: readonly Pilot[]) {
    const nibblers = players.filter((p) => p.alien?.kind === 'nibbler').length
    if (nibblers > 0) this.swarm ??= new Swarm(this.scene, nibblers)
    for (const p of players) if (p.alien && p.alien.kind !== 'nibbler') this.rig(p, p.alien.kind)
  }
  private rig(p: Pilot, kind: Biped) {
    let rig = this.rigs.get(p.id)
    if (!rig) {
      root.set(p.p.x, p.p.y, p.p.z)
      this.rigs.set(p.id, (rig = buildRig(kind, root, p.yaw, p.alien?.scale)))
      this.scene.add(rig.group)
      if (rig.beam) this.scene.add(rig.beam)
    }
    return rig
  }
  /** Once per frame, before and after all the aliens. */
  begin() {
    this.swarm?.clear()
  }
  finish() {
    this.swarm?.finish()
  }

  draw(p: Pilot, alien: Alien, dt: number, time: number, calm: boolean, viewer: T.Vector3) {
    // Reinforcements that have not been called yet are nowhere to be seen.
    const far = alien.waiting || Math.hypot(p.p.x - viewer.x, p.p.z - viewer.z) > sightRange
    if (alien.kind === 'nibbler') {
      const distance = Math.hypot(p.p.x - viewer.x, p.p.y - viewer.y, p.p.z - viewer.z)
      this.swarm ??= new Swarm(this.scene, 64)
      if (!far) this.swarm.add(p, alien, dt, time, distance)
      return
    }
    const rig = this.rig(p, alien.kind)
    rig.group.visible = !far
    if (rig.beam) rig.beam.visible = false
    if (far) return
    // Torn apart. There is nothing left to draw until it is called back for another round.
    if (alien.kind === 'infected' && alien.buried) {
      if (rig.group.visible && !rig.burst) this.onBurst?.(p)
      rig.burst = true
      rig.group.visible = false
      return
    }
    rig.burst = false
    // Somebody who died before the player came has long stopped falling.
    if (p.dead && alien.buried && !rig.fall) rig.fall = 3
    rig.group.position.set(p.p.x, p.p.y, p.p.z)
    // It walks out of the wall it came through.
    if (alien.way === 'door' && alien.since < emerge) {
      const back = 1.7 * (1 - smooth(alien.since / emerge))
      rig.group.position.x -= Math.sin(p.yaw) * back
      rig.group.position.z += Math.cos(p.yaw) * back
    }
    rig.group.rotation.set(0, -p.yaw, 0)
    rig.group.scale.setScalar(alien.scale)
    const frame = { p, alien, kind: alien.kind, dt, time, calm }
    if (p.dead) {
      rig.spark.visible = false
      rig.winding = false
      if (alien.husk) this.twitch(rig, time, calm)
      if (rig.guard) rig.guard.field.visible = false
      if (rig.shield) rig.shield.visible = false
      this.collapse(rig, frame)
    } else {
      this.live(rig, frame)
      this.accessories(rig, frame)
    }
    this.trail(rig, frame)
  }

  /** Still warm inside. The glow says that this one is not finished. */
  private twitch({ spark }: Rig, time: number, calm: boolean) {
    const beat = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 6.5)
    spark.visible = true
    spark.position.set(0, 0.35, 0)
    spark.scale.setScalar(0.34 + beat * 0.12)
    spark.material.color.set('#ff4fc4')
  }

  private accessories(rig: Rig, { p, alien, time }: Frame) {
    const { guard, cape, spark, beam, shield, arms, body, gun, group, plan } = rig
    if (shield) {
      const flash =
        p.shield > 0
          ? Math.max(0, 1 - p.sinceHit / 0.3) * 0.34
          : p.broken * (0.3 + 0.2 * Math.sin(time * 70))
      shield.position.y = body.position.y + 0.25
      shield.visible = flash > 0.01
      shield.material.uniforms.strength.value = flash * 2.4
    }
    // Hold shield and cape upright against the torso's lean.
    inverse.copy(body.quaternion).invert()
    if (guard) {
      const wrist = arms[0].second
      guard.group.position
        .set(0, -plan.arm, 0)
        .applyQuaternion(wrist.quaternion)
        .add(wrist.position)
      const open =
        alien.stun > 0 || (alien.action === 'slam' && alien.held > slams.bulwark.blow + 0.2)
      turn.setFromEuler(euler.set(open ? 0.9 : 0.06, open ? 0.8 : -0.1, 0))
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
      turn.setFromEuler(euler.set(-swing + Math.sin(time * 2.3 + p.id) * 0.05, 0, 0))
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

  // Hits push along the line of fire. Springs turn that into a stagger and recovery.
  private react(rig: Rig, frame: Frame) {
    const { p, alien } = frame
    const small = isSmall(frame.kind)
    const { count, x, z, force } = alien.wound
    if (count !== rig.wounds) {
      const push = localize(x, z, p.yaw)
      const power =
        p.shield > 0 ? 1.6 : clamp(force * 34, 2.5, small ? 11 : 8) / Math.max(1, rig.plan.weight)
      rig.pitch.rate += push.z * power
      rig.roll.rate -= push.x * power
      rig.twist.rate += (count % 2 ? 1 : -1) * power * 0.8
      rig.pose.tilt.rate += push.z * power * 1.1
      rig.pose.leftOut.rate += power * 1.4
      rig.wounds = count
    } else if (p.sinceHit < rig.hurt) rig.pitch.rate += 1.5
    if (p.cool > rig.cool + 0.02 && !p.meleeTime) {
      rig.pose.rightOn.rate -= small ? 11 : 7
      rig.pose.gun.rate += small ? 9 : 4
      rig.pitch.rate += small ? 1.8 : 0.7
      rig.pose.tilt.rate += small ? 1.5 : 0.5
    }
    rig.hurt = p.sinceHit
    rig.cool = p.cool
  }

  private channel(rig: Rig, { alien, kind, dt }: Frame, stance: Stance, diving: boolean) {
    const { target, pose, plan } = rig
    Object.assign(target, stanceOf(kind, stance))
    const abrupt = roarsAt(kind, alien) || alien.action === 'throw' || alien.action === 'slam'
    let speed: [number, number] = abrupt ? [plan.spring[0] * 1.9, 0.62] : plan.spring
    if (diving) {
      Object.assign(target, { lean: 0.95, crane: 1.5, tilt: -0.7, drop: 0.85, jaw: 0.2, side: 0 })
      Object.assign(target, { rightOut: -0.1, rightUp: -0.5, rightOn: 0.9 })
      Object.assign(target, { leftOut: -0.1, leftUp: -0.5, leftOn: 0.9 })
      speed = [6.5, 0.8]
    }
    if (alien.gesture && !diving) {
      play(kind, alien.gesture, alien.gestureAge, target)
      speed = [snapOf(kind, alien.gesture), 0.66]
    }
    for (const key of channels) settle(pose[key], target[key], speed, dt)
  }

  private live(rig: Rig, frame: Frame) {
    const { p, alien, kind, dt, time, calm } = frame
    const { body, hips, lids, plan, feet } = rig
    const small = isSmall(frame.kind)
    const { action, move, gesture, gestureAge } = alien
    const at = (key: Channel) => rig.pose[key].at
    if (rig.fall) {
      rig.fall = 0
      rig.gun.visible = true
    }
    // Locked feet still slide a little in the simulation. Do not animate that as a walk.
    const planted = rooted(alien) && gesture !== 'stumble'
    const speed = planted ? 0 : Math.hypot(p.v.x, p.v.z)
    const travel = speed > 0.3 ? wrap(Math.atan2(p.v.x, -p.v.z) - p.yaw) : 0
    if (p.dash > 2.1 && rig.dive.age > 1) {
      const way = localize(p.v.x, p.v.z, p.yaw)
      rig.dive = { x: way.x / (speed || 1), z: way.z / (speed || 1), age: 0 }
    }
    rig.dive.age += dt
    const diving = rig.dive.age < rollTime
    const stance = stanceFor(frame, speed)
    this.react(rig, frame)
    this.channel(rig, frame, stance, diving)
    // The follow-through is a different action, so watch for the wind-up ending.
    const winding = kind === 'crusher' && action === 'slam' && alien.held < slams.crusher.blow
    if (rig.winding && !winding) {
      rig.squash.rate -= 2.4
      this.onSlam?.(p)
    }
    rig.winding = winding

    // Lean into a push-off and sit back into a stop.
    if (dt > 0) {
      const push = 1 - Math.exp(-dt * 9)
      rig.surge.x += ((p.v.x - rig.velocity.x) / dt - rig.surge.x) * push
      rig.surge.z += ((p.v.z - rig.velocity.z) / dt - rig.surge.z) * push
    }
    // Dropping in from the sky lands like it.
    if (rig.velocity.y < -14 && !p.v.y) {
      rig.squash.rate -= 3.5
      rig.bob.rate -= 6
      this.onSlam?.(p)
    }
    rig.velocity.set(p.v.x, p.v.y, p.v.z)
    const surge = localize(rig.surge.x, rig.surge.z, p.yaw)
    const pace = unit(speed / 1.2)
    const { scale } = alien
    const natural = gaits[gaitFor(kind, action, move, speed)]
    const gait =
      scale === 1
        ? natural
        : { ...natural, step: natural.step * scale, reach: natural.reach * scale }

    // Legs follow the way the body is going, up to a comfortable twist.
    const backwards = Math.abs(travel) > 1.75
    const course = backwards ? wrap(travel + Math.PI) : travel
    const toward = p.yaw + clamp(course * 0.7, -0.95, 0.95) * pace
    rig.heading += wrap(toward - rig.heading) * (1 - Math.exp(-dt * 10))
    const spread = at('spread')
    const base = {
      p: p.p,
      v: planted ? { x: 0, y: 0, z: 0 } : p.v,
      yaw: rig.heading,
      width: scale * plan.width * spread * mix(1, 0.72, unit((speed - 3) / 5)),
      split: scale * plan.split * at('split') * plan.leg,
      gait,
    }
    // Off the ground there is nothing to plant. The feet find the floor on landing.
    const leaping = Math.abs(p.v.y) > 0.5
    if (diving || leaping) feet.plant(base)
    else feet.update(base, dt)
    for (const step of feet.landed) {
      rig.bob.rate -= plan.weight * step.weight * (0.5 + speed * 0.12)
      rig.squash.rate -= plan.squash * step.weight * (natural === gaits.scoot ? 3.4 : 1.1)
      rig.rattle.rate += step.weight * 3
      this.onStep?.(p, step, plan.weight * step.weight)
    }

    // The stride drives the hips. They sink at mid-stance and turn with the leading leg.
    const { active } = feet
    const beat = 2 * Math.PI * feet.phase
    const middle = beat - Math.PI * gait.duty
    const stride = Math.cos(beat) * active * gait.twist
    const over = Math.cos(middle) * active * gait.roll
    const flight = unit((feet.phase - gait.duty) / (1 - gait.duty))
    const bounce =
      'hop' in gait
        ? 4 * flight * (1 - flight) * gait.bounce * active
        : -Math.cos(middle * 2) * gait.bounce * active
    const panic = action === 'flee' || action === 'martyr' ? 1 : 0
    const breath = Math.sin(time * (action === 'sleep' ? 1.7 : small ? 3.6 : 2.3) + p.id)
    const shiver = !calm && (action === 'cower' || (gesture === 'roar' && gestureAge > 0.4)) ? 1 : 0
    const shake = shiver * Math.sin(time * 50)
    const idle = 1 - active
    const sway = drift(time, p.id) * idle

    const react: [number, number] = [plan.spring[0], 0.4]
    const pitch = settle(rig.pitch, 0, react, dt)
    const tip = settle(rig.roll, 0, react, dt)
    const wring = settle(rig.twist, 0, react, dt)
    const bob = settle(rig.bob, 0, [small ? 4 : 3, 0.5], dt)
    const squash = clamp(
      settle(rig.squash, 0, [4.4, 0.32], dt) + bounce * plan.squash * 0.35,
      -0.24,
      0.3,
    )
    const swipe =
      small || kind === 'stalker' || !p.meleeTime ? 0 : unit((0.82 - p.meleeTime) / 0.34)
    const lean =
      at('lean') +
      gait.lean * unit(speed / 6) * Math.cos(travel) +
      clamp(-surge.z * 0.013, -0.26, 0.26) +
      (panic ? 0.1 * Math.sin(beat * 2) : 0)
    const low = plan.ankle + (plan.hock ? plan.hock.length * 0.62 : 0) + plan.leg * 0.42
    const height =
      Math.max(low, plan.hips - at('drop') * plan.leg * 1.25 + bob * 0.09 + breath * 0.008) +
      Math.max(0, at('hop')) +
      bounce
    // Hips sit back under a forward chest and shift over whichever foot is down.
    const side = -Math.cos(middle) * active * gait.roll * 0.42 + sway * 0.04
    hips.position.set(
      Math.cos(rig.heading - p.yaw) * side,
      height,
      Math.sin(at('lean')) * plan.leg * (small ? 0.16 : 0.42),
    )
    const pelvis = -wrap(rig.heading - p.yaw)
    hips.quaternion.setFromEuler(
      euler.set(-lean * 0.32, pelvis - stride, over * 0.55 + tip * 0.05, 'YXZ'),
    )
    body.position.copy(hips.position)
    body.quaternion.setFromEuler(
      euler.set(
        -lean + pitch * 0.12,
        at('blade') +
          pelvis * 0.35 +
          stride * 0.8 +
          wring * 0.06 -
          Math.sin(swipe * Math.PI) * 0.9 +
          sway * 0.03,
        over * (1 + panic * 0.7) +
          tip * 0.1 +
          at('side') +
          shake * 0.022 +
          clamp(-surge.x * 0.009, -0.22, 0.22) +
          sway * 0.02,
        'YXZ',
      ),
    )
    const puff = breath * (small ? 0.014 : 0.01)
    body.scale.set(1 - squash * 0.5 + puff, 1 + squash, 1 - squash * 0.5 + puff)

    this.face(rig, frame, breath, shake, panic)
    if (lids) lids.visible = action === 'sleep' || (time * 0.31 + p.id * 0.37) % 1 < 0.035
    if (rig.tanks) {
      const rattle = settle(rig.rattle, 0, [5.5, 0.18], dt)
      rig.tanks.rotation.set(
        clamp(rattle * 0.03, -0.2, 0.2),
        0,
        clamp(-over * 0.6 + rattle * 0.012, -0.3, 0.3),
      )
    }
    this.reach(rig, frame, {
      stance,
      beat,
      active,
      swing: gait.swing,
      panic,
      breath,
      swipe,
    })
    this.stand(rig, frame, diving, leaping, bounce + Math.max(0, at('hop')))
    if (gesture === 'rise') this.lift(rig, gestureAge)
    else this.flip(rig, gesture === 'stumble' ? gestureAge : -1, diving)
  }

  private face(rig: Rig, frame: Frame, breath: number, shake: number, panic: number) {
    const { p, alien, time, dt } = frame
    const { action, gesture, gaze, barkAge } = alien
    const small = isSmall(frame.kind)
    const at = (key: Channel) => rig.pose[key].at
    // Eyes go to something specific. Off duty they dart between nothing in particular.
    let aim = 0
    if (!gesture && gaze)
      aim = clamp(wrap(Math.atan2(gaze.x - p.p.x, p.p.z - gaze.z) - p.yaw), -1.25, 1.25)
    else if (!gesture && (action === 'guard' || action === 'search'))
      aim = Math.sin(Math.floor(time * 0.7 + p.id * 0.37) * 78.2 + p.id * 9.1) * 0.95
    // Heads turn left for a positive angle, the opposite of yaw.
    const look = settle(rig.look, -aim, [3.4, 0.7], dt) - at('look')
    const level =
      action === 'fight' || action === 'suppress' || action === 'aim' || action === 'charge'
        ? p.pitch
        : 0
    const chatter = barkAge < 0.9 ? Math.abs(Math.sin(barkAge * 17)) * 0.35 : 0
    const gape = clamp(at('jaw') + chatter + breath * panic * 0.06, 0, 0.95)
    placeHead(
      rig,
      at('tilt') + level * 0.8 + gape * (small ? 0.5 : 0.22) + drift(time * 1.3, p.id) * 0.03,
      look + shake * 0.04,
      at('cock') + drift(time * 0.7, p.id + 3) * 0.05,
      at('crane') + breath * 0.02,
      gape,
    )
    rig.jaw.rotation.x = -gape
    const flare = Math.max(at('flare'), chatter * 1.6)
    // A croaking sac swells with each syllable. The Alpha's glows with its breath.
    rig.sac?.scale.setScalar(
      small ? 1 + flare * 0.75 + chatter : 1 + Math.max(0, flare) * 0.24 + breath * 0.02,
    )
    for (const [index, frill] of rig.frills.entries()) {
      const mirror = index ? 1 : -1
      const open = clamp(flare, 0, 1.1)
      frill.rotation.set(-open * 0.18, mirror * (0.3 - open * 0.95), mirror * open * 0.3)
      frill.scale.setScalar(1 + open * 0.28)
    }
  }

  private reach(
    rig: Rig,
    { p, time }: Frame,
    m: {
      stance: Stance
      beat: number
      active: number
      swing: number
      panic: number
      breath: number
      swipe: number
    },
  ) {
    const at = (key: Channel) => rig.pose[key].at
    for (const index of [0, 1]) {
      const side = index ? 1 : -1
      const aiming =
        rig.target.gun > -0.3 && rig.target.gun < 0.2 && (rig.target.rightOn > 1.4 || !!rig.beam)
      const armed = side > 0 && aiming
      const flail = m.panic * Math.sin(time * 17 + index * 2.4 + p.id)
      const hand =
        side > 0
          ? [at('rightOut'), at('rightUp') + p.pitch * (armed ? 1.7 : 0), at('rightOn')]
          : [at('leftOut'), at('leftUp'), at('leftOn')]
      hand[0] += flail * 0.85
      hand[1] += flail * side * 0.35 + m.breath * 0.02
      // Arms swing against the legs unless they are busy with a weapon.
      hand[2] +=
        Math.cos(m.beat) * side * m.active * (armed || (rig.guard && side < 0) ? 0.08 : m.swing) +
        flail * 0.25
      if (m.swipe && side < 0) {
        const cut = smooth((m.swipe - 0.3) / 0.45)
        hand[0] = mix(1.5, -1.1, cut)
        hand[1] = mix(0.7, -0.5, cut)
        hand[2] = mix(0.1, 1.5, Math.sin(cut * Math.PI * 0.6))
      }
      placeArm(rig, index, hand, at('gun') + (armed ? p.pitch : 0))
    }
  }

  private stand(
    rig: Rig,
    { p, alien: { scale } }: Frame,
    diving: boolean,
    leaping: boolean,
    airborne: number,
  ) {
    const { plan, feet, hips } = rig
    for (const [index, foot] of feet.feet.entries()) {
      const side = index ? 1 : -1
      const spot = localize((foot.at.x - p.p.x) / scale, (foot.at.z - p.p.z) / scale, p.yaw)
      const heading = -wrap(foot.yaw - p.yaw)
      end.set(spot.x, (foot.at.y - p.p.y) / scale + plan.ankle + foot.lift + airborne * 0.8, spot.z)
      // How far this foot trails behind the hip, along its own heading.
      const trail =
        (end.z - hips.position.z) * Math.cos(heading) +
        (end.x - hips.position.x) * Math.sin(heading)
      let peel = foot.air
        ? Math.sin(Math.PI * Math.min(1, foot.swing * 1.25)) * 0.75
        : unit((trail - 0.12) / 0.7) * 0.85 * feet.active
      if (airborne > 0.12) peel = Math.max(peel, 0.5)
      if (diving) {
        // Knees to the chest while it goes over.
        end.set(
          side * plan.hip * 1.15,
          hips.position.y - plan.leg * 0.75,
          hips.position.z - plan.leg * 0.55,
        )
        peel = 0.2
      }
      if (leaping) {
        // Reach back on the way up and forward again for the landing.
        const falling = unit(0.5 - p.v.y / 16)
        end.set(
          side * plan.hip * 1.3,
          hips.position.y - plan.leg * mix(1.55, 1.75, falling),
          hips.position.z + plan.leg * mix(0.85, -0.35, falling) * (index ? 0.8 : 1.1),
        )
        peel = 0.7
      }
      // Toes hang through the first half of a swing and come up to meet the ground.
      const flex = foot.air ? mix(-0.95, 0.4, smooth(foot.swing)) : -peel * (plan.hock ? 0.35 : 0.9)
      rig.legs[index].foot.rotation.set(flex, heading - side * plan.toes, 0)
      toe.copy(end)
      placeLeg(rig, index, heading, root.copy(toe), peel)
    }
  }

  /** The fall in reverse, from wherever the body came to rest. */
  private lift(rig: Rig, age: number) {
    const down = 1 - smooth((age - 0.15) / 0.75)
    tumble(rig, rig.knock.x, rig.knock.z, down * 1.5, 0)
    rig.frame.position.y += down * rig.plan.girth * 0.72
  }

  private flip(rig: Rig, tripped: number, diving: boolean) {
    const { frame, plan, dive } = rig
    if (diving) {
      const u = unit((dive.age - 0.05) / (rollTime - 0.1))
      const arc = Math.sin(u * Math.PI)
      tumble(rig, dive.x, dive.z, smooth(u) * 2 * Math.PI, plan.tuck)
      frame.position.y += arc * 0.22 - Math.sin(smooth(u) * Math.PI) * 0.12
      return
    }
    if (tripped >= 0) {
      const down = unit(tripped / 0.3) ** 2
      const rise = smooth((tripped - 0.8) / 0.3)
      const skid = Math.sin(unit((tripped - 0.3) / 0.25) * Math.PI) * 0.14
      tumble(rig, 0, -1, (down - rise) * 1.42, 0)
      frame.position.y += (down - rise) * plan.girth * 0.75 + skid
      return
    }
    frame.position.set(0, 0, 0)
    frame.quaternion.identity()
  }

  private trail(rig: Rig, { p, alien, dt, time }: Frame) {
    const { tail, plan, frame, hips, feet } = rig
    if (!tail || !plan.tail) return
    frame.updateMatrix()
    root
      .set(0, plan.tail.height, 0.2)
      .applyQuaternion(hips.quaternion)
      .add(hips.position)
      .applyMatrix4(frame.matrix)
      .multiplyScalar(alien.scale)
      .applyAxisAngle(up, -p.yaw)
      .add(rig.group.position)
    // High and stiff when it is angry, dragging when it is calm or dead.
    const angry = rig.pose.flare.at
    const droop = p.dead ? 0.9 : mix(0.62, -0.05, unit(angry + feet.active * 0.45))
    const lazy = Math.sin(time * (alien.action === 'guard' ? 1.3 : 2.4) + p.id) * 0.12
    const swing = Math.cos(2 * Math.PI * feet.phase) * feet.active * 0.16
    tail.update(root, p.yaw, droop, p.dead ? 0 : lazy + swing, p.p.y, dt)
    tail.pose(frame)
  }

  // Hit, buckle, topple, settle. The shot decides which way it goes down, and a
  // strong one takes small bodies off their feet.
  private collapse(rig: Rig, frame: Frame) {
    const { p, alien, dt } = frame
    const { body, hips, jaw, lids, gun, plan } = rig
    const small = isSmall(frame.kind)
    if (!rig.fall) {
      const push = localize(alien.wound.x, alien.wound.z, p.yaw)
      rig.knock = { ...push, force: clamp(alien.wound.force, 0.25, 1.4) }
      rig.wounds = alien.wound.count
    }
    rig.fall += dt
    const t = rig.fall
    const { x, z, force } = rig.knock
    // A whole somersault or none. Anything between lands on its head.
    const launch = small && force > 0.95 ? 1 : 0
    const span = 0.5 + launch * 0.2
    const buckle = smooth(t / 0.2)
    const topple = unit((t - 0.06) / span) ** 1.8
    const landed = t - 0.06 - span
    const bump = landed > 0 ? Math.abs(Math.sin(landed * 11)) * Math.exp(-landed * 9) * 0.16 : 0
    const twitch = landed > 0 ? Math.sin(landed * 23) * Math.exp(-landed * 4) : 0
    const slide = smooth(t / 0.7) * force * (small ? 1.2 : 0.55)
    const drop = plan.hips * mix(1, small ? 0.8 : 0.66, buckle)

    hips.position.set(0, drop, 0)
    // The torso whips first and the hips follow it down.
    const whip = Math.sin(unit(t / 0.42) * Math.PI) * 0.5
    hips.quaternion.setFromEuler(euler.set(0, 0, 0, 'YXZ'))
    body.position.copy(hips.position)
    body.quaternion.setFromEuler(
      euler.set(z * whip + twitch * 0.03, (p.id % 2 ? 0.5 : -0.5) * topple, -x * whip * 0.8, 'YXZ'),
    )
    body.scale.set(1, 1, 1)
    const facedown = -z
    const sprawl = sprawls[p.id % sprawls.length]
    placeHead(
      rig,
      z * whip * 1.4 + facedown * topple * 0.3,
      (p.id % 2 ? 0.7 : -0.7) * topple,
      0,
      mix(0.7, 0.35, topple),
      0.4,
    )
    jaw.rotation.x = -0.75 * Math.sin(unit(t / 0.5) * Math.PI) - 0.3 * topple
    if (lids) lids.visible = t > 0.35
    rig.sac?.scale.setScalar(mix(1.1, 0.8, topple))
    for (const [index, frill] of rig.frills.entries())
      frill.rotation.set(0, (index ? 1 : -1) * 0.3 * topple, 0)
    gun.visible = false

    for (const index of [0, 1]) {
      const side = index ? 1 : -1
      const lag = unit((t - 0.05 - index * 0.04) / 0.42)
      const fling = Math.sin(lag * Math.PI)
      placeArm(
        rig,
        index,
        [
          mix(0.9, sprawl[index], lag) + fling * 0.4,
          mix(-0.6, sprawl[index + 2], smooth(lag)) + twitch * 0.12,
          facedown * mix(0.3, 0.35, lag) - fling * z * 0.6,
        ],
        0,
      )
      // One knee folds under and the other leg stretches out.
      const fold = index === p.id % 2 ? sprawl[4] : 0.18
      end.set(
        side * plan.hip * mix(1.4, 1.9, topple),
        plan.ankle + fold * plan.leg * topple + Math.max(0, twitch) * 0.1 * index,
        (fold * 1.2 - 0.25) * plan.leg * (facedown > 0 ? 1 : -1) * topple,
      )
      rig.legs[index].foot.rotation.set(-0.9 * topple, -side * 0.5, 0)
      placeLeg(rig, index, -side * 0.25 * topple, root.copy(end), 0.5 * topple)
    }
    const spin = launch * 2 * Math.PI * smooth(unit((t - 0.02) / (span + 0.04)))
    tumble(rig, x, z, topple * 1.5 + spin, spin ? plan.tuck * launch * (1 - topple) : 0)
    rig.frame.position.x += x * slide
    rig.frame.position.z += z * slide
    rig.frame.position.y +=
      topple * plan.girth * (small ? 0.72 : 1) +
      bump +
      launch * Math.sin(unit(t / (span + 0.06)) * Math.PI) * 1.1
  }
}
