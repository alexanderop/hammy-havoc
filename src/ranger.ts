import { regalia, trimColor } from './regalia'
import { outfit, lenses } from './wardrobe'
import { finishes, detail as modelDetail } from './detail'
import { armorColor, helmets, helmetIndex, isTracker } from './catalog'
import { rangerFit, torsoBase, hipSocket } from './rangerFit'
import { decorate } from './helmet'
import { trackerHelmet, trackerMantle } from './duskTracker'
import type * as T from 'three'
import { Plating, visor } from './plating'
import { pivot } from './sculpt'

const rubber = '#101920',
  gunmetal = '#27343c',
  steel = '#61747b',
  silver = '#b9ccce',
  red = '#e84927',
  rust = '#8b261f',
  ivory = '#fff1cd',
  light = '#5eefff',
  brass = '#efaa4e'
const sides = [-1, 1]

// Keep a closed silhouette during the suit download and when playing offline.
function sealedHelmet(head: T.Group, s: Plating, paint: string, lens: number) {
  s.plate(
    0,
    0,
    0,
    paint,
    [
      [-0.38, 0.289, 0.329],
      [-0.135, 0.45, 0.457],
      [0.159, 0.487, 0.488],
      [0.353, 0.368, 0.354],
      [0.441, 0.196, 0.245],
    ],
    0.47,
  )
  s.oval(0, 0.025, -0.07, 0.511, 0.217, 0.48, rubber)
  s.plate(0, 0, -0.403, paint, [
    [-0.414, 0.185, 0.111],
    [-0.271, 0.286, 0.162],
    [-0.151, 0.216, 0.136],
  ])
  s.box(0, -0.222, -0.553, 0.201, 0.124, 0.053, gunmetal, 0.016)
  for (const k of sides) {
    s.box(k * 0.19, 0.245, -0.447, 0.421, 0.086, 0.209, paint, 0.026).rotation.y = -k * 0.345
    s.box(k * 0.33, -0.193, -0.337, 0.206, 0.193, 0.249, paint, 0.033).rotation.z = k * 0.57
    s.box(k * 0.482, 0.039, 0, 0.113, 0.275, 0.366, gunmetal, 0.032)
  }
  modelDetail(head, 'Sentinel', s.armor(head), { paint })
  visor(head, true, lens)
  return []
}

function openHelmet(head: T.Group, s: Plating, paint: string, trim: string, lens: number) {
  s.plate(
    0,
    0,
    0,
    gunmetal,
    [
      [-0.338, 0.314, 0.325],
      [-0.18, 0.484, 0.413],
      [0.18, 0.505, 0.439],
      [0.315, 0.405, 0.373],
      [0.405, 0.245, 0.28],
    ],
    0.53,
  )
  s.plate(
    0,
    0,
    0.044,
    paint,
    [
      [-0.25, 0.408, 0.391],
      [-0.18, 0.518, 0.445],
      [0.153, 0.527, 0.451],
      [0.27, 0.454, 0.42],
      [0.364, 0.336, 0.336],
      [0.41, 0.2, 0.234],
    ],
    0.5,
  )
  // Soft muzzle tucked into the chin guard.
  s.oval(0, -0.17, -0.318, 0.433, 0.209, 0.205, '#d78640', 0.04)
  s.oval(0, -0.26, -0.418, 0.298, 0.128, 0.145, ivory)
  for (const k of sides) {
    s.oval(k * 0.158, -0.17, -0.428, 0.202, 0.136, 0.153, '#f9d79e', 0.05)
    s.oval(k * 0.085, -0.177, -0.529, 0.111, 0.084, 0.085, ivory, 0.03)
    s.box(k * 0.028, -0.263, -0.564, 0.054, 0.072, 0.036, '#fffae8', 0.012)
    s.stroke(
      [
        [0, -0.16, -0.614],
        [k * 0.012, -0.208, -0.614],
        [k * 0.077, -0.231, -0.593],
        [k * 0.13, -0.208, -0.59],
      ],
      0.009,
      '#51282a',
      0.004,
    )
    for (let i = 0; i < 2; i++) {
      const y = -0.166 - i * 0.035
      s.stroke(
        [
          [k * 0.244, y, -0.55],
          [k * 0.367, y + 0.014 - i * 0.031, -0.576],
          [k * (0.605 - i * 0.034), y + 0.04 - i * 0.105, -0.538],
        ],
        0.007,
        '#452e2c',
        0.001,
      )
      s.ball(k * (0.232 + i * 0.032), y + 0.002, -0.562, 0.009, 0.009, 0.009, '#985837', 10)
    }
  }
  s.oval(0, -0.134, -0.608, 0.059, 0.037, 0.036, '#65302d', -0.35, 20)
  s.oval(0, -0.125, -0.629, 0.043, 0.023, 0.02, '#d17765', -0.34, 16)
  s.ball(0.009, -0.116, -0.649, 0.012, 0.006, 0.003, ivory)
  // Floating brow and segmented ear seals wrap around the curved glass.
  s.oval(0, 0.044, -0.073, 0.544, 0.218, 0.494, rubber, 0.015, 48)
  s.plate(
    0,
    0.19,
    -0.086,
    rubber,
    [
      [-0.035, 0.487, 0.462],
      [0.022, 0.509, 0.49],
      [0.054, 0.482, 0.447],
    ],
    0.49,
  )
  s.plate(
    0,
    0.235,
    -0.075,
    paint,
    [
      [-0.038, 0.534, 0.517],
      [0.008, 0.525, 0.503],
      [0.086, 0.407, 0.407],
      [0.129, 0.312, 0.345],
    ],
    0.49,
  )
  s.plate(
    0,
    0.327,
    -0.02,
    paint,
    [
      [-0.06, 0.185, 0.468],
      [0.046, 0.151, 0.353],
      [0.1, 0.105, 0.254],
    ],
    0.21,
  )
  s.box(0, 0.33, -0.441, 0.062, 0.015, 0.15, ivory).rotation.x = -0.72
  for (const k of sides) {
    s.plate(
      k * 0.232,
      0.298,
      -0.17,
      gunmetal,
      [
        [-0.027, 0.058, 0.253],
        [0.056, 0.044, 0.176],
      ],
      0.27,
    )
    for (let i = 0; i < 3; i++)
      s.box(
        k * (0.283 + i * 0.045),
        0.252,
        -0.472 + i * 0.036,
        0.023,
        0.042,
        0.032,
        rubber,
      ).rotation.y = -k * 0.55
    s.plate(
      k * 0.454,
      -0.041,
      -0.174,
      gunmetal,
      [
        [-0.176, 0.068, 0.162],
        [0.03, 0.102, 0.231],
        [0.165, 0.079, 0.206],
      ],
      0.48,
    ).rotation.z = -k * 0.19
    s.plate(
      k * 0.461,
      -0.067,
      -0.205,
      paint,
      [
        [-0.163, 0.041, 0.134],
        [-0.096, 0.088, 0.175],
        [0.074, 0.095, 0.173],
        [0.116, 0.074, 0.149],
      ],
      0.37,
    ).rotation.z = -k * 0.21
    s.box(k * 0.483, -0.027, -0.38, 0.053, 0.106, 0.019, rubber, 0.007).rotation.z = -k * 0.2
    s.box(k * 0.483, -0.026, -0.392, 0.026, 0.076, 0.01, light).rotation.z = -k * 0.2
    for (const [x, r, c] of [
      [0.498, 0.159, rubber],
      [0.54, 0.133, steel],
      [0.564, 0.108, paint],
      [0.578, 0.072, gunmetal],
      [0.594, 0.045, light],
    ] as const)
      s.cylinder(k * x, 0.003, 0.026, r, 0.04, c, r, 12).rotation.z = Math.PI / 2
    s.box(0.41 * k, 0.014, 0.337, 0.096, 0.253, 0.092, gunmetal, 0.024).rotation.y = k * 0.45
    for (let i = 0; i < 3; i++)
      s.box(0.53 * k, -0.106 + i * 0.035, -0.252, 0.022, 0.014, 0.112, rubber, 0.003).rotation.z =
        -0.18 * k
    s.box(0.538 * k, -0.099, -0.078, 0.036, 0.185, 0.032, red, 0.006).rotation.z = -0.18 * k
    for (let j = 0; j < 3; j++)
      s.box(k * 0.307, 0.012 - 0.046 * j, 0.448, 0.123, 0.021, 0.031, rubber, 0.007).rotation.y =
        k * 0.52
    s.box(0.24 * k, 0.182, 0.435, 0.048, 0.172, 0.037, ivory, 0.008).rotation.x = -0.33
  }
  s.plate(0, -0.065, 0.47, rubber, [
    [-0.106, 0.215, 0.044],
    [-0.056, 0.269, 0.048],
    [0.069, 0.269, 0.047],
    [0.112, 0.191, 0.047],
  ])
  s.box(0, -0.056, 0.519, 0.366, 0.04, 0.018, light, 0.008)
  s.plate(0, 0.175, 0.44, paint, [
    [-0.099, 0.185, 0.056],
    [0.012, 0.179, 0.046],
    [0.124, 0.142, 0.017, -0.057],
  ])
  for (const k of sides)
    s.box(0.069 * k, 0.181, 0.492, 0.129, 0.03, 0.015, ivory, 0.004).rotation.z = k * 0.42
  for (const k of sides) {
    s.box(0.36 * k, 0.012, 0.399, 0.049, 0.177, 0.063, red, 0.012).rotation.y = 0.52 * k
    s.box(0.164 * k, 0.053, 0.507, 0.064, 0.022, 0.017, steel)
    s.box(k * 0.078, 0.31, 0.369, 0.052, 0.186, 0.035, gunmetal, 0.007).rotation.x = -0.8
    for (const j of [0, 1, 2])
      s.box(k * 0.078, 0.268 + 0.037 * j, 0.439 - 0.036 * j, 0.037, 0.012, 0.023, steel)
  }
  modelDetail(head, 'Helmet', s.armor(head), { paint })
  visor(head, false, lens)
  return sides.map((k) => {
    const ear = pivot(head, 0.405 * k, 0.282, 0.028)
    s.ball(0.049 * k, 0.059, 0, 0.181, 0.18, 0.109, rubber, 28)
    s.ball(0.051 * k, 0.067, 0, 0.167, 0.165, 0.112, trim, 28)
    s.ball(0.051 * k, 0.069, -0.041, 0.144, 0.146, 0.094, '#d99a58', 28)
    s.ball(0.051 * k, 0.069, -0.069, 0.111, 0.11, 0.08, '#a85e49', 28)
    s.ball(0.055 * k, 0.055, -0.099, 0.093, 0.092, 0.057, '#ec9c78', 28)
    s.ball(0.054 * k, 0.069, 0.061, 0.118, 0.121, 0.06, gunmetal, 20)
    s.ball(0.055 * k, 0.072, 0.083, 0.086, 0.084, 0.046, red, 20)
    s.armor(ear)
    return ear
  })
}

function chest(torso: T.Group, s: Plating, paint: string) {
  s.plate(0, 0, 0, rubber, [
    [0.719, 0.237, 0.17],
    [0.864, 0.295, 0.206],
    [1.098, 0.246, 0.174],
    [1.374, 0.389, 0.24],
    [1.51, 0.334, 0.194],
    [1.602, 0.211, 0.17],
  ])
  for (let i = 0; i < 3; i++)
    s.plate(0, 0.959 + i * 0.084, -0.014, i === 2 ? steel : gunmetal, [
      [-0.057, 0.225, 0.194],
      [0.005, 0.27, 0.217],
      [0.06, 0.253, 0.21],
    ])
  s.plate(0, 1.35, 0, paint, [
    [-0.191, 0.247, 0.213],
    [-0.097, 0.35, 0.271],
    [0.091, 0.414, 0.255],
    [0.178, 0.293, 0.179],
  ])
  s.cylinder(0, 1.536, 0, 0.275, 0.123, gunmetal, 0.321, 12)
  s.cylinder(0, 1.573, 0, 0.321, 0.064, gunmetal, 0.357, 12)
  s.cylinder(0, 1.608, 0, 0.306, 0.045, rubber, 0.324, 12)
  s.box(0.255, 1.56, -0.224, 0.134, 0.119, 0.089, rubber, 0.022).rotation.y = -0.458
  s.plate(0, 0.893, 0, gunmetal, [
    [-0.056, 0.3, 0.2],
    [0, 0.326, 0.219],
    [0.066, 0.322, 0.218],
  ])
  s.box(0, 0.894, -0.228, 0.18, 0.127, 0.062, steel, 0.017)
  s.box(0, 0.894, -0.264, 0.122, 0.058, 0.022, rubber, 0.009)
  for (const k of sides) {
    s.plate(
      k * 0.172,
      1.353,
      -0.208,
      gunmetal,
      [
        [-0.122, 0.132, 0.066],
        [0.051, 0.193, 0.068],
        [0.148, 0.134, 0.036],
      ],
      0.22,
    ).rotation.z = k * 0.14
    s.plate(
      k * 0.179,
      1.383,
      -0.244,
      paint,
      [
        [-0.127, 0.125, 0.061],
        [0.021, 0.18, 0.061],
        [0.115, 0.118, 0.032],
      ],
      0.21,
    ).rotation.z = k * 0.21
    s.box(k * 0.155, 1.324, -0.312, 0.187, 0.024, 0.021, ivory, 0.005).rotation.z = k * 0.28
    s.box(k * 0.145, 1.158, -0.245, 0.126, 0.046, 0.023, light, 0.007)
    s.box(k * 0.272, 0.883, -0.108, 0.163, 0.178, 0.174, '#364145', 0.024).rotation.y = k * 0.25
    s.box(k * 0.285, 0.919, -0.19, 0.14, 0.065, 0.044, steel, 0.014).rotation.y = k * 0.25
    s.box(k * 0.27, 0.895, -0.217, 0.035, 0.07, 0.017, rubber)
  }
  s.plate(0, 1.37, -0.314, gunmetal, [
    [-0.106, 0.045, 0.02],
    [0.037, 0.091, 0.031],
    [0.082, 0.054, 0.02],
  ])
  s.box(0, 1.379, -0.348, 0.046, 0.069, 0.012, light, 0.006)
  // Articulated collar between the smaller helmet and the shoulder plates.
  s.cylinder(0, 1.66, 0, 0.182, 0.19, rubber, 0.215, 12)
  s.cylinder(0, 1.69, 0, 0.19, 0.032, steel, 0.196, 12)
  const chestPlate = modelDetail(torso, 'Torso', s.armor(torso), { paint })
  chestPlate.scale.set(0.936, 1.11, 0.95)
  chestPlate.position.y = hipSocket * (1 - chestPlate.scale.y)
  const pack = pivot(torso, 0, 1.326, 0.273)
  pack.scale.set(0.82, 0.93, 0.86)
  s.plate(0, 0, 0, gunmetal, [
    [-0.31, 0.242, 0.106],
    [-0.24, 0.311, 0.145],
    [0.218, 0.324, 0.135],
    [0.282, 0.233, 0.097],
  ])
  s.plate(0, 0.003, 0.126, paint, [
    [-0.223, 0.115, 0.057],
    [0.066, 0.184, 0.078],
    [0.203, 0.153, 0.045],
  ])
  for (let j = 0; j < 4; j++)
    s.box(
      0,
      0.111 - 0.046 * j,
      0.199,
      0.224 - j * 0.023,
      0.023,
      0.02,
      j === 0 ? light : rubber,
      0.006,
    )
  for (const k of sides) {
    const x = k * 0.287
    s.cylinder(x, -0.018, 0.047, 0.128, 0.493, rubber, 0.127, 10)
    s.cylinder(x, -0.235, 0.047, 0.124, 0.091, steel, 0.098, 10)
    s.cylinder(x, -0.281, 0.047, 0.087, 0.033, light, 0.088, 12)
    s.cylinder(x, 0.207, 0.047, 0.097, 0.083, steel, 0.126, 10)
    s.plate(x, 0.016, 0.06, paint, [
      [-0.164, 0.106, 0.119],
      [-0.092, 0.131, 0.126],
      [0.123, 0.131, 0.126],
      [0.17, 0.094, 0.1],
    ])
    s.box(x, 0.01, 0.189, 0.09, 0.197, 0.025, rubber, 0.011)
    s.box(x, 0.014, 0.207, 0.045, 0.154, 0.014, light, 0.006)
    s.box(x, 0.158, 0.178, 0.133, 0.035, 0.023, gunmetal)
  }
  modelDetail(pack, 'Backpack', s.armor(pack), { paint })
  return pack
}

function pincers(pack: T.Group, s: Plating) {
  return sides.map((k) => {
    const arm = pivot(pack, k * 0.303, 0.061, 0.024)
    s.stroke(
      [
        [0, 0, 0],
        [0.118 * k, 0.061, 0.036],
        [0.176 * k, 0.256, 0.028],
        [0.278 * k, 0.329, 0],
      ],
      0.055,
      gunmetal,
      0.05,
    )
    s.box(0.159 * k, 0.181, 0.036, 0.101, 0.202, 0.129, rust, 0.026).rotation.z = -k * 0.33
    s.cylinder(0.258 * k, 0.324, 0.007, 0.084, 0.144, steel, 0.084, 10).rotation.x = Math.PI / 2
    s.armor(arm)
    const claw = pivot(arm, 0.278 * k, 0.329, 0)
    s.plate(
      k * 0.069,
      0.053,
      0,
      red,
      [
        [-0.073, 0.099, 0.063],
        [0.049, 0.137, 0.093],
        [0.129, 0.097, 0.083],
      ],
      0.48,
    )
    s.plate(
      k * 0.217,
      0.128,
      0.001,
      red,
      [
        [-0.066, 0.084, 0.081],
        [0.056, 0.074, 0.068],
        [0.202, 0.019, 0.026],
      ],
      0.5,
    ).rotation.z = 0.37 * k
    s.cylinder(k * 0.092, 0.042, 0, 0.055, 0.2, rust, 0.055, 10).rotation.x = Math.PI / 2
    s.cylinder(k * 0.092, 0.042, 0, 0.03, 0.205, steel, 0.03, 8).rotation.x = Math.PI / 2
    s.box(k * 0.16, 0.118, 0.09, 0.102, 0.021, 0.017, ivory).rotation.z = 0.32 * k
    s.armor(claw)
    const jaw = pivot(claw, 0.028 * k, 0.128, 0)
    s.plate(
      -0.021 * k,
      0.034,
      0,
      red,
      [
        [-0.069, 0.061, 0.063],
        [0.016, 0.057, 0.058],
        [0.139, 0.016, 0.027],
      ],
      0.5,
    ).rotation.z = -0.19 * k
    s.armor(jaw)
    return { arm, claw, jaw }
  })
}
export function ranger(
  group: T.Group,
  torso: T.Group,
  head: T.Group,
  detail: number,
  skin: number,
  team: number,
) {
  const kit = outfit(skin)
  if (kit.finish) finishes.set(group, kit.finish)
  const paint = kit.finish === 6 && team === -1 ? '#ffc036' : armorColor(skin, team),
    trim = trimColor(kit, paint),
    s = new Plating(detail, {
      [rubber]: 'rubber',
      [gunmetal]: 'graphite',
      [steel]: 'brushed',
      [silver]: 'polished',
      [brass]: 'polished',
    })
  const design = helmets[helmetIndex(skin)]
  const sealed = design === 'Classic'
  const tracker = isTracker(skin)
  const ears = tracker
    ? trackerHelmet(head, detail, paint, kit.visor ? lenses[kit.visor] : undefined)
    : sealed
      ? sealedHelmet(head, s, paint, kit.visor)
      : openHelmet(head, s, paint, armorColor(skin), kit.visor)
  const topper = decorate(head, s, design)
  const pack = chest(torso, s, paint)
  const cape =
    kit.cape >= 2 || (tracker && !kit.cape)
      ? trackerMantle(torso, detail, paint, kit.cape, kit.suit)
      : undefined
  const ornament = regalia(head, torso, detail, kit, paint, trim)
  const claws = sealed ? [] : pincers(pack, s)
  // Separate the hip sockets and flexible undersuit from the chest plates.
  const pelvis = pivot(group, 0, rangerFit.hips)
  s.plate(0, 0, 0, rubber, [
    [-0.154, 0.13, 0.129],
    [-0.058, 0.274, 0.178],
    [0.072, 0.25, 0.171],
  ])
  s.plate(0, -0.069, -0.141, gunmetal, [
    [-0.098, 0.066, 0.044],
    [0.023, 0.116, 0.063],
    [0.069, 0.129, 0.054],
  ])
  for (const k of sides) {
    s.oval(0.159 * k, -0.041, 0.038, 0.15, 0.133, 0.166, rubber)
    s.box(0.259 * k, -0.052, 0.015, 0.085, 0.142, 0.23, paint, 0.025).rotation.z = 0.18 * k
  }
  s.armor(pelvis)
  const legs = sides.map((k) => {
    const hip = pivot(pelvis, 0.16 * k, 0, 0)
    const thigh = pivot(group),
      shin = pivot(group),
      foot = pivot(group)
    s.plate(0, 0, 0, gunmetal, [
      [-0.385, 0.106, 0.114],
      [-0.129, 0.129, 0.135],
      [0, 0.111, 0.111],
    ])
    s.plate(0.019 * k, -0.186, -0.014, paint, [
      [-0.122, 0.107, 0.116],
      [-0.068, 0.134, 0.146],
      [0.092, 0.147, 0.152],
      [0.131, 0.118, 0.123],
    ])
    s.box(0.154 * k, -0.156, 0, 0.03, 0.066, 0.148, ivory)
    s.box(0, -0.157, -0.15, 0.161, 0.066, 0.035, gunmetal, 0.012)
    for (let i = 0; i < 3; i++)
      s.box(0.045 * (i - 1), -0.157, -0.172, 0.019, 0.036, 0.008, steel).rotation.z = 0.22
    s.box(0, -0.214, -0.146, 0.083, 0.012, 0.024, gunmetal)
    modelDetail(thigh, 'Thigh', s.armor(thigh), { paint, mirror: k < 0 })
    s.ball(0, 0, 0, 0.123, 0.119, 0.122, rubber)
    s.plate(0, 0, 0, gunmetal, [
      [-0.377, 0.094, 0.093],
      [-0.266, 0.128, 0.123],
      [-0.082, 0.141, 0.146],
      [0, 0.113, 0.113],
    ])
    s.plate(0, -0.179, -0.017, paint, [
      [-0.123, 0.103, 0.119],
      [0.051, 0.149, 0.153],
      [0.098, 0.131, 0.123],
    ])
    s.plate(0, 0, -0.115, steel, [
      [-0.13, 0.089, 0.056],
      [-0.016, 0.123, 0.071],
      [0.075, 0.097, 0.039],
    ])
    s.plate(0, -0.004, -0.163, gunmetal, [
      [-0.082, 0.071, 0.02],
      [-0.008, 0.11, 0.041],
      [0.049, 0.083, 0.025],
    ])
    s.box(0, -0.012, -0.205, 0.108, 0.023, 0.014, ivory)
    s.box(0, -0.199, -0.163, 0.126, 0.024, 0.032, gunmetal)
    s.box(k * 0.14, -0.146, 0, 0.033, 0.107, 0.099, steel, 0.014)
    s.cylinder(k * 0.157, -0.146, 0, 0.038, 0.018, rubber, 0.038, 8).rotation.z = Math.PI / 2
    s.box(0, -0.144, 0.134, 0.136, 0.083, 0.026, rubber, 0.009)
    s.box(0, -0.144, 0.152, 0.083, 0.028, 0.016, light)
    modelDetail(shin, 'Shin', s.armor(shin), { paint, mirror: k < 0 })
    s.plate(0, 0, -0.053, rubber, [
      [-0.165, 0.143, 0.217],
      [-0.129, 0.156, 0.23],
      [-0.068, 0.154, 0.218],
    ])
    s.plate(0, 0, -0.042, gunmetal, [
      [-0.091, 0.154, 0.227],
      [-0.016, 0.154, 0.214],
      [0.077, 0.123, 0.132, 0.029],
    ])
    s.plate(0, 0, -0.157, trim, [
      [-0.085, 0.146, 0.119],
      [-0.019, 0.143, 0.107],
      [0.034, 0.112, 0.071, 0.029],
    ])
    s.box(0, -0.044, 0.17, 0.176, 0.041, 0.018, gunmetal)
    for (const i of [-1, 0, 1]) s.box(i * 0.092, -0.126, -0.278, 0.036, 0.066, 0.018, '#41474c')
    modelDetail(foot, 'Boot', s.armor(foot), { paint: trim })
    foot.scale.set(0.87, 1, 0.92)
    return { hip, thigh, shin, foot }
  })
  const sleeves = sides.map((k) => {
    const shoulder = pivot(torso, 0.355 * k, rangerFit.shoulders - torsoBase, 0)
    shoulder.scale.setScalar(0.945)
    const upper = pivot(torso),
      lower = pivot(torso),
      hand = pivot(torso)
    s.ball(0, 0, 0, 0.157, 0.153, 0.17, rubber)
    s.plate(0.038 * k, 0, 0, gunmetal, [
      [-0.131, 0.173, 0.2],
      [0.076, 0.164, 0.195],
      [0.148, 0.108, 0.13],
    ])
    s.plate(0.044 * k, 0.031, 0, trim, [
      [-0.097, 0.179, 0.209],
      [0.035, 0.172, 0.204],
      [0.137, 0.111, 0.142],
    ])
    s.plate(k * 0.048, 0.056, 0, gunmetal, [
      [-0.04, 0.179, 0.213],
      [0.013, 0.177, 0.203],
      [0.115, 0.119, 0.144],
    ])
    s.plate(k * 0.048, 0.094, 0, trim, [
      [-0.04, 0.178, 0.211],
      [0.03, 0.161, 0.192],
      [0.092, 0.122, 0.151],
    ])
    s.box(0.054 * k, -0.046, -0.216, 0.143, 0.024, 0.026, rubber, 0.004)
    s.box(k * 0.05, 0.101, -0.201, 0.092, 0.032, 0.026, ivory).rotation.x = 0.32
    s.box(k * 0.223, -0.014, 0, 0.021, 0.081, 0.224, gunmetal, 0.008)
    for (let i = 0; i < 3; i++)
      s.box(k * 0.238, -0.014, 0.054 * (i - 1), 0.012, 0.051, 0.028, ivory).rotation.x = -0.44 * k

    modelDetail(shoulder, 'Shoulder', s.armor(shoulder), { paint: trim, mirror: k < 0 })
    s.cylinder(0, -0.169, 0, 0.114, 0.317, gunmetal, 0.098, 10)
    s.cylinder(0, -0.185, 0, 0.119, 0.071, steel, 0.119, 10)
    s.ball(0, -0.323, 0, 0.106, 0.107, 0.105, rubber)
    s.armor(upper)
    s.plate(0, 0, 0, rubber, [
      [-0.343, 0.084, 0.089],
      [-0.068, 0.117, 0.117],
      [0, 0.086, 0.084],
    ])
    s.plate(0, 0, 0, trim, [
      [-0.261, 0.113, 0.113],
      [-0.084, 0.132, 0.132],
      [-0.04, 0.111, 0.111],
    ])
    s.cylinder(0, -0.271, 0, 0.116, 0.044, steel, 0.108, 10)
    s.cylinder(0, -0.301, 0, 0.098, 0.022, gunmetal, 0.094, 10)
    s.box(k * 0.119, -0.134, 0, 0.029, 0.124, 0.061, gunmetal, 0.008)
    s.box(k * 0.136, -0.134, 0, 0.014, 0.089, 0.026, light)
    modelDetail(lower, 'Vambrace', s.armor(lower), { paint: trim, mirror: k < 0 })
    s.box(0, 0, 0, 0.178, 0.166, 0.173, rubber, 0.045)
    for (let i = 0; i < 3; i++)
      s.box(0, 0.055 - i * 0.057, -0.062, 0.159, 0.05, 0.106, gunmetal, 0.016)
    s.oval(-k * 0.084, 0.029, -0.011, 0.052, 0.061, 0.089, steel)
    s.box(k * 0.086, 0, 0, 0.033, 0.123, 0.124, trim, 0.012)
    s.armor(hand)
    return { shoulder, upper, lower, hand }
  })
  return { topper, pack, claws, ears, pelvis, legs, sleeves, cape, ornament }
}
