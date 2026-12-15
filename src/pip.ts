import { Prop, both, black, rubber, graphite, steel, alloy, copper, orange } from './prop'
import { gear } from './equipment'
import { pipMotion } from './gearMotion'

// Short, almost pearl white silhouette with a recessed amber instrument strip.
export function pip(base: Prop) {
  const s = new Prop('pistol', base.hero)
  const enamel = '#e5ded0',
    gold = '#ffd65c'
  s.shell(black, [
    [-0.64, 0.073, -0.035, 0.119],
    [-0.56, 0.102, -0.072, 0.152],
    [0.103, 0.12, -0.123, 0.174],
    [0.265, 0.102, -0.067, 0.121],
  ])
  s.shell(
    enamel,
    [
      [-0.61, 0.086, 0.003, 0.138],
      [-0.48, 0.126, -0.035, 0.182],
      [-0.138, 0.129, -0.021, 0.18],
      [0.017, 0.104, 0.033, 0.163],
    ],
    0,
    0.4,
  )
  s.shell(graphite, [
    [-0.09, 0.099, -0.044, 0.18],
    [0.039, 0.12, -0.083, 0.177],
    [0.227, 0.122, -0.042, 0.174],
    [0.286, 0.102, -0.032, 0.137],
  ])
  s.shell(black, [
    [0.238, 0.11, -0.03, 0.132],
    [0.302, 0.086, -0.013, 0.115],
  ])
  base.shell(rubber, [
    [-0.068, 0.078, -0.151, -0.053],
    [0.068, 0.088, -0.435, -0.073],
    [0.161, 0.089, -0.442, -0.074],
    [0.225, 0.078, -0.365, -0.093],
  ])
  s.shell(black, [
    [-0.567, 0.043, 0.15, 0.175],
    [-0.48, 0.055, 0.148, 0.194],
    [0.141, 0.053, 0.155, 0.191],
  ])
  s.light.box(0, 0.196, -0.42, 0.022, 0.009, 0.112, gold)
  s.meter(0, 0.052, 0.304, 0.12, 0.099)
  s.plate(0, 0, 0, graphite, [
    [-0.467, 0.077, 0.081, 0.137],
    [-0.432, 0.102, 0.107, 0.136],
    [-0.389, 0.093, 0.092, 0.129],
  ])
  s.plate(0, 0, 0, copper, [
    [-0.441, 0.104, 0.108, 0.136],
    [-0.423, 0.105, 0.109, 0.134],
  ])
  for (const k of both) {
    s.plate(0.086 * k, 0, 0, graphite, [
      [-0.373, 0.014, 0.061, 0.118],
      [-0.313, 0.018, 0.072, 0.097],
      [-0.175, 0.016, 0.081, 0.07],
      [-0.133, 0.008, 0.062, 0.074],
    ])
    s.shell(
      rubber,
      [
        [0.105, 0.019, 0.15, 0.194],
        [0.189, 0.028, 0.138, 0.222],
        [0.25, 0.025, 0.129, 0.21],
      ],
      k * 0.077,
      0.25,
    )
    s.light.box(k * 0.078, 0.176, 0.252, 0.024, 0.021, 0.005, gold, 0.002)
    s.shell(
      copper,
      [
        [-0.435, 0.01, -0.065, 0.019],
        [-0.317, 0.022, -0.075, 0.047],
        [-0.136, 0.022, -0.079, 0.039],
        [-0.067, 0.01, -0.041, 0.018],
      ],
      k * 0.112,
    )
    s.box(k * 0.128, 0.067, -0.23, 0.006, 0.02, 0.253, black, 0.003)
    s.light.box(k * 0.132, 0.067, -0.238, 0.005, 0.009, 0.167, gold)
    if (!s.hero) continue
    for (let i = 0; i < 6; i++)
      base.box(
        0.104 * k,
        -0.33 + i * 0.027,
        0.111 - i * 0.006,
        0.006,
        0.014,
        0.098,
        black,
        0.002,
      ).rotation.x = 0.26
    base.stud(0.104 * k, -0.172, 0.076, 0.014)
    s.box(k * 0.132, -0.016, -0.242, 0.011, 0.036, 0.137, rubber, 0.005)
    for (let j = 0; j < 4; j++)
      s.box(0.139 * k, -0.016, -0.291 + j * 0.031, 0.006, 0.027, 0.014, steel, 0.002).rotation.x =
        0.24
    for (let i = 0; i < 5; i++) {
      s.box(k * 0.124, 0.063, 0.029 + 0.035 * i, 0.009, 0.129, 0.018, black, 0.003).rotation.x =
        0.31
      s.box(k * 0.13, 0.066, 0.038 + 0.035 * i, 0.004, 0.116, 0.005, alloy).rotation.x = 0.31
    }
    for (let i = 0; i < 3; i++)
      s.box(k * 0.128, 0.094, -0.463 + 0.033 * i, 0.008, 0.069, 0.016, rubber, 0.003).rotation.x =
        -0.44
    s.stud(0.131 * k, 0.042, -0.13, 0.013)
    s.stud(0.078 * k, 0.024, 0.302, 0.009, 'back')
    s.box(k * 0.044, 0.192, -0.12, 0.009, 0.005, 0.44, steel)
    s.box(k * 0.087, 0.147, -0.228, 0.015, 0.013, 0.335, copper, 0.003)
  }
  if (s.hero) {
    for (const k of both) {
      s.box(0.084 * k, 0.196, 0.181, 0.016, 0.011, 0.081, steel, 0.002)
      s.stud(0.059 * k, 0.184, 0.236, 0.008, 'back')
      s.box(0.117 * k, -0.039, 0.028, 0.021, 0.064, 0.148, steel, 0.008)
      s.box(0.122 * k, -0.033, 0.048, 0.025, 0.035, 0.071, rubber, 0.003)
      for (let j = 0; j < 3; j++)
        s.box(0.138 * k, -0.032, 0.028 + j * 0.02, 0.008, 0.024, 0.006, alloy)
      s.box(0.11 * k, 0.005, -0.438, 0.019, 0.016, 0.057, orange, 0.004)
    }
    for (let j = 0; j < 5; j++)
      s.box(0, 0.19, 0.015 + j * 0.028, 0.074, 0.009, 0.014, rubber, 0.002)
  }
  s.mark('PIP  /  10', -0.131, 0.111, -0.251, 0.225, 'side', black)
  s.mark('PIP', 0, 0.194, -0.117, 0.18, 'top', alloy)

  base.shell(graphite, [
    [-0.56, 0.071, -0.096, -0.029],
    [-0.39, 0.103, -0.124, -0.02],
    [0.09, 0.111, -0.15, -0.035],
    [0.25, 0.088, -0.11, -0.018],
  ])
  base.box(0, 0.048, -0.505, 0.135, 0.139, 0.249, steel, 0.024)
  const hood = s.build('PipCap')
  hood.model.name = 'Pip hood'
  const cartridge = new Prop('pistol', base.hero)
  cartridge.box(0, 0.123, 0, 0.124, 0.292, 0.169, graphite, 0.015)
  cartridge.box(0, 0, 0, 0.181, 0.072, 0.239, copper, 0.016)
  cartridge.box(0, -0.039, 0, 0.173, 0.031, 0.226, rubber, 0.009)
  for (const k of both) {
    cartridge.light.box(k * 0.063, 0.128, 0, 0.008, 0.205, 0.076, gold)
    cartridge.light.box(k * 0.091, 0, 0, 0.009, 0.021, 0.13, gold)
  }
  cartridge.light.box(0, 0, 0.12, 0.111, 0.021, 0.004, gold)
  const cell = cartridge.build('PipCell').model
  cell.name = 'Pip cell'
  base.group.add(hood.model, cell)
  const animate = (time: number, kick: number, reload: number, ammo: number, age: number) => {
    const { shell, pull, seat } = pipMotion(reload, age, ammo === 0)
    hood.update(ammo, time, kick, reload, age)
    hood.model.position.z = 0.112 * shell
    cell.position.set(-0.078 * pull, -0.438 - 0.64 * pull + 0.013 * seat, 0.12 + 0.11 * pull)
    cell.rotation.set(-0.12 - 0.15 * pull, 0, -0.13 * pull)
  }
  animate(0, 0, 0, gear.pistol.size, Infinity)
  base.motion(animate)
}
