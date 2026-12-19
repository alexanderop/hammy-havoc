import { reach } from './grappleView'
import type { Grapple } from './sim/grapple'
import * as T from 'three'
import { hardSurface } from './finish'
import { pivot } from './sculpt'
import { Plating } from './plating'
import { alloy, black, graphite, hardware, orange, rubber, steel } from './prop'
import { gripScale, release, throwMotion, travelDuration } from './grenadeMotion'

// The regular support glove is molded around a fore-end. This one has a
// separate wrist and two joints per finger so it can let go of the shell.
export function throwingGlove(paint: string) {
  const group = new T.Group()
  group.visible = false
  const arm = pivot(group)
  const wrist = pivot(group)
  const socket = pivot(wrist, 0, 0.175, -0.19)
  const plate = new Plating(1, hardware)
  const armor = (parent: T.Group) => {
    const mesh = plate.pbr(parent, hardware)
    if (parent === arm || parent === wrist) hardSurface(mesh, 0.72)
    mesh.castShadow = false
  }
  plate.cylinder(0, -0.84, 0, 0.12, 1.76, black, 0.205)
  plate.plate(0, 0, 0, paint, [
    [-1.27, 0.211, 0.21],
    [-1.11, 0.215, 0.206],
    [-0.48, 0.169, 0.185],
    [-0.33, 0.133, 0.152],
  ])
  plate.plate(0, 0, 0, graphite, [
    [-1.07, 0.143, 0.035, 0.19],
    [-0.99, 0.148, 0.035, 0.19],
    [-0.58, 0.111, 0.028, 0.175],
    [-0.53, 0.09, 0.019, 0.17],
  ])
  for (let i = 0; i < 4; i++) {
    plate.box(0, -0.66 - i * 0.079, 0.207 + i * 0.005, 0.153, 0.047, 0.014, black, 0.006)
    plate.box(
      0,
      -0.657 - i * 0.079,
      0.216 + i * 0.005,
      0.12,
      0.021,
      0.008,
      i === 0 ? '#64efff' : steel,
      0.003,
    )
  }
  for (const k of [-1, 1]) {
    plate.box(0.156 * k, -0.824, 0.114, 0.039, 0.654, 0.073, paint, 0.016).rotation.z = k * 0.068
    plate.box(0.106 * k, -0.507, 0.139, 0.03, 0.064, 0.026, alloy, 0.005)
  }
  for (const k of [-1, 1]) {
    plate.box(0.147 * k, -0.076, 0, 0.027, 0.084, 0.115, graphite, 0.012)
    plate.box(0.163 * k, -0.076, 0, 0.012, 0.038, 0.082, alloy, 0.006)
    plate.box(0.124 * k, -0.077, 0.083, 0.03, 0.093, 0.022, black, 0.005).rotation.y = -0.69 * k
    plate.box(0.178 * k, -0.735, 0, 0.029, 0.531, 0.138, graphite, 0.013).rotation.z = 0.069 * k
    for (let i = 0; i < 3; i++)
      plate.box(
        (0.187 + i * 0.006) * k,
        -0.641 - i * 0.087,
        0,
        0.014,
        0.043,
        0.086,
        i === 2 ? orange : black,
        0.005,
      )
  }
  for (let i = 0; i < 4; i++)
    plate.cylinder(0, -0.188 - i * 0.043, 0, 0.14 + i * 0.003, 0.03, graphite)
  plate.cylinder(0, -0.148, 0, 0.154, 0.042, orange)
  plate.cylinder(0, -0.075, 0, 0.143, 0.107, paint, 0.158, 12)
  plate.box(0, -0.075, 0.147, 0.16, 0.084, 0.027, graphite, 0.012)
  for (const x of [-0.047, 0, 0.047]) plate.box(x, -0.075, 0.162, 0.02, 0.041, 0.01, alloy, 0.003)
  armor(arm)

  const launcher = pivot(arm, 0, -0.32, 0.19)
  plate.box(0, 0, 0, 0.244, 0.48, 0.135, graphite, 0.037)
  plate.box(0, -0.032, 0.068, 0.154, 0.33, 0.038, black, 0.013)
  for (const sign of [-1, 1]) {
    plate.box(sign * 0.105, 0.015, 0.06, 0.028, 0.37, 0.054, alloy, 0.009)
    for (let i = 0; i < 3; i++)
      plate.box(sign * 0.038, -0.119 + i * 0.07, 0.092, 0.05, 0.032, 0.013, '#59f7ff', 0.004)
  }
  plate.cylinder(0, 0.205, 0.024, 0.097, 0.13, black)
  plate.cylinder(0, 0.264, 0.024, 0.089, 0.042, orange)
  plate.cylinder(0, 0.288, 0.024, 0.059, 0.018, steel)
  armor(launcher)
  const nozzle = pivot(launcher, 0, 0.3, 0.024)

  plate.ball(0, 0.014, 0, 0.119, 0.11, 0.108, rubber)
  plate.box(0, 0.126, 0, 0.286, 0.26, 0.144, rubber, 0.055)
  plate.plate(0, 0, 0, paint, [
    [0.031, 0.084, 0.031, 0.077],
    [0.124, 0.137, 0.038, 0.083],
    [0.212, 0.123, 0.028, 0.076],
  ])
  plate.box(0, 0.13, 0.123, 0.095, 0.117, 0.019, graphite, 0.014)
  for (const y of [0.105, 0.145]) plate.box(0, y, 0.135, 0.067, 0.017, 0.009, alloy, 0.003)
  armor(wrist)
  const fingers = [0.8, 0.97, 1.04, 0.94].map((length, i) => {
    const base = pivot(wrist, (i - 1.5) * 0.07, 0.22, 0)
    base.scale.y = length
    const tip = pivot(base, 0, 0.121, 0)
    plate.box(0, 0.056, 0, 0.067, 0.168, 0.08, rubber, 0.026)
    plate.box(0, 0.045, 0.035, 0.063, 0.096, 0.039, paint, 0.016)
    plate.box(0, 0.104, 0.03, 0.056, 0.014, 0.022, steel, 0.005)
    armor(base)
    plate.box(0, 0.043, 0, 0.063, 0.124, 0.073, rubber, 0.023)
    plate.box(0, 0.035, 0.036, 0.054, 0.064, 0.019, graphite, 0.009)
    plate.box(0, 0.122, -0.011, 0.06, 0.089, 0.063, black, 0.024).rotation.x = -0.26
    plate.box(0, 0.12, 0.016, 0.047, 0.054, 0.015, paint, 0.008).rotation.x = -0.26
    armor(tip)
    return { base, tip }
  })
  const thumb = pivot(wrist, 0.102, 0.066, -0.014)
  plate.ball(0, 0.037, 0, 0.062, 0.099, 0.06, rubber)
  plate.box(0, 0.07, 0.044, 0.088, 0.124, 0.043, paint, 0.02)
  plate.box(0, 0.167, -0.021, 0.087, 0.144, 0.086, rubber, 0.032).rotation.x = -0.43
  plate.box(0, 0.162, 0.019, 0.069, 0.084, 0.023, graphite, 0.012).rotation.x = -0.43
  armor(thumb)
  const down = new T.Vector3(0, -1, 0)
  const axis = new T.Vector3()
  function draw(remaining: number, aspect: number, visible: boolean, hook?: Grapple) {
    launcher.visible = false
    const extension = reach(hook)
    if (visible && hook && extension && !remaining) {
      group.visible = launcher.visible = true
      const width = Math.min(1, aspect * 0.72)
      const kick =
        Math.exp(-Math.max(0, hook.age - 0.09) * 15) * Math.sin(Math.max(0, hook.age - 0.09) * 35)
      const brace = T.MathUtils.smoothstep(hook.age, hook.flight, hook.flight + 0.15)
      wrist.position.set(
        (-0.32 + 0.105 * extension - 0.06 * brace) * width,
        -0.46 + 0.396 * extension - 0.017 * brace + 0.023 * kick,
        -0.29 - 0.27 * extension + 0.062 * kick,
      )
      wrist.scale.setScalar(gripScale)
      wrist.rotation.set(-1.25 + 0.23 * kick, 0.17, 0.58 - 0.34 * extension, 'ZXY')
      for (const [i, { base, tip }] of fingers.entries()) {
        base.rotation.set(-1.25 * extension, -0.055 * (i - 1), 0.025 * (1.5 - i))
        tip.rotation.x = -1.42 * extension
      }
      thumb.rotation.set(-1.14, 0.58, -0.21)
      arm.position.copy(wrist.position)
      axis.set(-0.47 * width, -0.195, -0.035).sub(arm.position)
      arm.scale.set(gripScale, axis.length() / 1.42, gripScale)
      arm.quaternion.setFromUnitVectors(down, axis.normalize())
      arm.rotateY(-0.36)
      return
    }
    group.visible = false
    if (!visible || !remaining) return
    const { age, lift, drive, open, follow } = throwMotion(remaining)
    group.visible = age > 0.02 && age < release + travelDuration
    if (!group.visible) return
    const width = Math.min(1, 0.235 + aspect * 0.52)
    wrist.position.set(
      (-0.213 - 0.033 * lift + 0.175 * drive - 0.075 * follow) * width,
      -0.441 + 0.486 * lift - 0.158 * drive - 0.43 * follow,
      -0.352 + 0.011 * lift - 0.255 * drive + 0.205 * follow,
    )
    wrist.scale.setScalar(gripScale)
    wrist.rotation.set(
      -0.02 - 0.98 * open - 0.47 * follow,
      -1.98 + 1.79 * open,
      -0.13 - 0.54 * drive - 0.16 * open,
      'ZXY',
    )
    for (const [i, { base, tip }] of fingers.entries()) {
      base.rotation.y = 0
      base.rotation.x = -0.84 + 0.89 * open - 0.045 * Math.abs(i - 2)
      base.rotation.z = (1.5 - i) * (0.03 + 0.113 * open)
      tip.rotation.x = -1.24 + 1.095 * open
    }
    thumb.rotation.set(-1.37 + 1.17 * open, 0.28, -0.57 - 0.56 * open)
    arm.position.copy(wrist.position)
    axis.set(-0.438 * width, -0.361 - 0.14 * follow, -0.047).sub(arm.position)
    arm.scale.set(gripScale, axis.length() / 1.42, gripScale)
    arm.quaternion.setFromUnitVectors(down, axis.normalize())
    arm.rotateY(-0.48 + 0.42 * drive)
  }
  return { group, draw, socket, nozzle }
}
