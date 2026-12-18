import { ionWake } from './ionWake'
import { stroke } from './gearMotion'
import { Prop, black, rubber, steel, graphite, both, alloy } from './prop'
import { Shapes } from './shapes'
import { fireflyMotion } from './fireflyMotion'

const enamel = '#275960',
  amber = '#f4a32b',
  blaze = '#ed5829',
  pearl = '#fce8bc',
  blue = '#74faff'
const axis = 0.105

// Two firefly eyes in an exposed rotating nose. Keep its origin on the axle.
function carousel(hero: boolean) {
  const s = new Prop('rocket', hero)
  s.band(rubber, 0, 0, -0.75, 0.322, 0.14, 0.342, 24)
  s.band(steel, 0, 0, -0.81, 0.324, 0.042, 0.326, 24)
  for (const k of both) {
    const y = k * 0.171
    s.band(black, 0, y, -1.245, 0.152, 0.91)
    s.band(graphite, 0, y, -1.15, 0.159, 0.5)
    s.band(enamel, 0, y, -1.035, 0.163, 0.318)
    s.band(steel, 0, y, -1.24, 0.166, 0.065)
    s.band(rubber, 0, y, -1.491, 0.164, 0.237)
    s.band(blaze, 0, y, -1.55, 0.168, 0.069)
    s.band(amber, 0, y, -1.494, 0.168, 0.022)
    s.band(graphite, 0, y, -1.645, 0.169, 0.101, 0.161, 16)
    s.band(alloy, 0, y, -1.703, 0.154, 0.023, 0.166, 16)
    s.band(black, 0, y, -1.72, 0.133, 0.018)
    s.band('#9b331e', 0, y, -1.731, 0.089, 0.009)
    s.light.cylinder(0, y, -1.74, 0.056, 0.01, amber).rotation.x = Math.PI / 2
    s.box(0, 0.325 * k, -1.114, 0.116, 0.041, 0.51, black, 0.012)
    s.box(0, 0.35 * k, -1.12, 0.07, 0.019, 0.35, steel, 0.008)
    for (const side of both) {
      s.box(side * 0.151, y, -1.064, 0.052, 0.117, 0.406, graphite, 0.02)
      s.box(side * 0.18, y, -1.064, 0.013, 0.068, 0.33, black)
      s.light.box(side * 0.188, y, -1.094, 0.008, 0.017, 0.232, k > 0 ? amber : blue)
      if (!hero) continue
      for (let j = 0; j < 4; j++)
        s.box(
          0.103 * side,
          y + k * 0.111,
          -1.035 + j * 0.049,
          0.058,
          0.032,
          0.021,
          black,
          0.006,
        ).rotation.z = -side * k * 0.73
      for (const z of [-1.242, -0.887]) s.stud(side * 0.183, y, z, 0.011)
    }
  }
  return s.build('FireflyRotor').model
}

// Removable power pod, local origin at the grip on the left side.
function powerPod(hero: boolean) {
  const s = new Prop('rocket', hero)
  s.shell(rubber, [
    [-0.38, 0.064, -0.107, 0.11],
    [-0.29, 0.09, -0.15, 0.153],
    [0.269, 0.09, -0.15, 0.153],
    [0.337, 0.06, -0.101, 0.109],
  ])
  s.shell(
    amber,
    [
      [-0.355, 0.053, -0.076, 0.081],
      [-0.278, 0.084, -0.129, 0.144],
      [0.186, 0.084, -0.129, 0.144],
      [0.29, 0.063, -0.082, 0.097],
    ],
    -0.029,
  )
  s.box(-0.109, 0.004, -0.029, 0.032, 0.178, 0.522, black, 0.016)
  s.box(-0.126, 0.003, -0.04, 0.018, 0.14, 0.445, enamel, 0.007)
  s.mark('FIREFLY', -0.137, 0.012, -0.039, 0.351)
  s.box(0, 0, 0.317, 0.112, 0.179, 0.041, graphite, 0.012)
  for (const k of both) {
    s.box(-0.066, k * 0.092, 0.211, 0.082, 0.022, 0.092, pearl).rotation.x = 0.37 * k
    s.box(0, 0.038 * k, 0.339, 0.087, 0.031, 0.009, black)
    s.stud(-0.128, 0.005, k * 0.232 - 0.023, 0.014)
  }
  const model = s.build('FireflyPod').model
  const cells = hero
    ? both.map((k) => {
        const light = new Shapes()
        light.box(0, 0.038 * k, 0.345, 0.074, 0.018, 0.009, blue)
        light.box(-0.109, 0.103 * k, -0.01, 0.011, 0.012, 0.215, blue)
        return light.lights(model)
      })
    : []
  return { model, cells }
}

export function firefly(s: Prop) {
  const nose = carousel(s.hero),
    { model: pod, cells } = powerPod(s.hero)
  nose.position.y = axis
  pod.position.set(-0.362, 0.083, -0.151)
  nose.name = 'Firefly rotor'
  pod.name = 'Firefly pod'
  s.group.add(nose, pod)
  // Recessed drum and staggered ceramic shoulder plates.
  s.band(black, 0, axis, -0.133, 0.315, 1.175)
  for (const z of [-0.624, 0.319]) {
    s.band(graphite, 0, axis, z, 0.353, 0.149, 0.354, 24)
    s.band(steel, 0, axis, z - 0.061, 0.358, 0.02, 0.358, 24)
    s.band(rubber, 0, axis, z + 0.052, 0.361, 0.026, 0.361, 24)
  }
  s.band(enamel, 0, axis, -0.163, 0.335, 0.756)
  s.band(graphite, 0, axis, 0.462, 0.341, 0.133, 0.302, 24)
  s.band(black, 0, axis, 0.561, 0.284, 0.082, 0.261, 24)
  s.band(steel, 0, axis, 0.617, 0.228, 0.044, 0.221, 24)
  s.band(rubber, 0, axis, 0.644, 0.19, 0.027, 0.178)
  // Vented rear shield, visible along the right edge in first person.
  s.band(graphite, 0, axis, 0.666, 0.166, 0.02, 0.157, 12)
  s.band(black, 0, axis, 0.679, 0.135, 0.013, 0.126, 12)
  for (let i = -3; i <= 3; i++) {
    s.box(0, axis + i * 0.031, 0.686, 0.22 - i * i * 0.009, 0.016, 0.017, steel, 0.004).rotation.x =
      -0.36
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    s.stud(0.201 * Math.cos(a), axis + 0.201 * Math.sin(a), 0.641, 0.012, 'back')
    s.box(
      0.274 * Math.cos(a),
      axis + 0.274 * Math.sin(a),
      0.51,
      0.029,
      0.084,
      0.104,
      enamel,
      0.008,
    ).rotation.z = a
  }
  s.band(blaze, 0, axis, 0.441, 0.34, 0.031, 0.332, 24)
  for (const side of both) {
    s.box(side * 0.309, 0.089, -0.141, 0.08, 0.312, 0.77, black, 0.031)
    s.box(side * 0.351, 0.074, -0.141, 0.014, 0.207, 0.64, steel)
    for (let i = 0; i < 6; i++)
      s.box(side * 0.361, 0.078, -0.39 + 0.096 * i, 0.016, 0.151, 0.054, rubber, 0.008).rotation.x =
        0.31
    s.shell(
      enamel,
      [
        [-0.614, 0.032, 0.261, 0.32],
        [-0.487, 0.063, 0.237, 0.399],
        [0.165, 0.063, 0.237, 0.399],
        [0.252, 0.036, 0.251, 0.343],
      ],
      0.23 * side,
    )
    for (let i = 0; i < 3; i++)
      s.box(
        side * 0.294,
        0.322,
        -0.415 + 0.059 * i,
        0.011,
        0.098,
        0.031,
        i === 2 ? blaze : pearl,
      ).rotation.x = 0.41
    for (const z of [-0.565, 0.326]) {
      s.stud(side * 0.356, axis, z, 0.022)
      s.box(side * 0.329, 0.218, z, 0.036, 0.049, 0.078, amber, 0.008).rotation.z = side * 0.34
    }
  }
  // An open arch, with gaps large enough to read against the sky.
  s.shell(graphite, [
    [-0.698, 0.096, 0.38, 0.45],
    [-0.521, 0.171, 0.33, 0.507],
    [0.245, 0.171, 0.33, 0.513],
    [0.466, 0.115, 0.31, 0.41],
  ])
  for (const k of both) {
    s.box(0, 0.553, -0.106 + 0.302 * k, 0.142, 0.204, 0.101, graphite, 0.019).rotation.x = 0.41 * k
    s.stud(-0.073, 0.567, -0.106 + 0.296 * k, 0.021)
    for (let j = 0; j < 5; j++)
      s.box(k * 0.17, 0.451, -0.267 + j * 0.063, 0.015, 0.065, 0.039, black, 0.005).rotation.x =
        0.29
  }
  s.box(0, 0.653, -0.104, 0.161, 0.086, 0.656, rubber, 0.025)
  s.box(0, 0.687, -0.104, 0.113, 0.031, 0.48, enamel, 0.009)
  s.box(0, 0.654, 0.204, 0.164, 0.059, 0.06, blaze, 0.009)
  s.mark('F  /  02', 0, 0.706, -0.096, 0.262, 'top')
  // Off-axis dashboard, angled up towards the player.
  s.box(-0.228, 0.425, 0.315, 0.274, 0.244, 0.285, graphite, 0.033)
  s.box(-0.228, 0.444, 0.464, 0.254, 0.192, 0.046, black, 0.013).rotation.x = -0.13
  s.meter(-0.228, 0.445, 0.494, 0.196, 0.151, -0.13)
  s.light.box(-0.23, 0.55, 0.379, 0.096, 0.008, 0.022, blue)
  for (const z of [0.247, 0.394]) s.stud(-0.367, 0.447, z, 0.016)
  s.box(-0.367, 0.394, 0.313, 0.013, 0.02, 0.163, amber)
  // The lower frame and shoulder cushion stay fixed as the nose turns.
  s.shell(graphite, [
    [-0.85, 0.118, -0.31, -0.24],
    [-0.656, 0.158, -0.351, -0.145],
    [0.423, 0.168, -0.333, -0.077],
    [0.706, 0.104, -0.27, -0.115],
  ])
  s.box(0, -0.393, 0.121, 0.153, 0.31, 0.197, rubber, 0.037).rotation.x = -0.25
  s.box(0, -0.508, 0.149, 0.179, 0.07, 0.223, steel, 0.019)
  s.shell(enamel, [
    [0.432, 0.11, -0.297, -0.07],
    [0.597, 0.163, -0.435, -0.035],
    [0.694, 0.172, -0.394, -0.044],
  ])
  s.box(0, -0.235, 0.692, 0.319, 0.341, 0.102, rubber, 0.039)
  for (let i = 0; i < 5; i++) s.box(0, -0.352 + i * 0.057, 0.748, 0.257, 0.022, 0.023, black, 0.007)
  for (const k of both) {
    s.box(k * 0.153, -0.259, -0.484, 0.033, 0.091, 0.311, rubber, 0.015)
    s.light.box(k * 0.174, -0.253, -0.489, 0.008, 0.018, 0.219, amber)
  }

  const exhaust = s.hero ? ionWake(s.group, 'rocket') : undefined
  s.motion((time, _kick, reload, ammo, age) => {
    exhaust?.(time, stroke(age, 0, 0.075, 0.46), -0.26, 0.2, -0.74)
    const m = fireflyMotion(reload, age, !s.hero)
    cells.forEach((cell, i) => (cell.visible = i < ammo))
    nose.position.set(0, axis, 0.167 * m.recoil)
    // The top eye always fires. The second half turn ends at the home angle.
    nose.rotation.z = ammo === 2 ? 0 : Math.PI * (1 - ammo + m.turn)
    pod.position.set(-0.362 + m.x, 0.083 + m.y, -0.151 + m.z)
    pod.rotation.set(-0.24 * m.twist, 0.34 * m.twist, m.twist)
  })
}
