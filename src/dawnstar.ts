import * as T from 'three'
import { contactTime, strikeTime } from './crownwing'
import { Plating } from './plating'
import { pivot } from './sculpt'
import type { Shapes } from './shapes'

const gold = '#ffad31',
  rim = '#ffe5a0',
  night = '#182744',
  pearl = '#f6ffff',
  jade = '#007565'
const length = 8.75
const { smoothstep, lerp } = T.MathUtils

// The flying crest on the guard echoes the two folding wings. All facets
// and inlays are baked together, with a second pass for the luminous veins.
function regalia(sword: T.Group) {
  const s = new Plating(1),
    light = new Plating(1)
  s.cylinder(0, -0.06, 0, 0.16, 2.38, night, 0.16, 10)
  for (const y of [-1.17, -0.82, 0.77, 1.02]) s.cylinder(0, y, 0, 0.22, 0.14, gold, 0.22, 10)
  s.piece(new T.OctahedronGeometry(0.37), 0, -1.34, 0, gold).scale.y = 1.38
  s.plate(
    0,
    0,
    0,
    pearl,
    [
      [1.32, 0.34, 0.11],
      [2.28, 0.78, 0.25],
      [2.76, 0.59, 0.23],
      [6.91, 0.4, 0.17],
      [length, 0.012, 0.012],
    ],
    0.92,
  )
  // Two opposed faces keep the enamel readable from either camera.
  for (const side of [-1, 1]) {
    s.plate(
      0,
      0,
      side * 0.14,
      night,
      [
        [1.52, 0.28, 0.1],
        [2.29, 0.5, 0.16],
        [2.67, 0.33, 0.14],
        [6.54, 0.18, 0.08, -side * 0.024],
        [7.74, 0.008, 0.01, -side * 0.04],
      ],
      0.86,
    )
    s.plate(0, 0, side * 0.21, gold, [
      [1.48, 0.26, 0.1],
      [2.34, 0.36, 0.12],
      [3.58, 0.01, 0.02, side * 0.04],
    ])
    light.plate(0, 0, side * 0.28, '#84fff9', [
      [2.4, 0.015, 0.05],
      [3.02, 0.123, 0.05],
      [6.56, 0.065, 0.025, -side * 0.076],
      [7.5, 0.008, 0.01, -side * 0.135],
    ])
    for (const y of [2.12, 3.8, 4.35, 4.9]) {
      const w = y === 2.12 ? 0.35 : 0.14
      light.box(0, y, side * (0.39 - y * 0.018), w, w, 0.046, '#fff6b8').rotation.z = Math.PI / 4
    }
    s.plate(side * 0.27, 1.11, 0, gold, [
      [-0.45, 0.23, 0.21],
      [0.44, 0.36, 0.26],
      [1.23, 0.22, 0.18],
      [2.04, 0.014, 0.025],
    ]).rotation.z = -side * 1.17
    s.plate(side * 0.62, 1.22, 0, jade, [
      [-0.22, 0.21, 0.26],
      [0.29, 0.24, 0.31],
      [1.32, 0.02, 0.06],
    ]).rotation.z = -side * 0.87
    s.plate(side * 0.77, 1.14, 0, rim, [
      [0, 0.18, 0.22],
      [0.62, 0.16, 0.16],
      [1.33, 0.008, 0.034],
    ]).rotation.z = -side * 1.89
    s.plate(side * 0.34, 1.36, 0, gold, [
      [0, 0.08, 0.27],
      [0.47, 0.19, 0.23],
      [1.56, 0.008, 0.024],
    ]).rotation.z = -side * 0.49
    s.piece(new T.TorusGeometry(0.49, 0.104, 6, 24), 0, 1.25, side * 0.31, rim)
    light.piece(new T.OctahedronGeometry(0.42), 0, 1.25, side * 0.38, '#ff5532').scale.y = 1.24
    light.piece(new T.OctahedronGeometry(0.18), 0, 1.26, side * 0.66, '#fff5b3')
  }
  s.finish(sword, true)
  return light.lights(sword)
}

// The parked proxy shares the same broad silhouette at the far end of the valley.
export function distantDawnstar(s: Shapes) {
  s.cylinder(6.32, 5.25, -2.14, 0.05, 7.36, pearl, 0.6, 4).rotation.set(0, 0.31, -0.92, 'YXZ')
  s.box(3.77, 3.26, -1.32, 3.46, 0.34, 0.31, gold).rotation.z = -0.92
}

// The pose crosses the forward axis on the simulation's contact tick.
// Recovery returns to guard without unwinding the entire Cyclone spin.
export function bladePose(
  progress: number,
  combo: number,
  flight: number,
  dive: number,
  walk: number,
  carry: number,
) {
  const contact = contactTime / strikeTime
  const cut = smoothstep(progress, contact - 0.18, contact + 0.18)
  // The return stroke starts on the side where the opening cut ended.
  const windup = smoothstep(progress, 0, 0.18)
  const release = 1 - smoothstep(progress, 0.56, 1)
  const weight =
    combo === 1
      ? windup * lerp(release, 1, carry)
      : combo === 2
        ? lerp(carry, 1, windup) * release
        : windup * release
  const spin = combo === 3 ? 2 * Math.PI * smoothstep(progress, 0.08, 0.87) : 0
  const across = combo === 2 ? 1 - cut : cut
  const sweep = combo === 3 ? 0.1 : 0.14 + across * (Math.PI - 0.28)
  const slope = combo === 3 ? 1.77 : 1.92 + (across - 0.5) * 1.04
  const guard = lerp(0.31, -0.72, flight)
  return {
    azimuth: lerp(lerp(guard, 1.19, dive), sweep, weight) + spin,
    tilt: lerp(lerp(lerp(0.92 + walk * 0.12, 1.65, flight), 3.05, dive), slope, weight),
    weight,
    trail: windup * release,
    across,
    cut,
    spin,
  }
}

// Sample the blade in world space so the wake trails the hand even while
// turning or boosting. The strip stays allocated and fades out in 140 ms.
function afterglow(group: T.Group, sword: T.Group) {
  const count = 16
  const history = Array.from({ length: count }, () => ({
    base: new T.Vector3(),
    tip: new T.Vector3(),
    time: -1,
  }))
  const geometry = new T.BufferGeometry(),
    indices: number[] = []
  const positions = new T.BufferAttribute(new Float32Array(count * 9), 3)
  const colors = new T.BufferAttribute(new Float32Array(count * 9), 3)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', colors)
  for (let i = 0; i < count - 1; i++)
    for (let j = 0; j < 2; j++) {
      const a = 3 * i + j
      indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3)
    }
  geometry.setIndex(indices)
  const strip = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    }),
  )
  strip.material.forceSinglePass = true
  strip.frustumCulled = false
  strip.visible = false
  group.add(strip)
  const inverse = new T.Quaternion(),
    point = new T.Vector3()
  let last = -1,
    head = 0
  return (time: number, strength: number, finisher: boolean) => {
    if (strength < 0.001) {
      strip.visible = false
      last = -1
      return
    }
    if (time - last > 0.14) for (const sample of history) sample.time = -1
    if (time - last >= 1 / 100) {
      head = (head + 1) % count
      last = time
    }
    const current = history[head]
    current.time = time
    sword.localToWorld(current.base.set(0, 2.1, 0))
    sword.localToWorld(current.tip.set(0, length, 0))
    inverse.copy(group.quaternion).invert()
    let sample = current
    for (let i = 0; i < count; i++) {
      const prev = history[(head - i + count) % count]
      if (prev.time >= 0) sample = prev
      const fade = Math.max(0, 1 - (time - sample.time) / 0.14) ** 1.5 * strength
      for (let j = 0; j < 3; j++) {
        const at = i * 3 + j
        point
          .copy(sample.base)
          .lerp(sample.tip, j === 0 ? 0 : j === 1 ? 0.91 : 1)
          .sub(group.position)
          .applyQuaternion(inverse)
        positions.setXYZ(at, point.x, point.y, point.z)
        const alpha = fade * (j === 0 ? 0 : j === 1 ? 0.54 : 1)
        colors.setXYZ(
          at,
          alpha * (finisher ? 1 : 0.16),
          alpha * (finisher ? 0.55 : 0.92),
          alpha * (finisher ? 0.085 : 1),
        )
      }
    }
    positions.needsUpdate = colors.needsUpdate = true
    strip.visible = true
  }
}

export function dawnstar(group: T.Group, chest: T.Group, shoulder: T.Group, elbow: T.Group) {
  const sword = pivot(group)
  sword.name = 'Dawnstar'
  const veins = regalia(sword),
    trail = afterglow(group, sword)
  return (
    pose: ReturnType<typeof bladePose>,
    combo: number,
    time: number,
    dive: number,
    clearance: number,
  ) => {
    // Resolve the animated fist in chassis space. Wrist rotation remains
    // independent of the shoulder and elbow, including through a full turn.
    sword.position
      .set(0, -2.34, -0.09)
      .applyQuaternion(elbow.quaternion)
      .add(elbow.position)
      .applyQuaternion(shoulder.quaternion)
      .add(shoulder.position)
      .applyQuaternion(chest.quaternion)
      .add(chest.parent!.position)
    const limit = Math.acos(-Math.min(1, Math.max(0, sword.position.y + clearance - 0.12) / length))
    sword.rotation.set(0, pose.azimuth, -Math.min(limit, pose.tilt), 'YZX')
    const power = pose.trail + dive * 0.6
    veins.material.color.setScalar(1 + power * 1.8)
    trail(time, power, combo === 3)
  }
}
