import * as T from 'three'
import type { Pilot } from '../arena'
import { pivot } from '../sculpt'
import type { Alien } from './alien'
import { mount } from './alienRig'

// A mouth on legs gets a rig of its own. It only has to bounce, chew and scuttle.
export type Critter = {
  group: T.Group
  body: T.Group
  jaw: T.Group
  tail: T.Group
  legs: T.Group[]
  phase: number
  fall: number
}
const hips: [number, number, number][] = [
  [0.3, 0.36, -0.1],
  [-0.3, 0.36, -0.1],
  [0.28, 0.36, 0.42],
  [-0.28, 0.36, 0.42],
]
export function critter(): Critter {
  const group = new T.Group()
  const color = '#e0507a'
  const body = pivot(group, 0, 0.46, 0.18)
  mount(body, 'NibblerBody', color, 0.4)
  const jaw = pivot(body, 0, 0.01, 0.16)
  mount(jaw, 'NibblerJaw', color, 0.3)
  const tail = pivot(body, 0, -0.02, 0.4)
  mount(tail, 'NibblerTail', color, 0.08)
  const legs = hips.map(([x, y, z]) => {
    const leg = pivot(group, x, y, z)
    mount(leg, 'NibblerLeg', color, 0.1, x < 0)
    return leg
  })
  return { group, body, jaw, tail, legs, phase: 0, fall: 0 }
}

export function scuttle(rig: Critter, p: Pilot, alien: Alien, dt: number, time: number) {
  const { group, body, jaw, tail, legs } = rig
  group.position.set(p.p.x, p.p.y, p.p.z)
  group.rotation.set(0, -p.yaw, 0)
  if (p.dead) {
    // Pop. One quick swell, then the pieces go their own way.
    rig.fall += dt
    const t = rig.fall - 0.1
    body.scale.setScalar(t < 0 ? 1 + rig.fall * 6 : Math.max(0.001, 1.6 - t * 12))
    group.visible = t < 0.75
    if (t < 0) return
    const shrink = Math.max(0.001, 1 - (t / 0.75) ** 3)
    for (const [index, leg] of legs.entries()) {
      const way = index * 1.57 + p.id
      const height = 0.4 + (4 + (index % 2)) * t - 11 * t * t
      leg.position.set(Math.sin(way) * 3.4 * t, Math.max(0.06, height), Math.cos(way) * 3.4 * t)
      leg.rotation.set(t * 17, way, t * 13)
      leg.scale.setScalar(shrink)
    }
    return
  }
  if (rig.fall) {
    rig.fall = 0
    body.scale.setScalar(1)
    for (const [index, leg] of legs.entries()) {
      leg.position.set(...hips[index])
      leg.rotation.set(0, 0, 0)
      leg.scale.setScalar(1)
    }
  }
  const speed = Math.hypot(p.v.x, p.v.z)
  const pace = Math.min(1, speed / 2)
  const asleep = alien.action === 'sleep'
  const pouncing = alien.action === 'leap'
  const flying = pouncing || Math.abs(p.v.y) > 0.8
  // Awake with nothing to eat: nose down for a sniff, then a look around.
  const bored = alien.action === 'guard' && speed < 0.4
  const cycle = (time * 0.33 + p.id * 0.29) % 1
  const nosing = bored ? Math.sin(Math.min(1, cycle / 0.45) * Math.PI) : 0
  const glance = bored && cycle > 0.5 ? Math.sin(((cycle - 0.5) / 0.5) * 2 * Math.PI) : 0
  rig.phase += dt * (speed * 2.6 + 0.001)
  const beat = rig.phase
  const breath = Math.sin(time * (asleep ? 1.8 : 5) + p.id * 1.7)
  body.position.y =
    0.46 - (asleep ? 0.16 : 0) + Math.abs(Math.sin(beat)) * 0.14 * pace + breath * 0.015
  body.rotation.set(
    flying ? 0.55 : Math.cos(beat * 2) * 0.1 * pace - (asleep ? 0.12 : 0) - nosing * 0.32,
    glance * 0.6,
    Math.sin(beat) * 0.16 * pace,
  )
  const chew =
    alien.action === 'swarm'
      ? 0.35 + Math.abs(Math.sin(time * 11 + p.id)) * 0.4
      : 0.06 + nosing * Math.abs(Math.sin(time * 14)) * 0.12
  jaw.rotation.x = -(pouncing ? 1.15 : alien.action === 'startle' ? 0.6 : asleep ? 0.02 : chew)
  tail.rotation.set(0, Math.sin(time * (asleep ? 1 : 9) + p.id) * 0.5, 0)
  for (const [index, leg] of legs.entries()) {
    const side = index % 3 === 0 ? 0 : Math.PI
    const swing = flying ? (index < 2 ? 1.1 : -1.1) : Math.sin(beat + side) * 0.8 * pace
    leg.rotation.x = swing + (asleep ? (index < 2 ? 0.9 : -0.9) : 0)
  }
}
