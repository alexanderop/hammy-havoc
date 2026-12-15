import * as T from 'three'
import { beat, phrase } from './heartbeat'
import type { hamster } from './hamster'
import type { Motion } from './motion'
import { rangerFit, torsoBase } from './rangerFit'
import { add, aim, pt, trace, type Pilot } from './arena'
import type { Terrain } from './basinLayout'

// Camera angles are relative to the dancer's facing. Try both shoulders
// if there's a wall between the face and the preferred camera position.
export function danceCamera(p: Pilot, yaw: number, blocks: Terrain, aspect: number) {
  const focus = add(p.p, pt(0, 1.42))
  const radius = Math.max(3.9, 2.45 / aspect)
  let distance = 0,
    dir = aim(yaw, 0)
  for (const angle of [0, 0.78, -0.78, 1.55, -1.55, Math.PI]) {
    const ray = aim(yaw + angle + 0.19 * Math.sin((2 * Math.PI * p.dance) / phrase), 0.105)
    const room = trace(focus, ray, blocks, radius, 0.24)
    if (room > distance) {
      dir = ray
      distance = room
    }
    if (room >= radius) break
  }
  return { eye: add(focus, dir, distance), focus, distance }
}

// Wrist positions relative to the chest center at shoulder height.
// Sharper hits alternate with longer sweeps. Mirror on the second eight.
type Hand = [x: number, y: number, z: number]
type Count = [time: number, left: Hand, right: Hand, twist: number, lean: number, drop: number]
const heart: Count = [0, [-0.146, 0, -0.57], [0.146, 0, -0.57], 0, 0, 0.06]
const counts: Count[] = [
  heart,
  [0.46, [-0.29, -0.25, -0.52], [0.29, -0.25, -0.52], 0.06, 0, 0.16],
  [1, [-0.94, 0.48, -0.16], [0.88, -0.49, -0.24], 0.34, -0.22, 0.02],
  [1.32, [-0.89, 0.43, -0.21], [0.79, -0.38, -0.31], 0.25, -0.18, 0.06],
  [2, [-0.34, 0.52, -0.39], [-0.12, 0.12, -0.57], -0.42, 0.15, 0.19],
  [2.55, [0.09, -0.19, -0.52], [0.76, 0.39, -0.28], -0.25, 0.21, 0.11],
  [3, [0.16, 0.05, -0.56], [-0.17, -0.19, -0.52], 0, 0, 0.22],
  [3.42, [0.13, 0.11, -0.57], [-0.18, -0.11, -0.54], 0.15, 0, 0.13],
  [4, [-1.11, 0.11, -0.17], [1.11, 0.11, -0.17], 0, -0.08, 0],
  [4.52, [-0.71, 0.45, -0.33], [0.75, 0.43, -0.34], 0.26, -0.16, 0.15],
  [5, [-0.3, 0.77, -0.11], [0.27, 0.75, -0.12], 0.27, -0.22, 0.025],
  [5.43, [-0.37, 0.68, -0.28], [0.65, -0.53, -0.17], -0.22, 0.16, 0.09],
  [6, [-0.78, -0.51, -0.3], [0.93, 0.43, -0.2], -0.38, 0.23, 0.16],
  [6.54, [-0.54, -0.32, -0.43], [0.62, 0.13, -0.56], -0.19, 0.1, 0.15],
  [7, heart[1], heart[2], 0, 0, 0.025],
  [7.56, [-0.145, 0.085, -0.68], [0.145, 0.085, -0.68], 0, 0, 0.08],
  [8, heart[1], heart[2], 0, 0, heart[5]],
]

const { sin, cos, PI } = Math
export function dancePose(age: number) {
  const count = (age % phrase) / beat
  const side = count < 8 ? 1 : -1
  const t = count % 8
  let index = 1
  while (counts[index][0] < t) index++
  const a = counts[index - 1],
    b = counts[index]
  const u = (t - a[0]) / (b[0] - a[0])
  const mix = (x: number, y: number) => x + (y - x) * u * u * (3 - 2 * u)
  function hand(k: number) {
    const j = k * side < 0 ? 1 : 2
    return new T.Vector3(
      side * mix(a[j][0], b[j][0]),
      rangerFit.shoulders - torsoBase + mix(a[j][1], b[j][1]),
      mix(a[j][2], b[j][2]),
    )
  }
  const pulse = sin(PI * t) ** 2
  const sway = sin(PI * (count - 0.22))
  const lean = side * mix(a[4], b[4])
  const turn = side * mix(a[3], b[3])
  const drop = mix(a[5], b[5]) + 0.047 * pulse
  const bloom = T.MathUtils.smoothstep(t, 6.65, 7.08) * (1 - T.MathUtils.smoothstep(t, 7.64, 8))
  return { hand, pulse, sway, lean, turn, drop, bloom, t, side }
}
export type DancePose = ReturnType<typeof dancePose>

export function heartLight() {
  const points = Array.from({ length: 48 }, (_, i) => {
    const a = (2 * PI * i) / 48
    return new T.Vector3(
      sin(a) ** 3,
      (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a) + 2) / 16,
      0,
    )
  })
  const curve = new T.CatmullRomCurve3(points, true)
  const heart = new T.Group()
  for (const [radius, opacity] of [
    [0.15, 0.22],
    [0.082, 1],
    [0.04, 1],
  ]) {
    heart.add(
      new T.Mesh(
        new T.TubeGeometry(curve, 64, radius, 6, true),
        new T.MeshBasicMaterial({
          color: radius < 0.05 ? '#fff1fd' : '#ff2379',
          transparent: true,
          opacity,
          depthWrite: false,
          toneMapped: false,
        }),
      ),
    )
  }
  return heart
}

export function danceBody(r: ReturnType<typeof hamster>, m: Motion, pose: DancePose) {
  const { sway, lean, turn, drop, pulse, t, bloom } = pose
  const { body, head, pelvis } = r
  const blend = (x: number, y: number) => x + (y - x) * m.danceWeight
  body.position.set(
    blend(body.position.x, 0.172 * sway - 0.15 * lean),
    blend(body.position.y, rangerFit.hips - 0.087 - drop),
    blend(body.position.z, 0.08 + drop * 0.28),
  )
  pelvis.position.copy(body.position)
  pelvis.rotation.set(
    blend(pelvis.rotation.x, -0.07),
    blend(pelvis.rotation.y, -0.46 * turn + 0.12 * sway),
    blend(pelvis.rotation.z, 0.132 * sway),
    'YXZ',
  )
  body.rotation.set(
    blend(body.rotation.x, -0.02 - 0.52 * drop + 0.068 * cos(PI * t * 2)),
    blend(body.rotation.y, turn),
    blend(body.rotation.z, lean - 0.076 * sway),
  )
  head.rotation.set(
    blend(head.rotation.x, 0.065 - 0.186 * pulse),
    blend(head.rotation.y, -turn * 0.72 + 0.19 * sin(PI * t - 0.46)),
    blend(head.rotation.z, -lean * 0.35 + 0.11 * sway),
  )
  if (bloom > 0 && r.heart.children.length === 0) r.heart.add(heartLight())
  r.heart.visible = bloom > 0
  r.heart.position.set(0, 1.56 + 0.08 * pulse, -0.8)
  r.heart.scale.setScalar((0.19 + 0.05 * pulse) * bloom * m.danceWeight)
}

export function danceFoot(foot: T.Group, k: number, pose: DancePose, weight: number) {
  const { t, side } = pose
  // Each plant spans the opposite leg's entire tap. Lift the inside knee
  // on the fourth count and replace it before the overhead reach.
  const shift = k * side
  const tap = (center: number, width: number) => Math.max(0, 1 - Math.abs(t - center) / width)
  const lift = sin((PI / 2) * tap(shift > 0 ? 1.53 : 5.51, 0.5)) ** 2
  const knee = sin((PI / 2) * tap(shift > 0 ? 3.86 : 2.67, 0.54)) ** 2
  const x = k * (0.337 + 0.214 * lift - 0.117 * knee)
  const y = rangerFit.ankle + 0.133 * lift + 0.385 * knee
  const z = 0.071 * k - 0.218 * lift - 0.302 * knee
  foot.position.lerp(new T.Vector3(x, y, z), weight)
  foot.rotation.x += (-0.15 * lift - 0.41 * knee - foot.rotation.x) * weight
  foot.rotation.y += (-k * (0.17 + 0.23 * lift) - foot.rotation.y) * weight
}
