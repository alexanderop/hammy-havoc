import { ionWake } from './ionWake'
import { stroke, bloomMotion } from './gearMotion'
import * as T from 'three'
import { type Prop, both } from './prop'
import { gear, bloom } from './equipment'
import type { Orb } from './arena'

const edge = (i: number) => [Math.cos((i * Math.PI) / 3), 0.29, Math.sin((i * Math.PI) / 3)]

// Six faces meet at an off-centre tip. Paint the facets from within so they
// keep their colour even in shadow.
function petal() {
  const vertices: number[] = [],
    colors: number[] = []
  const shades = ['#ff4bb6', '#c0239c', '#ff76f2', '#fff0ff', '#ff94e7', '#f323ae']
  for (let i = 0; i < 6; i++) {
    vertices.push(...edge(i + 1), ...edge(i), 0, 1, 0.45, ...edge(i), ...edge(i + 1), 0, 0, 0)
    for (const c of [shades[i], shades[i], '#fff5ff', '#9f1888', shades[i], '#581664'])
      colors.push(...new T.Color(c).toArray())
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geo
}
export function starbloom(s: Prop) {
  const plum = '#321c51',
    jade = '#128884',
    mint = '#5ffae1',
    pearl = '#fff1d2',
    gold = '#ecaf64'
  s.shell(
    plum,
    [
      [-1.22, 0.092, 0.018, 0.144],
      [-0.84, 0.148, -0.046, 0.192],
      [-0.4, 0.238, -0.176, 0.195],
      [0.09, 0.22, -0.13, 0.17],
      [0.44, 0.121, -0.051, 0.111],
    ],
    0,
    0.51,
  )
  s.shell('#211334', [
    [0, 0.076, -0.14, 0],
    [0.084, 0.093, -0.37, 0],
    [0.228, 0.084, -0.39, 0],
    [0.266, 0.059, -0.34, 0],
  ])
  s.band(gold, 0, 0.085, -1.207, 0.106, 0.075, 0.123, 8)
  s.light.ball(0, 0.085, -1.25, 0.078, 0.078, 0.033, '#ff70df')
  for (const k of both) {
    // Swept shell lobes wrap around a luminous seam.
    s.shell(
      jade,
      [
        [-1.32, 0.014, 0.141, 0.155],
        [-1.01, 0.075, -0.002, 0.178],
        [-0.72, 0.106, -0.087, 0.231],
        [-0.31, 0.137, -0.144, 0.19],
        [0.1, 0.111, -0.079, 0.124],
        [0.35, 0.033, -0.02, 0.068],
      ],
      k * 0.134,
      0.55,
    )
    s.shell(
      pearl,
      [
        [-1.17, 0.016, 0.112, 0.126],
        [-0.84, 0.05, 0.01, 0.144],
        [-0.54, 0.079, -0.104, 0.056],
        [-0.31, 0.082, -0.138, 0.006],
        [0.24, 0.012, 0.033, 0.054],
      ],
      k * 0.195,
    )
    for (let i = 0; i < 5; i++) {
      const z = -0.59 + 0.119 * i
      s.light.ball(
        k * (0.266 - 0.007 * Math.abs(2 - i)),
        0.028 + 0.012 * Math.cos(i),
        z,
        0.013,
        0.015,
        0.025,
        mint,
        8,
      )
    }
    s.shell(
      gold,
      [
        [-0.95, 0.011, 0.146, 0.158],
        [-0.56, 0.032, 0.167, 0.209],
        [-0.17, 0.028, 0.149, 0.188],
        [0.26, 0.013, 0.089, 0.127],
      ],
      k * 0.124,
    )
    s.light.box(k * 0.156, 0.045, 0.29, 0.026, 0.03, 0.14, mint).rotation.y = -0.35 * k
  }
  s.band(gold, 0, 0.035, 0.391, 0.156, 0.094, 0.142, 8)
  s.band(plum, 0, 0.035, 0.444, 0.132, 0.044, 0.12, 8)
  s.meter(0, 0.035, 0.469, 0.164, 0.147)
  const geometry = petal(),
    material = new T.MeshBasicMaterial({ vertexColors: true })
  // The petals show magazine charge, independent of the detonation threshold.
  const perPetal = 3
  const petals = Array.from({ length: gear.bloom.size / perPetal }, (_, i) => {
    const x = (i % 2 ? 1 : -1) * 0.073
    const z = -0.812 + i * 0.174
    const y = 0.192 - 0.076 * (i / 6) ** 2
    s.cylinder(x, y, z, 0.091, 0.046, gold, 0.103, 8)
    s.cylinder(x, y + 0.026, z, 0.074, 0.04, plum, 0.078, 8)
    s.light.cylinder(x, y + 0.05, z, 0.06, 0.013, '#ff7cdf', 0.065, 8)
    const gem = new T.Mesh(geometry, material)
    gem.name = 'Starbloom petal ' + i
    gem.position.set(x, y + 0.044, z)
    s.group.add(gem)
    return gem
  })
  const glitter = s.hero ? ionWake(s.group, 'bloom') : undefined
  const animate = (time: number, ammo: number, reload: number, age: number) => {
    const kick = Math.max(0, 1 - age / 0.115)
    const { fold, open } = bloomMotion(reload)
    glitter?.(time, open, 0, 0.205, -0.3)
    petals.forEach((gem, i) => {
      const burst = stroke(reload - 0.049 * i, 0.294, 0.45, 0.635)
      const ripple = stroke(age, i * 0.008, 0.026 + i * 0.008, 0.106 + i * 0.008)
      const lift = Math.min(1, Math.max(0, (reload - 0.34 - i * 0.054) * 6))
      const charge = Math.max(lift, Math.min(1, Math.max(0, (ammo + kick) / perPetal - i)))
      const fan = i % 2 ? 1 : -1
      const wave = Math.sin(time * 3 + i * 0.92)
      gem.rotation.set(
        0.12 + 0.097 * i + 0.24 * ripple - 0.31 * burst,
        0.14 * wave,
        -fan * (0.23 + 0.056 * i + 0.05 * wave + 0.52 * burst + 0.24 * fold),
      )
      gem.scale.set(
        0.068,
        0.024 +
          (1 - 0.86 * fold + 0.54 * burst - 0.22 * ripple) *
            charge *
            (0.325 + 0.17 * Math.sin((i * Math.PI) / 6) + wave * 0.014),
        0.069,
      )
    })
  }
  animate(0, gear.bloom.size, 0, Infinity)
  s.motion((time, _kick, reload, ammo, age) => animate(time, ammo, reload, age))
}

// Batch every flying and embedded shard into one draw, including its tail.
export class CrystalField {
  readonly mesh = new T.InstancedMesh(petal(), new T.MeshBasicMaterial({ vertexColors: true }), 512)
  private pose = new T.Object3D()
  private axis = new T.Vector3(0, 1, 0)
  private direction = new T.Vector3()
  constructor() {
    this.mesh.frustumCulled = false
    this.mesh.count = 0
  }
  update(orbs: Orb[], hidePilot: number | undefined) {
    const { mesh, pose, direction } = this
    mesh.count = 0
    for (const o of orbs) {
      if (o.kind !== 'bloom' || o.attached === hidePilot) continue
      const stuck = o.attached !== -1
      // Skip the first metre of local flight inside the first-person camera.
      if (!stuck && o.owner === hidePilot && (bloom.flight - o.time) * bloom.speed < 1.6) continue
      const angle = o.id * 2.4
      if (stuck)
        direction
          .set(Math.cos(angle), 0.42 + 0.38 * Math.sin(angle * 3), Math.sin(angle))
          .normalize()
      else direction.set(o.v.x, o.v.y, o.v.z).normalize()
      pose.quaternion.setFromUnitVectors(this.axis, direction)
      pose.position
        .set(o.p.x, o.p.y, o.p.z)
        .addScaledVector(direction, stuck ? (o.attached === -2 ? 1.18 : 0.36) : -0.54)
      pose.scale.set(0.072, stuck ? 0.59 : 0.54, 0.072).multiplyScalar(Math.min(1, o.time * 6))
      pose.updateMatrix()
      mesh.setMatrixAt(mesh.count++, pose.matrix)
      if (!stuck) {
        pose.position.addScaledVector(direction, -0.87)
        pose.scale.set(0.026, 1.05, 0.026)
        pose.updateMatrix()
        mesh.setMatrixAt(mesh.count++, pose.matrix)
      }
    }
    if (mesh.count) mesh.instanceMatrix.needsUpdate = true
  }
}
