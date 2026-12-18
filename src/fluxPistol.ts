import { induction, ionWake } from './ionWake'
import * as T from 'three'
import { both, Prop } from './prop'
import { flux, gear, type FluxState } from './equipment'

const lime = gear.flux.color
const indigo = '#333570',
  ink = '#11162e',
  enamel = '#668bc7',
  bronze = '#d6975b'

function energy(parent: T.Group) {
  const orb = new T.Group()
  const core = new T.Mesh(
    new T.SphereGeometry(0.74, 16, 10),
    new T.MeshBasicMaterial({ color: '#efffcb' }),
  )
  const halo = new T.Mesh(
    new T.SphereGeometry(1, 16, 10),
    new T.MeshBasicMaterial({ color: lime, transparent: true, opacity: 0.59, depthWrite: false }),
  )
  orb.add(core, halo)
  for (const k of both) {
    const arc = new T.Mesh(
      new T.TorusGeometry(1.17, 0.048, 5, 21, 4.7),
      new T.MeshBasicMaterial({ color: lime }),
    )
    arc.rotation.set(0.95 * k, 0.44, k * 1.6)
    orb.add(arc)
  }
  parent.add(orb)
  return orb
}

export function ventLift(remaining: number) {
  if (!remaining) return 0
  const progress = 1 - remaining / flux.ventTime
  return Math.sin(Math.PI * Math.min(1, progress)) ** 0.6
}

// Two articulated gills surround a floating seed of light. Their hinges
// sit behind the charge chamber so the fins clear the Ranger's hand.
export function fluxPistol(s: Prop) {
  s.shell(ink, [
    [-0.65, 0.045, -0.064, 0.009],
    [-0.41, 0.113, -0.107, 0.076],
    [-0.13, 0.156, -0.094, 0.19],
    [0.146, 0.124, -0.06, 0.133],
    [0.239, 0.08, -0.04, 0.106],
  ])
  s.shell(indigo, [
    [-0.06, 0.057, -0.15, 0.06],
    [0.055, 0.091, -0.34, 0.076],
    [0.157, 0.085, -0.409, 0.035],
    [0.218, 0.066, -0.365, -0.012],
  ])
  s.shell(enamel, [
    [-0.79, 0.018, 0.003, 0.043],
    [-0.59, 0.089, -0.097, 0.024],
    [-0.31, 0.135, -0.124, 0.01],
    [-0.092, 0.082, -0.054, 0.043],
  ])
  s.band(bronze, 0, 0.052, 0.169, 0.151, 0.07, 0.133, 12)
  s.band(ink, 0, 0.052, 0.222, 0.133, 0.057, 0.129, 12)
  s.meter(0, 0.053, 0.253, 0.144, 0.122)
  const gauge = new T.Mesh(
    new T.TorusGeometry(0.109, 0.009, 6, 30, Math.PI * 1.5),
    new T.MeshBasicMaterial({ color: lime }),
  )
  gauge.position.set(0, 0.052, 0.256)
  gauge.rotation.z = -Math.PI / 4
  s.group.add(gauge)
  const wings = both.map((k) => {
    const wing = new Prop('flux', s.hero)
    wing.shell(
      indigo,
      [
        [-0.66, 0.015, 0.084, 0.111],
        [-0.5, 0.07, 0.022, 0.176],
        [-0.29, 0.098, -0.045, 0.209],
        [-0.071, 0.112, -0.121, 0.181],
        [0.121, 0.077, -0.08, 0.103],
        [0.239, 0.02, -0.012, 0.037],
      ],
      0,
      0.48,
    )
    wing.shell(
      enamel,
      [
        [-0.65, 0.011, 0.1, 0.116],
        [-0.4, 0.073, 0.113, 0.209],
        [-0.219, 0.098, 0.119, 0.224],
        [0.059, 0.056, 0.044, 0.158],
        [0.202, 0.012, 0.043, 0.056],
      ],
      0,
      0.5,
    )
    wing.shell(
      bronze,
      [
        [-0.494, 0.012, 0.119, 0.13],
        [-0.296, 0.03, 0.04, 0.084],
        [-0.128, 0.024, -0.031, 0.034],
        [0.102, 0.007, -0.043, -0.026],
      ],
      k * 0.087,
    )
    for (let i = 0; i < 4; i++)
      wing.light.box(
        k * 0.108,
        0.06 + i * 0.015,
        -0.063 - i * 0.064,
        0.015,
        0.061,
        0.024,
        lime,
      ).rotation.x = 0.43
    wing.shell(
      '#aecbdf',
      [
        [-0.535, 0.008, 0.16, 0.164],
        [-0.35, 0.036, 0.166, 0.227],
        [-0.2, 0.03, 0.194, 0.237],
        [0.12, 0.004, 0.102, 0.11],
      ],
      k * 0.033,
    )
    for (let i = 0; i < 5; i++) {
      const y = 0.232 - i * 0.018
      const z = -0.206 + i * 0.055
      wing.box(-k * 0.027, y, z, 0.061, 0.015, 0.04, ink, 0.006).rotation.x = 0.31
      wing.light.box(
        -k * 0.027,
        y + 0.009,
        z,
        0.042,
        0.005,
        0.016,
        i === 0 ? '#f7ffd0' : lime,
      ).rotation.x = 0.31
    }
    wing.light.box(-k * 0.079, 0.121, -0.307, 0.021, 0.025, 0.33, lime)
    const { model } = wing.build('FluxFin')
    model.name = 'Flux fin ' + k
    model.position.set(k * 0.099, 0.046, -0.092)
    s.group.add(model)
    return model
  })
  const arcs = s.hero ? induction(s.group) : undefined
  const chargeField = s.hero ? ionWake(s.group, 'flux') : undefined
  const seed = energy(s.group)
  seed.name = 'Flux core'
  seed.position.set(0, 0.118, -0.718)
  seed.scale.setScalar(0.056)
  s.motion((time, _kick, reload, ammo, age, _swap, cell) => {
    const charge = cell?.charge ?? 0,
      heat = cell?.heat ?? 0
    const lift = ventLift(cell?.vent ?? 0)
    const snap = Math.max(0, 1 - age / 0.145)
    gauge.material.color.set(heat > 0.78 || lift ? '#ff6436' : heat > 0.48 ? '#ffbe44' : lime)
    seed.visible = !!ammo && !reload
    seed.position.y = 0.155 + charge * 0.295
    arcs?.(time, charge)
    chargeField?.(time, charge, 0, seed.position.y, -0.718)
    seed.rotation.set(time * 4, time * (2 + charge * 4), time * 5)
    seed.scale.setScalar(
      0.046 + 0.161 * charge + 0.029 * snap + 0.008 * Math.sin(time * (7 + charge * 24)),
    )
    wings.forEach((wing, i) => {
      const k = both[i]
      wing.position.x = k * (0.099 + 0.086 * charge + 0.113 * lift)
      wing.rotation.set(
        0.39 * lift + 0.16 * snap + -0.09 * charge,
        -k * (0.3 * charge + 0.46 * lift),
        -k * (0.29 * charge + 0.75 * lift),
      )
    })
  })
}
export function fluxBolt(charged: boolean) {
  const group = new T.Group()
  const orb = energy(group)
  return {
    group,
    update: (time: number) => {
      orb.scale.setScalar((charged ? 0.235 : 0.094) * (1 + 0.07 * Math.sin(40 * time)))
      orb.rotation.set(time * 7, time * 11, time * 15)
    },
  }
}
type FluxPreview = { cell: FluxState; age: number; ammo: number }
export function fluxPreview(t: number): FluxPreview {
  const phase = t % 5.8
  const charge = Math.min(1, Math.max(0, (phase - 1.6) / flux.chargeTime))
  const released = phase >= 3.3
  const vent = released ? Math.max(0, 3.3 + flux.ventTime - phase) : 0
  const taps = Number(phase >= 0.65) + Number(phase >= 1.04)
  return {
    cell: { charge: released ? 0 : charge, vent, heat: vent / flux.ventTime },
    age: released ? phase - 3.3 : taps === 2 ? phase - 1.04 : taps ? phase - 0.65 : Infinity,
    ammo: gear.flux.size - taps - (released ? flux.cost : 0),
  }
}
