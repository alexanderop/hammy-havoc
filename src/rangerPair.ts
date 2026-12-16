import * as T from 'three'
import { handCell, type Pilot } from './arena'
import { dualDelay, gear } from './equipment'
import { ventLift } from './fluxPistol'
import { pipMotion } from './gearMotion'
import type { hamster } from './hamster'
import type { Motion } from './motion'
import { ventPose } from './prism'
import { rangerFit } from './rangerFit'
import { shotInterval } from './thermal'

const { sin, cos, PI } = Math
const socket = new T.Vector3()

// Author the wrist path first. Each side can recoil, cool and reload without
// moving its partner. Keep the arm inside its reach before placing the prop.
export function posePairedHand(
  r: ReturnType<typeof hamster>,
  m: Motion,
  p: Pilot,
  t: number,
  side: number,
  shoulder: T.Vector3,
  wrist: T.Vector3,
) {
  const left = side < 0
  const armory = left ? r.offhand : r.held
  const { kind, ammo } = p.slots[left ? 1 - p.slot : p.slot]
  const { cool, reload } = left ? p.offhand : p
  const timing = gear[kind]
  const cell = kind === 'aurora' || kind === 'flux' ? handCell(p, kind, left) : undefined
  const interval = kind === 'aurora' ? shotInterval(kind, cell?.charge ?? 0) : timing.delay
  const age = cool ? Math.max(0, interval * dualDelay - cool) : Infinity
  const progress = reload ? 1 - reload / timing.reload : 0
  const pip = kind === 'pistol' ? pipMotion(progress, age, !ammo) : undefined
  const vent =
    kind === 'aurora'
      ? ventPose(kind, cell?.vent ?? 0)
      : kind === 'flux'
        ? ventLift(cell?.vent ?? 0)
        : 0
  const kick = pip?.kick ?? Math.max(0, 1 - age / 0.125) ** 2
  armory.show(kind, ammo, t, kick, progress, age, 0, cell)

  const rise = m.dualDraw
  const draw = 1 - rise * rise * (3 - 2 * rise)
  const low = 1 - m.ready
  const swing = side * sin(m.phase - 0.39) * m.stride * (0.32 + 0.68 * low)
  const aim = 0.9 * p.pitch - 0.86 * r.body.rotation.x
  const turn = pip?.turn ?? sin(PI * progress)
  const lift = left ? draw : 0
  const reach = 0.67 - 0.102 * low - 0.104 * kick - 0.18 * turn - 0.12 * vent - 0.19 * lift
  wrist
    .set(
      side * (0.043 + 0.056 * low + 0.098 * vent + 0.15 * turn + 0.084 * lift),
      reach * sin(aim) -
        0.124 -
        0.173 * low -
        0.13 * m.sprint -
        0.34 * lift +
        0.048 * kick +
        0.107 * turn +
        0.036 * swing +
        0.012 * sin(t * 2.4 + side * 0.36),
      -reach * cos(aim) + 0.095 * swing,
    )
    .clampLength(0, 2 * rangerFit.armLink - 0.014)
    .add(shoulder)

  const { group } = armory
  group.scale.setScalar(kind === 'pulse' ? 0.68 : 0.735)
  group.rotation.set(
    aim -
      0.216 * low -
      0.24 * m.sprint -
      0.8 * lift +
      0.077 * swing +
      (pip ? 0.29 : 0.163) * kick +
      0.37 * turn +
      0.24 * vent,
    -r.body.rotation.y - m.lead + side * (0.039 - 0.067 * low - 0.132 * turn),
    -side *
      (0.062 + 0.11 * low + 0.37 * vent + 0.57 * turn + 0.29 * lift - 0.52 * (pip?.flip ?? 0)),
  )
  // The Pulse has a recessed grip and is already scaled inside armory().
  socket.set(side * 0.036, kind === 'pulse' ? -0.15 : -0.211, kind === 'pulse' ? 0 : 0.092)
  socket.multiplyScalar(group.scale.x).applyQuaternion(group.quaternion)
  group.position.copy(wrist).sub(socket)
}
