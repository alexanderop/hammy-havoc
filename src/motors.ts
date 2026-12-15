import { shuttle } from './shuttle'
import { hardSurface } from './finish'
import { basinHeight } from './basinLayout'
import * as T from 'three'
import { Plating } from './plating'
import { Shapes } from './shapes'
import { footfall } from './footfall'
import { black, rubber, steel, graphite, ice, both, alloy } from './prop'
import { crew, type Vehicle, type Ride } from './vehicles'
import { type State, type Input } from './arena'

const coral = '#ea5321',
  amber = '#ffac32',
  light = '#5dfaff',
  violet = '#6035b4'
function tire() {
  const s = new Plating(1),
    axle = new T.Group()
  const drum = (x: number, r: number, w: number, c: string) =>
    (s.cylinder(x, 0, 0, r, w, c, r, 24).rotation.z = Math.PI / 2)
  drum(0, 0.565, 0.57, black)
  drum(0, 0.505, 0.61, rubber)
  drum(0, 0.392, 0.63, steel)
  drum(0, 0.346, 0.65, black)
  drum(0, 0.19, 0.68, coral)
  drum(0, 0.136, 0.72, graphite)
  drum(0, 0.072, 0.745, alloy)
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10,
      y = Math.cos(a),
      z = Math.sin(a)
    for (const k of both) {
      const tread = s.box(
        k * 0.143,
        0.57 * y,
        0.57 * z,
        0.3,
        0.087,
        0.123,
        i % 2 ? rubber : '#171a21',
        0.018,
      )
      tread.rotation.set(a, k * 0.24, 0)
      if (i % 2) continue
      s.box(k * 0.324, 0.255 * y, 0.255 * z, 0.041, 0.19, 0.071, graphite, 0.012).rotation.x = a
      s.cylinder(k * 0.348, 0.155 * y, 0.155 * z, 0.018, 0.023, ice, 0.018, 6).rotation.z = 1.57
    }
  }
  s.armor(axle)
  return axle
}
function buggy(body: T.Group) {
  const s = new Plating(1),
    l = new Shapes()
  s.plate(0, 0, 0, graphite, [
    [0.34, 0.66, 1.71],
    [0.63, 0.88, 2.03],
    [1, 0.85, 1.94],
  ])
  s.plate(0, 0, 0, coral, [
    [0.63, 0.87, 2.02],
    [0.95, 0.94, 2.05],
    [1.13, 0.77, 1.85],
  ])
  s.plate(0, 0, -1.47, coral, [
    [0.96, 0.79, 0.64],
    [1.16, 0.83, 0.44],
    [1.32, 0.68, 0.32, 0.11],
  ])
  s.box(0, 1.1, -0.31, 1.42, 0.12, 1.4, black, 0.046)
  for (const k of both) {
    s.box(k * 0.44, 1.32, 0.08, 0.72, 0.76, 0.24, rubber, 0.08).rotation.x = 0.18
    s.box(k * 0.44, 1.63, 0.16, 0.53, 0.14, 0.21, graphite, 0.045)
    s.box(k * 0.44, 1.64, 0.27, 0.32, 0.05, 0.02, amber)
  }
  s.box(0, 1.16, -1.52, 0.46, 0.085, 1.04, ice).rotation.x = 0.21
  s.box(0, 0.84, -2.085, 1.29, 0.29, 0.12, black, 0.05)
  for (let j = -4; j <= 4; j++) s.box(j * 0.116, 0.841, -2.15, 0.048, 0.224, 0.043, steel, 0.01)
  for (const k of both) {
    s.box(0, 0.56, k * 2.08, 1.94, 0.165, 0.22, graphite, 0.06)
    s.box(0, 0.66, k * 2.12, 0.8, 0.084, 0.2, alloy, 0.02)
    s.box(k * 0.69, 0.93, -2.036, 0.32, 0.24, 0.21, black, 0.034)
    l.box(k * 0.69, 0.96, -2.15, 0.26, 0.081, 0.013, '#d7ffff')
    l.box(k * 0.69, 0.87, -2.15, 0.226, 0.025, 0.014, light)
    s.box(k * 0.66, 0.93, 2.024, 0.4, 0.21, 0.091, black, 0.036)
    l.box(k * 0.66, 0.965, 2.077, 0.32, 0.065, 0.018, '#ff432f')
    l.box(k * 0.66, 0.894, 2.077, 0.25, 0.026, 0.018, '#ff7238')
    s.box(k * 0.91, 0.915, 0, 0.175, 0.42, 1.42, coral, 0.047)
    s.box(k * 0.96, 0.91, 0, 0.12, 0.17, 1.17, ice, 0.015)
    s.box(k, 0.51, 0, 0.22, 0.12, 1.64, steel, 0.035)
    s.cylinder(k * 0.78, 1.56, 0.26, 0.061, 1.39, graphite).rotation.x = 0.05
    s.cylinder(k * 0.76, 1.61, -0.95, 0.056, 1.18, graphite).rotation.x = 0.42
    s.cylinder(k * 0.773, 2.163, -0.17, 0.063, 1.07, graphite).rotation.x = 1.57
    s.box(k * 0.77, 2.161, -0.24, 0.15, 0.13, 0.36, amber, 0.028)
    for (const end of both) {
      const z = 1.355 * end
      s.cylinder(0, 0.62, z, 0.137, 2.55, steel).rotation.z = 1.57
      s.plate(k * 1.04, 0, z, coral, [
        [1.21, 0.404, 0.74],
        [1.37, 0.405, 0.58],
        [1.44, 0.34, 0.45],
      ])
      s.box(k * 1.04, 1.446, z, 0.17, 0.019, 0.88, ice)
      s.box(k * 1.04, 1.25, z + 0.735 * end, 0.59, 0.078, 0.05, graphite)
      l.box(k * 1.15, 1.26, z + 0.765 * end, 0.23, 0.053, 0.027, end > 0 ? '#ff3e1f' : '#ebffff')
      for (let j = 0; j < 3; j++)
        s.box(k * 1.28, 1.44, z - 0.205 + j * 0.147, 0.115, 0.038, 0.06, rubber, 0.01)
    }
  }
  // Perforated skid plate, tow eyes and articulated rear suspension.
  s.box(0, 0.445, 2.025, 1.35, 0.27, 0.198, rubber, 0.044)
  for (let i = -5; i <= 5; i++)
    s.box(i * 0.111, 0.446, 2.13, 0.052, 0.154, 0.04, steel, 0.01).rotation.z = i < 0 ? 0.21 : -0.21
  for (const k of both) {
    s.piece(new T.TorusGeometry(0.098, 0.033, 8, 18), k * 0.642, 0.56, 2.207, amber)
    s.box(k * 0.644, 0.604, 2.16, 0.22, 0.11, 0.13, graphite, 0.025)
    s.box(k * 0.97, 0.961, 1.98, 0.16, 0.51, 0.125, rubber, 0.047).rotation.z = -k * 0.29
    s.cylinder(k * 0.785, 0.59, 1.589, 0.083, 0.87, steel).rotation.z = k * 0.34
    for (let i = 0; i < 8; i++) {
      s.cylinder(
        k * (0.85 - i * 0.019),
        0.454 + i * 0.054,
        1.589,
        0.111,
        0.029,
        amber,
        0.111,
        10,
      ).rotation.z = k * 0.34
    }
    for (let i = 0; i < 4; i++) {
      const x = k * (0.87 + 0.111 * i)
      s.box(x, 1.334, 2.061, 0.066, 0.132, 0.029, black).rotation.z = -0.42
    }
    for (const z of [-1, 1]) {
      s.box(k * 0.403, 0.731, 2.065 * z, 0.166, 0.428, 0.12, graphite, 0.028).rotation.z = k * 0.21
      for (const y of [0.625, 0.854])
        s.cylinder(k * 0.405, y, 2.137 * z, 0.037, 0.046, alloy, 0.037, 6).rotation.x = 1.57
    }
    s.box(k * 0.665, 1.071, 2.061, 0.44, 0.037, 0.092, rubber)
    for (let i = 0; i < 4; i++)
      s.box(k * (0.54 + i * 0.08), 0.937, 2.091, 0.011, 0.158, 0.021, black)
    s.box(k * 0.663, 1.342, 1.01, 0.097, 0.18, 1.359, graphite, 0.023)
    for (let i = 0; i < 4; i++)
      s.box(k * 0.663, 1.44, 0.52 + i * 0.308, 0.117, 0.037, 0.151, amber, 0.011)
    s.cylinder(k * 0.751, 1.59, 1.16, 0.045, 2.08, steel).rotation.x = -1.01
  }
  s.cylinder(0, 2.21, 0.29, 0.06, 1.63, graphite).rotation.z = 1.57
  s.box(0, 2.225, -0.625, 1.59, 0.132, 0.153, black, 0.023)
  for (let n = -4; n <= 4; n++) l.box(n * 0.154, 2.23, -0.711, 0.116, 0.06, 0.025, '#cafaff')
  s.box(0, 1, 2.04, 0.81, 0.21, 0.08, graphite, 0.027)
  for (let i = 0; i < 6; i++) s.box(i * 0.122 - 0.305, 1, 2.088, 0.06, 0.137, 0.03, black)
  s.cylinder(0, 1.15, 1.07, 0.732, 0.16, black, 0.78, 24)
  s.cylinder(0, 1.25, 1.07, 0.67, 0.085, steel, 0.66, 24)
  hardSurface(s.finish(body, true), false, 4)
  l.lights(body)
  const swivel = new T.Group(),
    turret = new T.Group(),
    gun = new Plating(1),
    glow = new Shapes()
  swivel.position.set(0, 2.49, 1.07)
  body.add(swivel)
  swivel.add(turret)
  const frame = new Plating(1)
  for (const k of both) {
    frame.box(k * 0.61, -0.71, -0.09, 0.135, 1.05, 0.153, graphite, 0.028).rotation.x = 0.12
    frame.box(k * 0.61, -0.85, -0.058, 0.169, 0.177, 0.181, amber, 0.02)
    frame.cylinder(k * 0.61, -0.28, -0.249, 0.191, 0.19, steel, 0.191, 12).rotation.z = 1.57
  }
  frame.armor(swivel)
  for (const k of both) {
    gun.box(k * 0.614, -0.325, -0.37, 0.15, 0.86, 0.27, graphite, 0.041).rotation.x = 0.31
    gun.box(k * 0.601, 0, -0.725, 0.41, 0.411, 0.813, coral, 0.07)
    gun.box(k * 0.601, 0.185, -0.72, 0.218, 0.088, 0.647, ice, 0.025)
    for (let i = 0; i < 4; i++)
      gun.box(k * 0.816, -0.017, -0.941 + i * 0.119, 0.026, 0.188, 0.064, black).rotation.x = -0.24
    for (const [z, r, d, c] of [
      [-1.42, 0.147, 0.74, graphite],
      [-1.29, 0.17, 0.091, alloy],
      [-1.72, 0.19, 0.24, rubber],
      [-1.86, 0.151, 0.078, steel],
      [-1.908, 0.123, 0.02, black],
    ] as const)
      gun.cylinder(k * 0.61, 0, z, r, d, c, r, 12).rotation.x = 1.57
    glow.cylinder(k * 0.61, 0, -1.922, 0.085, 0.026, light).rotation.x = 1.57
    glow.box(k * 0.61, 0, -0.313, 0.23, 0.071, 0.02, light)
  }
  gun.armor(turret)
  glow.lights(turret)
  const brakeLights = new Shapes()
  for (const k of both) {
    brakeLights.box(k * 0.66, 0.94, 2.101, 0.34, 0.11, 0.018, '#ff493b')
    brakeLights.box(k * 0.66, 0.966, 2.112, 0.29, 0.036, 0.012, '#ffdacd')
  }
  return { swivel, turret, brakes: brakeLights.lights(body) }
}

function manta(body: T.Group) {
  const s = new Plating(1),
    l = new Shapes()
  const purple = '#942dd0',
    lilac = '#cebaff',
    neon = '#f85fff'
  s.plate(
    0,
    0,
    0,
    graphite,
    [
      [0.36, 0.34, 1.16],
      [0.73, 0.69, 1.48],
      [0.94, 0.56, 1.34],
    ],
    0.66,
  )
  s.plate(
    0,
    0,
    -0.81,
    violet,
    [
      [0.73, 0.52, 0.79],
      [1.07, 0.71, 0.83],
      [1.38, 0.55, 0.44, 0.18],
      [1.53, 0.32, 0.29, 0.25],
    ],
    0.54,
  )
  s.plate(0, 0, -1.15, lilac, [
    [0.85, 0.13, 0.56],
    [1.17, 0.15, 0.44, 0.06],
    [1.52, 0.118, 0.23, 0.49],
  ])
  s.plate(
    0,
    0,
    0.74,
    violet,
    [
      [0.58, 0.44, 0.68],
      [0.96, 0.61, 0.8],
      [1.3, 0.44, 0.52, 0.12],
      [1.44, 0.28, 0.26, 0.21],
    ],
    0.66,
  )
  s.ball(0, 1.02, 0.16, 0.54, 0.12, 0.63, black)
  for (const k of both) {
    s.box(k * 0.844, 0.831, 0.051, 1.21, 0.246, 0.774, graphite, 0.092).rotation.z = 0.22 * k
    s.box(k * 0.857, 0.951, 0.11, 1.06, 0.044, 0.094, steel).rotation.z = 0.22 * k
    const wing = (x: number, y: number, color: string, w: number, h: number, d: number) => {
      const part = s.plate(
        k * x,
        y,
        0,
        color,
        [
          [-1.97 * d, 0.034, 0.024, 0.1],
          [-1.53 * d, 0.182 * w, 0.21 * h, 0.05],
          [-0.65 * d, 0.36 * w, 0.365 * h],
          [0.26 * d, 0.427 * w, 0.414 * h, -0.16],
          [1.22 * d, 0.362 * w, 0.36 * h, -0.25],
          [1.63 * d, 0.268 * w, 0.251 * h, -0.26],
        ],
        0.53,
      )
      part.rotation.order = 'YXZ'
      part.rotation.set(Math.PI / 2, -0.12 * k, 0)
    }
    wing(1.201, 0.826, black, 1.03, 0.86, 1)
    wing(1.2, 0.96, purple, 1, 1, 0.988)
    wing(1.205, 1.053, violet, 0.83, 0.91, 0.934)
    wing(1.205, 1.21, lilac, 0.235, 0.63, 0.914)
    for (let n = 0; n < 5; n++) {
      s.box(
        k * (1.46 - 0.02 * n),
        1.451 + 0.012 * n,
        -0.08 + n * 0.172,
        0.114,
        0.05,
        0.077,
        black,
        0.014,
      ).rotation.z = -k * 0.53
    }
    for (const [z, r, d, c] of [
      [1.483, 0.315, 0.342, graphite],
      [1.656, 0.296, 0.071, lilac],
      [1.713, 0.267, 0.098, black],
    ] as const)
      s.cylinder(k * 1.02, 1.18, z, r, d, c, r, 24).rotation.x = 1.57
    // Petalled turbine housings with a hot inner ring and dark vanes.
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        x = k * 1.02 + Math.sin(a) * 0.281,
        y = 1.18 + Math.cos(a) * 0.281
      s.box(x, y, 1.739, 0.066, 0.067, 0.141, i % 2 ? steel : graphite, 0.012).rotation.z = -a
    }
    s.piece(new T.TorusGeometry(0.231, 0.024, 6, 36), k * 1.02, 1.18, 1.766, black)
    l.piece(new T.TorusGeometry(0.211, 0.018, 6, 36), k * 1.02, 1.18, 1.787, neon)
    s.cylinder(k * 1.02, 1.18, 1.768, 0.178, 0.043, violet, 0.182, 32).rotation.x = 1.57
    l.cylinder(k * 1.02, 1.18, 1.796, 0.148, 0.037, '#fdfaff').rotation.x = 1.57
    l.cylinder(k * 1.26, 0.81, 0, 0.039, 3.55, neon).rotation.set(1.57, 0.14 * k, 0.13 * k)
    l.ball(k * 1.4, 0.74, -1.76, 0.115, 0.107, 0.316, light)
    s.ball(k * 1.162, 0.568, 0.16, 0.374, 0.134, 1.29, black)
    l.ball(k * 1.178, 0.468, 0.16, 0.241, 0.056, 1.15, neon)
    for (let j = 0; j < 4; j++) {
      s.plate(k * 0.47, 0.856 + j * 0.143, 1.22 + j * 0.087, j === 3 ? lilac : graphite, [
        [0, 0.222 - j * 0.022, 0.27 - j * 0.026],
        [0.093, 0.218 - j * 0.022, 0.261 - j * 0.026, 0.057],
      ])
    }
    s.box(k * 0.204, 0.936, 1.55, 0.09, 0.534, 0.071, black, 0.029).rotation.z = k * 0.14
    l.box(k * 0.204, 0.94, 1.597, 0.036, 0.36, 0.027, neon).rotation.z = k * 0.14
    s.stroke(
      [
        [k * 1.49, 1.31, -0.48],
        [k * 1.52, 1.21, 0.23],
        [k * 1.395, 1.16, 1.26],
        [k * 1.28, 1.092, 1.56],
      ],
      0.034,
      lilac,
      0.012,
    )
    s.plate(k * 0.472, 0.87, 0.934, violet, [
      [0, 0.221, 0.47],
      [0.69, 0.13, 0.312, 0.362],
      [1.14, 0.051, 0.098, 0.69],
    ])
    l.box(k * 0.479, 1.578, 1.593, 0.038, 0.513, 0.05, neon).rotation.x = 0.59
  }
  hardSurface(s.finish(body, true), false, 4)
  l.lights(body)
}
function kestrel() {
  const group = new T.Group(),
    wind = { value: 0 },
    jets: T.Mesh[] = []
  const craft = shuttle(wind, jets),
    legs = new Shapes(),
    gear = new T.Group()
  for (const [x, z] of [
    [0, -1.62],
    [-0.92, 0.94],
    [0.92, 0.94],
  ]) {
    legs.cylinder(x, -0.54, z, 0.071, 0.73, steel)
    legs.cylinder(x, -0.42, z, 0.113, 0.39, graphite)
    legs.box(x, -0.9, z, 0.32, 0.13, 0.61, graphite, 0.055)
    legs.box(x, -0.83, z, 0.28, 0.05, 0.38, amber)
  }
  legs.finish(gear, true)
  craft.add(gear)
  const shadow = footfall().mesh
  shadow.scale.set(3.5, 2.85, 1)
  group.add(shadow, craft)
  return {
    group,
    update(
      v: Vehicle,
      state: State,
      index: number,
      _id: number,
      _view: Input,
      dt: number,
      t: number,
    ) {
      group.visible = !v.wait
      if (v.wait) return
      const pilot = crew(state, index, 'driver')
      const floor = basinHeight(v.p.x, v.p.z, state.radius)
      const height = v.p.y - floor
      group.position.set(v.p.x, v.p.y, v.p.z)
      group.rotation.y = -v.yaw
      wind.value = t * (v.boost ? 5 : 2)
      const speed = v.v.x * Math.sin(v.yaw) - v.v.z * Math.cos(v.yaw)
      const slip = v.v.x * Math.cos(v.yaw) + v.v.z * Math.sin(v.yaw)
      const airborne = T.MathUtils.smoothstep(height, 0, 2.4)
      const ease = 1 - Math.exp(-7 * dt)
      craft.position.y = 0.99 + 0.048 * Math.sin(t * 4) * airborne
      craft.rotation.x +=
        ((v.v.y * 0.026 - speed * 0.002 + (pilot?.pitch ?? 0) * 0.34) * airborne -
          craft.rotation.x) *
        ease
      craft.rotation.z += (-slip * 0.019 * airborne - craft.rotation.z) * ease
      gear.position.y = 0.67 * airborne
      gear.visible = airborne < 1
      shadow.material.uniforms.height.value = height * 0.1
      shadow.position.y = 0.08 - height
      shadow.visible = height < 5
      for (const jet of jets) {
        jet.visible = !!pilot
        if (jet.geometry.type === 'CylinderGeometry')
          jet.scale.y = v.boost ? 1.32 : 0.17 + Math.abs(speed) * 0.023
      }
    },
  }
}
// Beyond the outposts the full suspension and cockpit are subpixel.
// Keep a single merged silhouette at that distance and restore the rig on zoom.
export function distantVehicle(kind: Ride) {
  const s = new Shapes(),
    root = new T.Group()
  if (kind === 'plane') {
    s.ball(0, 1.12, 0, 1.12, 0.8, 2.65, steel, 8)
    s.ball(0, 1.58, -0.61, 0.86, 0.61, 1.26, graphite, 8)
    for (const k of both) {
      s.box(k * 1.93, 1, 0.43, 3.55, 0.29, 1.47, coral).rotation.y = -k * 0.4
      s.cylinder(k * 1.25, 1.19, 1.39, 0.46, 2, graphite, 0.46, 7).rotation.x = Math.PI / 2
    }
  } else if (kind === 'buggy') {
    s.box(0, 0.92, 0, 2.35, 0.8, 4, coral)
    s.box(0, 1.65, 0.21, 1.91, 0.73, 1.88, graphite)
    s.box(0, 2.26, 1.38, 0.98, 0.62, 1.26, steel)
    for (const k of both)
      for (const j of both)
        s.cylinder(k * 1.13, 0.61, j * 1.35, 0.61, 0.65, rubber, 0.61, 8).rotation.z = Math.PI / 2
  } else {
    s.ball(0, 1.02, 0, 1.07, 0.71, 1.82, violet, 8)
    for (const k of both) s.ball(k * 1.14, 0.72, -0.44, 0.52, 0.45, 1.62, violet, 7)
  }
  s.finish(root)
  return root
}
export function vehicleModel(kind: Ride) {
  if (kind === 'plane') return kestrel()
  const group = new T.Group(),
    body = new T.Group(),
    shadow = footfall().mesh
  const hover = kind === 'skimmer'
  shadow.scale.set(2.1, 2.94, 1)
  shadow.position.y = 0.068
  group.add(shadow, body)
  const wheels: T.Group[] = []
  let turret: ReturnType<typeof buggy> | undefined
  if (hover) manta(body)
  else {
    turret = buggy(body)
    for (const k of both)
      for (const e of both) {
        const wheel = tire()
        wheel.position.set(k * 1.137, 0.626, e * 1.355)
        group.add(wheel)
        wheels.push(wheel)
      }
  }
  if (hover) {
    const wash = new T.Mesh(
      new T.PlaneGeometry(4.4, 5),
      new T.ShaderMaterial({
        depthWrite: false,
        transparent: true,
        blending: T.AdditiveBlending,
        vertexShader: `
      varying vec2 coord;
      void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `
      varying vec2 coord;
      void main(){
        vec2 d=vec2((abs(coord.x)-.51)*4.,coord.y*1.48);
        float beam=pow(max(0.,1.-dot(d,d)),2.);
        gl_FragColor=vec4(.66,.062,1.,beam*.65);
        #include <colorspace_fragment>
      }`,
      }),
    )
    wash.position.y = 0.113
    wash.rotation.x = -Math.PI * 0.5
    wash.renderOrder = 1
    group.add(wash)
  }
  const plumes = both.map((k) => {
    const mesh = new T.Mesh(
      new T.ConeGeometry(hover ? 0.209 : 0.104, 1, 12),
      new T.MeshBasicMaterial({
        color: hover ? '#ff85ff' : '#8cffff',
        transparent: true,
        opacity: 0.7,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    mesh.position.set(k * (hover ? 1.02 : 0.67), hover ? 1.18 : 0.68, 0)
    mesh.rotation.x = Math.PI / 2
    body.add(mesh)
    return mesh
  })
  return {
    group,
    update(
      v: Vehicle,
      state: State,
      index: number,
      id: number,
      view: Input,
      dt: number,
      t: number,
    ) {
      group.visible = !v.wait
      group.position.set(v.p.x, v.p.y, v.p.z)
      if (v.p.y > 0) {
        const slope = (a: number) => {
          const dx = Math.sin(a),
            dz = -Math.cos(a)
          return Math.atan(
            0.5 *
              (basinHeight(v.p.x + dx, v.p.z + dz, state.radius) -
                basinHeight(v.p.x - dx, v.p.z - dz, state.radius)),
          )
        }
        group.rotation.order = 'YXZ'
        group.rotation.x = slope(v.yaw)
        group.rotation.z = slope(v.yaw + Math.PI / 2)
      } else group.rotation.x = group.rotation.z = 0
      group.rotation.y = -v.yaw
      const velocity = v.v.x * Math.sin(v.yaw) - v.v.z * Math.cos(v.yaw)
      const slip = v.v.x * Math.cos(v.yaw) + v.v.z * Math.sin(v.yaw)
      for (const w of wheels) {
        const rear = w.position.z > 0
        w.rotation.order = 'YXZ'
        w.rotation.y = v.steer * (rear ? 0.21 : -0.46)
        if (!rear || !v.braking) w.rotation.x -= (velocity * dt) / 0.61
      }
      body.position.y = hover ? 0.084 * Math.sin(3 * t) : 0.002 * velocity * Math.sin(23 * t)
      body.rotation.z = hover ? -slip * 0.014 : T.MathUtils.clamp(-slip * 0.018, -0.13, 0.13)
      const pitch = v.braking ? -0.055 : v.boost ? 0.035 : 0
      body.rotation.x = hover
        ? -velocity * 0.003
        : body.rotation.x +
          (pitch * Math.min(1, Math.abs(velocity) / 6) - body.rotation.x) * (1 - Math.exp(-11 * dt))
      if (turret) {
        turret.brakes.visible = v.braking
        const gunner = crew(state, index, 'gunner')
        const aim = gunner?.id === id ? view : gunner
        turret.swivel.rotation.y = aim ? v.yaw - aim.yaw : 0
        turret.turret.rotation.x = aim?.pitch ?? 0
        turret.turret.position.z = gunner ? Math.min(0.075, gunner.cool) * 0.9 : 0
      }
      for (const plume of plumes) {
        plume.visible = hover || v.boost
        plume.scale.y =
          (v.boost ? 2.45 : 0.35 + Math.abs(velocity) * 0.028) * (0.96 + 0.077 * Math.sin(t * 56))
        plume.position.z = (hover ? 1.78 : 2.05) + plume.scale.y * 0.5
      }
    },
  }
}
export function cometTrail(velocity: { x: number; y: number; z: number }) {
  const group = new T.Group()
  const core = new Shapes()
  core.ball(0, 0, 0, 0.145, 0.145, 0.32, '#ffffb9')
  core.ball(0, 0, -0.58, 0.11, 0.11, 0.68, '#ff7b32')
  core.lights(group)
  const tail = new T.Mesh(
    new T.ConeGeometry(0.19, 3.8, 12),
    new T.MeshBasicMaterial({
      color: '#ff6e21',
      transparent: true,
      opacity: 0.58,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  tail.position.z = -1.98
  tail.rotation.x = -Math.PI / 2
  group.add(tail)
  group.lookAt(velocity.x, velocity.y, velocity.z)
  return {
    group,
    update: (time: number) => {
      tail.scale.y = Math.min(1, (3 - time) * 13) * (0.97 + 0.08 * Math.sin(64 * time))
      tail.position.z = -0.1 - tail.scale.y * 1.9
    },
  }
}
