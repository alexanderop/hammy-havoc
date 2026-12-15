import { detail, type ModelName } from './detail'
import { AlienGait } from './alienGait'
import * as T from 'three'
import { Plating } from './plating'
import { pivot } from './sculpt'
import type { Pilot } from './arena'
import type { Species } from './encounters'

const ink = '#100e21',
  joint = '#322842',
  bone = '#ebd9b7',
  steel = '#8e83a5',
  white = '#ffffff'
const colors = {
  skitter: { outer: '#177761', rim: '#69cc72', inner: '#0d353c', light: '#baff27' },
  wraith: { outer: '#673ab3', rim: '#c891fa', inner: '#321d65', light: '#21f6ff' },
  titan: { outer: '#9f4227', rim: '#e6ab55', inner: '#452637', light: '#ff5219' },
}
type Palette = typeof colors.skitter
const { sin, cos, PI, max, min, sqrt } = Math
const sides = [-1, 1]

// Each moving part is baked once per species. Retain the CPU template, but
// give instances independent GPU lifetimes when pilots leave the arena.
const templates = new Map<string, T.BufferGeometry>()
type Sculpt = (part: Plating) => void
function bodyPart(parent: T.Group, material: T.MeshPhongMaterial, id: string, draw: Sculpt) {
  let geometry = templates.get(id)
  if (!geometry) {
    const part = new Plating(0.64)
    draw(part)
    const source = part.finish(new T.Group())
    source.material.dispose()
    geometry = source.geometry
    templates.set(id, geometry)
  }
  const mesh = new T.Mesh(geometry.clone(), material)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

// A full-strength primary channel marks a luminous inset. The rest of the
// shell keeps its scene lighting and casts the same shadow as the pilot rigs.
function cuticle() {
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    specular: 0x817794,
    shininess: 48,
  })
  const dissolve = { value: 0 },
    pulse = { value: 0 },
    hit = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms['dissolve'] = dissolve
    shader.uniforms['bioPulse'] = pulse
    shader.uniforms['shellHit'] = hit
    shader.fragmentShader =
      'uniform float bioPulse; uniform float shellHit; uniform float dissolve;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
     vec3 shell=diffuseColor.rgb;
     if(dissolve>0.){
       float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
       if(threshold<dissolve)discard;
       if(threshold<dissolve+.13) outgoingLight+=vec3(.09,.68,.94);
     }
     float opal=step(.992,max(max(shell.r,shell.g),shell.b));
     float contour=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
     outgoingLight+=shell*.11+vec3(.13,.16,.28)*pow(contour,3.);
     outgoingLight=mix(outgoingLight,shell*(1.46+bioPulse*1.65)*(1.-.69*contour),opal);
     outgoingLight+=shellHit*vec3(1.,.51,.27)*(.34+.6*contour);
     #include <opaque_fragment>
   `,
      )
  }
  return { material, pulse, hit, dissolve }
}

function face(s: Plating, kind: Species, c: Palette) {
  const { outer, rim, inner, light } = c
  if (kind === 'skitter') {
    // An insectoid brow slopes down over a pair of luminous compound eyes.
    s.oval(0, 0.034, 0.02, 0.32, 0.294, 0.334, inner, -0.17, 22)
    s.oval(0, -0.038, -0.163, 0.308, 0.209, 0.233, ink, -0.31, 24)
    s.plate(0, 0.044, -0.026, outer, [
      [0, 0.315, 0.295],
      [0.14, 0.323, 0.291],
      [0.285, 0.204, 0.206, 0.078],
      [0.352, 0.04, 0.113, 0.17],
    ])
    for (const k of sides) {
      s.oval(k * 0.159, 0.015, -0.345, 0.135, 0.064, 0.043, light, 0.03, 18).rotation.set(
        0,
        -k * 0.43,
        k * 0.34,
      )
      s.ball(k * 0.129, 0.018, -0.391, 0.018, 0.041, 0.013, ink)
      s.ball(k * 0.109, 0.038, -0.395, 0.015, 0.01, 0.009, white)
      s.ball(k * 0.269, -0.059, -0.276, 0.033, 0.026, 0.031, light)
      s.ball(k * 0.3, -0.094, -0.218, 0.019, 0.016, 0.018, light)
      s.stroke(
        [
          [k * 0.018, 0.047, -0.386],
          [k * 0.203, 0.135, -0.335],
          [k * 0.335, 0.161, -0.159],
          [k * 0.408, 0.156, 0.051],
        ],
        0.049,
        rim,
        0.008,
      )
      s.stroke(
        [
          [k * 0.194, -0.115, -0.252],
          [k * 0.199, -0.256, -0.362],
          [k * 0.056, -0.287, -0.425],
        ],
        0.068,
        bone,
        0.003,
      )
      s.stroke(
        [
          [k * 0.113, -0.148, -0.314],
          [k * 0.13, -0.198, -0.374],
          [k * 0.062, -0.217, -0.408],
        ],
        0.028,
        rim,
        0.003,
      )
      s.stroke(
        [
          [k * 0.185, 0.208, -0.061],
          [k * 0.303, 0.355, 0.12],
          [k * 0.348, 0.465, 0.33],
        ],
        0.041,
        inner,
        0.012,
      )
      s.ball(k * 0.349, 0.464, 0.332, 0.033, 0.045, 0.038, light)
    }
    s.stroke(
      [
        [0, 0.059, -0.358],
        [0, 0.3, -0.134],
        [0, 0.374, 0.181],
        [0, 0.299, 0.414],
      ],
      0.059,
      outer,
      0.012,
    )
  } else if (kind === 'wraith') {
    // A narrow split crown encloses one floating iris.
    s.oval(0, 0.04, 0.019, 0.267, 0.316, 0.245, outer, -0.28, 24)
    s.oval(0, -0.014, -0.115, 0.228, 0.255, 0.196, ink, -0.28, 24)
    for (const k of sides) {
      s.plate(k * 0.219, 0, -0.025, outer, [
        [-0.289, 0.016, 0.027, -0.134],
        [-0.052, 0.08, 0.19],
        [0.128, 0.104, 0.206],
        [0.308, 0.061, 0.101, 0.072],
        [0.535, 0.008, 0.013, 0.224],
      ]).rotation.z = -k * 0.268
      s.stroke(
        [
          [k * 0.13, -0.223, -0.182],
          [k * 0.206, -0.024, -0.229],
          [k * 0.269, 0.136, -0.221],
          [k * 0.345, 0.442, 0.105],
        ],
        0.024,
        rim,
        0.009,
      )
      s.stroke(
        [
          [k * 0.035, 0.138, -0.264],
          [k * 0.159, 0.176, -0.237],
          [k * 0.238, 0.273, -0.111],
        ],
        0.035,
        rim,
        0.01,
      )
      s.stroke(
        [
          [k * 0.078, -0.163, -0.269],
          [k * 0.106, -0.277, -0.246],
          [k * 0.209, -0.432, -0.116],
        ],
        0.019,
        light,
        0.002,
      )
    }
    s.ball(0, 0.012, -0.306, 0.176, 0.091, 0.042, light, 20)
    s.ball(0, 0.012, -0.339, 0.08, 0.12, 0.028, inner)
    s.ball(0, 0.012, -0.36, 0.026, 0.086, 0.011, white)
    s.stroke(
      [
        [0, 0.157, -0.256],
        [0, 0.303, -0.147],
        [0, 0.414, 0.086],
      ],
      0.062,
      rim,
      0.006,
    )
    for (let j = 0; j < 3; j++)
      s.ball(0, -0.125 - j * 0.04, -0.297 + j * 0.026, 0.036 - j * 0.01, 0.01, 0.011, light)
  } else {
    // Ember-lit mask, cheek armour and segmented sweeping horns.
    s.plate(0, 0, 0, inner, [
      [-0.201, 0.18, 0.18],
      [-0.118, 0.294, 0.239],
      [0.122, 0.347, 0.281],
      [0.278, 0.251, 0.223],
      [0.314, 0.119, 0.149],
    ])
    s.plate(0, 0, -0.222, ink, [
      [-0.217, 0.122, 0.11],
      [-0.065, 0.271, 0.139],
      [0.092, 0.288, 0.127],
      [0.163, 0.186, 0.076],
    ])
    for (const k of sides) {
      s.plate(k * 0.254, -0.046, -0.161, outer, [
        [-0.161, 0.048, 0.118],
        [-0.101, 0.086, 0.183],
        [0.101, 0.072, 0.126],
      ]).rotation.z = -k * 0.27
      s.box(k * 0.129, 0.017, -0.36, 0.216, 0.071, 0.036, light, 0.012).rotation.z = k * 0.246
      s.box(k * 0.109, 0.018, -0.38, 0.094, 0.022, 0.012, white).rotation.z = k * 0.246
      s.stroke(
        [
          [k * 0.012, 0.029, -0.368],
          [k * 0.158, 0.107, -0.354],
          [k * 0.332, 0.128, -0.22],
        ],
        0.056,
        rim,
        0.036,
      )
      s.stroke(
        [
          [k * 0.247, 0.151, -0.014],
          [k * 0.384, 0.209, -0.024],
          [k * 0.509, 0.357, 0.012],
          [k * 0.517, 0.616, 0.159],
        ],
        0.114,
        rim,
        0.005,
      )
      s.stroke(
        [
          [k * 0.269, 0.155, -0.019],
          [k * 0.372, 0.19, -0.022],
          [k * 0.433, 0.241, -0.012],
        ],
        0.137,
        outer,
        0.079,
      )
      s.ball(k * 0.337, 0.131, -0.131, 0.064, 0.066, 0.047, light)
      s.stroke(
        [
          [k * 0.166, -0.189, -0.263],
          [k * 0.205, -0.148, -0.39],
          [k * 0.191, -0.039, -0.441],
        ],
        0.048,
        bone,
        0.003,
      )
    }
    s.plate(0, 0.065, -0.142, outer, [
      [0, 0.057, 0.128, -0.158],
      [0.139, 0.139, 0.227],
      [0.267, 0.101, 0.174, 0.149],
      [0.323, 0.023, 0.121, 0.207],
    ])
    s.plate(0, 0.188, -0.363, light, [
      [-0.066, 0.007, 0.012],
      [0.015, 0.043, 0.013],
      [0.073, 0.008, 0.011, 0.036],
    ])
    for (let j = -2; j <= 2; j++)
      s.box(
        j * 0.048,
        -0.122,
        -0.367,
        0.021,
        0.111 - 0.012 * Math.abs(j),
        0.022,
        light,
      ).rotation.z = -j * 0.11
  }
}

function torso(s: Plating, kind: Species, c: Palette) {
  const { outer, rim, inner, light } = c
  const heavy = kind === 'titan',
    bug = kind === 'skitter'
  const width = heavy ? 0.51 : bug ? 0.341 : 0.3
  s.oval(0, -0.06, 0, width * 0.8, 0.416, 0.244, ink, -0.24)
  if (bug) {
    s.oval(0, -0.078, 0.279, 0.363, 0.36, 0.484, inner, 0.12)
    for (let i = 0; i < 4; i++) {
      const w = 0.384 - 0.039 * i
      s.plate(0, -0.018 - 0.016 * i, 0.162 + 0.138 * i, outer, [
        [-0.247, w * 0.65, 0.103],
        [0.041, w, 0.147],
        [0.263, w * 0.64, 0.128],
        [0.359, 0.048, 0.062],
      ]).rotation.x = 0.18 + i * 0.128
      s.ball(0, 0.314, 0.273 + 0.134 * i, 0.038, 0.03, 0.073, light)
    }
  }
  for (let i = 0; i < 3; i++) {
    const w = width * (0.5 + 0.073 * i)
    s.plate(0, -0.327 + 0.093 * i, -0.039, i === 2 ? outer : inner, [
      [-0.072, w * 0.69, 0.144],
      [0.018, w, 0.192],
      [0.079, w, 0.207],
    ])
  }
  for (const k of sides) {
    s.plate(k * width * 0.47, 0.065, -0.033, outer, [
      [-0.155, 0.076, 0.166],
      [0.013, width * 0.54, 0.266],
      [0.172, width * 0.56, 0.224],
      [0.226, 0.075, 0.142],
    ]).rotation.z = -k * 0.3
    s.plate(k * width * 0.51, 0.094, -0.245, rim, [
      [-0.075, 0.047, 0.034],
      [0.043, width * 0.47, 0.054],
      [0.11, width * 0.42, 0.023],
    ]).rotation.z = -k * 0.4
    for (let i = 0; i < 3; i++) {
      s.box(
        k * width * 0.45,
        -0.092 - 0.083 * i,
        -0.229,
        0.136 - i * 0.019,
        0.022,
        0.023,
        i === 0 ? light : steel,
      ).rotation.z = 0.39 * k
    }
    if (heavy) {
      s.plate(0.404 * k, 0.241, 0.15, inner, [
        [-0.227, 0.142, 0.159],
        [0.104, 0.198, 0.238],
        [0.311, 0.123, 0.104, 0.031],
        [0.45, 0.013, 0.034, 0.078],
      ]).rotation.z = -0.42 * k
      for (let i = 0; i < 3; i++)
        s.box(0.428 * k, 0.204 + 0.067 * i, 0.352, 0.166, 0.027, 0.02, light)
    }
  }
  // The glowing socket doubles as a long-range visual cue for charging.
  for (const [z, r, color] of [
    [-0.291, 0.146, ink],
    [-0.309, 0.119, rim],
    [-0.331, 0.096, inner],
    [-0.348, 0.078, light],
    [-0.367, 0.037, white],
  ] as const) {
    s.cylinder(0, 0.033, z, r, 0.03, color, r, heavy ? 8 : 6).rotation.x = PI / 2
  }
}

function shoulder(s: Plating, kind: Species, c: Palette, k: number) {
  const heavy = kind === 'titan'
  const r = heavy ? 0.199 : 0.117
  s.ball(0, 0, 0, r, r, r, joint)
  s.cylinder(0, -0.157, 0, r * 0.85, 0.31, ink, r * 0.648, 9)
  s.plate(0, -0.05, 0, c.outer, [
    [-0.183, r * 0.93, r * 0.9],
    [-0.047, r * 1.35, r * 1.251],
    [0.104, r * 1.5, r * 1.42],
    [0.18, r, r],
  ])
  s.cylinder(0, -0.283, 0, r * 0.75, 0.064, c.rim, r * 0.856, 10)
  if (heavy) {
    s.plate(k * 0.062, 0.048, 0, c.rim, [
      [-0.143, 0.281, 0.277],
      [0.069, 0.294, 0.306],
      [0.204, 0.217, 0.217],
      [0.242, 0.069, 0.083],
    ])
    s.plate(k * 0.062, 0.071, 0, c.outer, [
      [-0.114, 0.292, 0.293],
      [0.056, 0.306, 0.32],
      [0.218, 0.219, 0.236],
      [0.274, 0.064, 0.088],
    ])
    for (let i = 0; i < 3; i++) {
      s.box(k * (0.07 + 0.061 * i), 0.08, -0.315, 0.026, 0.13, 0.025, c.light).rotation.z =
        -k * 0.29
      s.cylinder(0.166 * k, 0.247, -0.155 + 0.159 * i, 0.008, 0.23, c.rim, 0.073, 7).rotation.z =
        -0.49 * k
    }
  } else {
    s.plate(0.063 * k, 0.094, 0.069, c.rim, [
      [-0.12, 0.063, 0.133],
      [0.036, 0.084, 0.173],
      [kind === 'wraith' ? 0.36 : 0.211, 0.007, 0.018, 0.273],
    ]).rotation.z = -k * 0.428
    s.ball(0, -0.043, -0.146, 0.053, 0.08, 0.026, c.light)
  }
}
function claw(s: Plating, kind: Species, c: Palette, k: number) {
  const heavy = kind === 'titan',
    bug = kind === 'skitter'
  const r = heavy ? 0.217 : bug ? 0.124 : 0.086
  s.ball(0, 0, 0, r * 0.72, r * 0.78, r * 0.78, joint)
  s.plate(0, -0.219, 0, c.inner, [
    [-0.237, r * 0.69, r * 0.66],
    [-0.189, r, r],
    [0.098, r * 0.91, r],
    [0.173, r * 0.54, r * 0.54],
  ])
  s.plate(0.016 * k, -0.186, 0, c.outer, [
    [-0.168, r * 0.81, r * 0.97],
    [-0.127, r * 1.14, r * 1.13],
    [0.066, r, r],
    [0.175, 0.026, r * 0.8, -0.087],
  ])
  s.cylinder(0, -0.354, 0, r, 0.032, c.rim, r, 9)
  if (bug) {
    // Double-hook sickles fold underneath the elbows while stalking.
    for (const side of sides) {
      const x = 0.036 * side
      s.stroke(
        [
          [x, -0.336, 0.016],
          [x, -0.533, -0.121],
          [x * 0.69, -0.651, -0.313],
          [x * 0.2, -0.561, -0.579],
        ],
        0.061,
        bone,
        0.0025,
      )
    }
    s.stroke(
      [
        [0.105 * k, -0.13, -0.018],
        [0.078 * k, -0.376, -0.049],
        [0.051 * k, -0.617, -0.297],
      ],
      0.028,
      c.light,
      0.009,
    )
  } else {
    s.ball(0, -0.437, 0, r * 0.91, r * 0.84, r * 0.9, joint)
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.57 * r
      s.stroke(
        [
          [x, -0.424, -0.032],
          [x, -0.543, -0.093],
          [x, -0.603, 0.018],
        ],
        r * 0.309,
        heavy ? c.rim : bone,
        0.009,
      )
    }
    if (heavy) {
      s.box(k * 0.223, -0.183, 0, 0.076, 0.336, 0.27, c.rim, 0.021)
      for (let j = 0; j < 3; j++)
        s.box(0.265 * k, -0.099 - 0.076 * j, 0, 0.025, 0.038, 0.203, c.light)
    }
    s.ball(0, -0.557, 0.046, r * 0.82, r * 0.87, r * 0.84, c.light)
    s.ball(0, -0.557 - r * 0.58, 0.046, r * 0.485, r * 0.44, r * 0.461, white)
  }
}

function sail(s: Plating, c: Palette, k: number) {
  for (let i = 0; i < 3; i++) {
    const x = 0.168 * k * i
    const blade = s.plate(x, 0.115 * i, 0, i === 1 ? c.inner : c.outer, [
      [-0.24, 0.043, 0.067],
      [0.119, 0.114, 0.11],
      [0.428, 0.109, 0.079, 0.159],
      [0.83 - 0.05 * i, 0.009, 0.009, 0.31],
    ])
    blade.rotation.z = -k * (0.199 + 0.311 * i)
    const p = 0.199 + 0.311 * i
    const tip = 0.77 - i * 0.05
    s.stroke(
      [
        [x, 0.115 * i, -0.107],
        [x + k * sin(p) * 0.327, 0.115 * i + cos(p) * 0.327, 0.007],
        [x + k * sin(p) * tip, 0.115 * i + cos(p) * tip, 0.231],
      ],
      0.025,
      i === 1 ? c.rim : c.light,
      0.006,
    )
  }
  s.stroke(
    [
      [0, -0.115, 0.067],
      [k * 0.186, -0.346, 0.211],
      [k * 0.146, -0.728, 0.271],
      [k * 0.412, -1.03, 0.473],
    ],
    0.127,
    c.outer,
    0.006,
  )
  s.stroke(
    [
      [k * 0.073, -0.147, 0.021],
      [k * 0.231, -0.363, 0.1],
      [k * 0.174, -0.737, 0.199],
      [k * 0.396, -1.01, 0.426],
    ],
    0.025,
    c.light,
    0.005,
  )
}

const down = new T.Vector3(0, -1, 0)
function legPart(s: Plating, c: Palette, bug: boolean, upper: boolean) {
  const r = bug ? 0.083 : upper ? 0.162 : 0.144
  s.cylinder(0, -0.26, 0, r * 0.806, 0.52, ink, r * 0.713, 8)
  s.plate(0, -0.231, 0, upper ? c.inner : c.outer, [
    [-0.204, r * 0.622, r * 0.621],
    [-0.1, r, r],
    [0.076, r * 1.154, r * 1.14],
    [0.192, r * 0.764, r * 0.718],
  ])
  s.ball(0, 0, 0, r, r, r, joint)
  s.box(0, -0.196, -r * 1.079, r * 0.375, 0.167, 0.022, c.light)
  if (upper) {
    s.cylinder(0, -0.397, 0, r * 0.79, 0.036, c.rim, r * 0.8, 9)
  } else if (bug) {
    s.cylinder(0, -0.482, 0, r * 0.691, 0.182, bone, 0.01, 7)
    s.cylinder(0, 0.067, 0, 0.006, 0.192, c.rim, r * 0.97, 7).rotation.x = 0.67
  } else {
    s.plate(0, -0.062, -0.117, c.rim, [
      [-0.124, 0.068, 0.052],
      [0.036, 0.148, 0.081],
      [0.145, 0.112, 0.053],
    ])
  }
}

export function alienModel(kind: Species) {
  const group = new T.Group(),
    root = pivot(group, 0, 0)
  const { material, pulse, hit, dissolve } = cuticle()
  const c = colors[kind],
    bug = kind === 'skitter',
    ghost = kind === 'wraith',
    heavy = kind === 'titan'
  const species = bug ? 'Skitter' : ghost ? 'Wraith' : 'Titan'
  function part(parent: T.Group, id: string, draw: Sculpt, name?: ModelName, mirror = false) {
    const mesh = bodyPart(parent, material, kind + id, draw)
    return name ? detail(parent, name, mesh, { material, mirror, distance: heavy ? 34 : 22 }) : mesh
  }
  const y = ghost ? 1.18 : bug ? 1.13 : 1.168
  root.scale.setScalar(heavy ? 1.77 : 1)
  const body = pivot(root, 0, y),
    head = pivot(body, 0, bug ? 0.47 : 0.486, bug ? -0.221 : -0.14)
  part(body, 'body', (s) => torso(s, kind, c), `${species}Body`)
  part(head, 'face', (s) => face(s, kind, c), `${species}Head`)
  if (ghost)
    part(body, 'skirt', (s) => {
      s.plate(0, -0.54, 0.063, c.outer, [
        [-0.37, 0.009, 0.02, 0.262],
        [-0.144, 0.086, 0.129, 0.072],
        [0.139, 0.186, 0.188],
        [0.272, 0.122, 0.123],
      ])
      s.stroke(
        [
          [0, -0.29, -0.162],
          [0, -0.57, -0.091],
          [0, -0.85, 0.218],
        ],
        0.033,
        c.light,
        0.004,
      )
    })
  const arms = sides.map((k) => {
    const shoulderJoint = pivot(body, k * (heavy ? 0.54 : bug ? 0.342 : 0.335), 0.142)
    const elbow = pivot(shoulderJoint, 0, -0.356, 0)
    part(shoulderJoint, 'arm' + k, (s) => shoulder(s, kind, c, k), `${species}Upper`, k < 0)
    part(elbow, 'claw' + k, (s) => claw(s, kind, c, k), `${species}Claw`, k < 0)
    const wing = ghost ? pivot(body, k * 0.208, 0.1, 0.23) : undefined
    if (wing) part(wing, 'wing' + k, (s) => sail(s, c, k), 'WraithWing', k < 0)
    return { k, shoulderJoint, elbow, wing }
  })
  const legs = Array.from({ length: ghost ? 0 : bug ? 4 : 2 }, (_, i) => {
    const k = i % 2 ? 1 : -1,
      z = bug ? (i < 2 ? -0.31 : 0.41) : 0
    const thigh = part(
      root,
      'thigh',
      (s) => legPart(s, c, bug, true),
      bug ? 'SkitterThigh' : 'TitanThigh',
    )
    const shin = part(
      root,
      'shin',
      (s) => legPart(s, c, bug, false),
      bug ? 'SkitterShin' : 'TitanShin',
    )
    const foot = heavy
      ? part(root, 'foot', (s) => {
          s.plate(0, 0, 0, c.inner, [
            [-0.116, 0.173, 0.261, -0.064],
            [-0.029, 0.184, 0.284, -0.085],
            [0.092, 0.106, 0.161],
          ])
          for (let j = -1; j <= 1; j++)
            s.plate(j * 0.104, 0, -0.289, c.rim, [
              [-0.106, 0.054, 0.123],
              [-0.079, 0.057, 0.127],
              [0.042, 0.042, 0.076, 0.058],
            ])
        })
      : undefined
    return { k, z, thigh, shin, foot, index: i }
  })

  // Solve the two rigid links per leg towards each contact point. The insect
  // folds its knees out, the heavier biped bends forwards over a planted boot.
  const hip = new T.Vector3(),
    knee = new T.Vector3(),
    end = new T.Vector3(),
    axis = new T.Vector3(),
    pole = new T.Vector3()
  function align(mesh: T.Object3D, from: T.Vector3, to: T.Vector3) {
    axis.subVectors(to, from)
    mesh.scale.y = axis.length() / 0.52
    mesh.position.copy(from)
    mesh.quaternion.setFromUnitVectors(down, axis.normalize())
  }
  let gait = new AlienGait(heavy)
  let flight = 0,
    lastCooldown = Infinity,
    lastVitals = 0,
    recoil = 0,
    flinch = 0
  let flee = 0,
    dodge = 0,
    brace = 0,
    dive = 0,
    coil = 0,
    spring = 0,
    slam = 0,
    recovery = 0,
    bank = 0,
    fall = 0
  function update(p: Pilot, dt: number, time: number, talking = false) {
    const t = time + p.id * 1.829
    const step = min(0.1, dt)
    gait.update(p, step)
    const { stride, phase, lateral, forward, turn, drop } = gait
    const blend = (v: number, target: number, speed = 10) =>
      v + (target - v) * (1 - Math.exp(-speed * step))
    flight = blend(flight, Number(p.jet || Math.abs(p.v.y) > 0.32), 8)
    flee = blend(flee, Number(p.intent === 'panic'))
    dodge = blend(dodge, Number(p.intent === 'evade'), 15)
    brace = blend(brace, Number(p.intent === 'brace'), 14)
    dive = blend(dive, Number(p.intent === 'swoop'), 6)
    coil = blend(coil, Number(p.intent === 'coil'), 18)
    spring = blend(spring, Number(p.intent === 'bound' && p.v.y !== 0), 20)
    slam = blend(slam, Number(p.intent === 'pulse'), 7)
    recovery = blend(recovery, Number(p.intent === 'recover'), 14)
    bank = blend(bank, lateral * 0.61 + turn * 0.42, 7)
    const charge = p.charge
    const speech = talking ? 0.5 + 0.5 * sin(time * 27) : 0
    fall = p.dead ? min(1, fall + step / (heavy ? 0.88 : ghost ? 0.65 : 0.57)) : 0
    dissolve.value = T.MathUtils.smoothstep(fall, 0.61, 1)
    group.visible = fall < 1
    const collapse = T.MathUtils.smoothstep(fall, 0, 0.79)
    const sign = p.id % 2 ? 1 : -1
    root.rotation.z = collapse * sign * (ghost ? 1.8 : 1.27)
    root.rotation.x = -collapse * (bug ? 0.89 : 0.51)
    root.position.y = collapse * (heavy ? 0.57 : ghost ? 0.52 : 0.29)
    root.position.x = sign * collapse * (heavy ? 0.95 : 0.53)
    if (ghost) root.position.y -= min(1.95, p.p.y) * fall * fall
    if (p.cool > lastCooldown + 0.01) recoil = 1
    else recoil *= Math.exp(-step * (heavy ? 5 : 9))
    if (p.life + p.shield < lastVitals) flinch = 1
    else flinch *= Math.exp(-step * 11)
    lastCooldown = p.cool
    lastVitals = p.life + p.shield
    hit.value = flinch
    pulse.value =
      coil * 1.1 + 0.12 + 0.1 * sin(t * 4.8) + charge * (0.82 + 0.24 * sin(t * 34)) + recoil * 0.57
    const stepWave = sin(phase) * stride
    const wingBeat = ghost ? sin(t * 3.1) : 0
    const hover = ghost
      ? 0.087 * wingBeat + 0.031 * sin(t * 5.36)
      : -(heavy ? 0.055 : 0.061) * stride * cos(2 * phase)
    const settle = drop * 0.22 + (heavy ? 0.19 : 0.084) * recovery
    const crouch = 0.21 * coil + 0.082 * brace + 0.11 * dodge + 0.071 * charge + settle
    const mass = heavy ? 0.088 : 0.039
    const flutter = flee * sin(t * 19)
    body.position.set(
      stepWave * mass - 0.07 * bank,
      y + 0.018 * sin(t * 3.9) + hover - crouch + 0.063 * recoil - 0.08 * flinch - 0.16 * collapse,
      -0.073 * forward + 0.076 * recoil + 0.16 * coil - 0.085 * spring,
    )
    body.rotation.set(
      -0.18 * coil +
        0.062 * p.v.y * spring -
        0.21 * forward +
        0.23 * flinch +
        (bug ? -0.29 : 0.17) * recoil -
        0.15 * dive +
        0.18 * slam -
        0.28 * recovery -
        0.17 * flee +
        0.08 * speech,
      0.16 * stepWave + 0.15 * flinch - 0.23 * turn - 0.19 * lateral + 0.09 * brace,
      0.052 * stepWave +
        0.13 * flinch -
        bank * (ghost ? 0.68 : 0.27) -
        0.19 * dodge * lateral +
        0.09 * flutter,
    )
    // Skitters dart between glances, then hold their gaze before springing.
    const glance = bug ? Math.tanh(3 * sin(t * 3.1)) * (1 - coil) : sin(t * 3.1)
    head.rotation.set(
      0.77 * p.pitch -
        0.7 * body.rotation.x +
        0.045 * sin(t * 2.7) +
        0.18 * flinch +
        0.11 * charge +
        0.115 * speech,
      -0.76 * body.rotation.y -
        0.22 * turn +
        (p.intent === 'search' ? 0.28 : 0.045) * glance +
        0.26 * flee * sin(t * 9),
      -0.52 * body.rotation.z + 0.054 * sin(t * 2.58) + 0.08 * speech,
    )
    for (const { k, shoulderJoint, elbow, wing } of arms) {
      // The Titan draws both shoulders up, then lets the weight drop on recovery.
      if (heavy) shoulderJoint.position.y = 0.142 + 0.056 * (brace + charge) - 0.048 * recovery
      shoulderJoint.rotation.set(
        (bug ? 0.61 : ghost ? 0.38 : 0.061) +
          k * stepWave * (bug ? 0.28 : 0.49) +
          0.91 * spring -
          0.71 * coil +
          (bug ? 0.23 : 0.71) * charge +
          0.77 * recoil +
          0.49 * slam +
          0.32 * brace -
          0.38 * collapse +
          0.18 * speech,
        k * 0.115,
        k *
          ((ghost ? 0.58 : 0.204) +
            0.56 * coil +
            0.36 * spring +
            0.157 * charge +
            0.042 * sin(t * 4.3 + k) +
            1.55 * flee +
            0.26 * k * flutter +
            0.59 * dodge +
            0.6 * slam +
            0.43 * collapse),
      )
      elbow.rotation.set(
        (bug ? 0.19 : ghost ? 0.68 : 0.71) +
          0.106 * sin(phase + k) * stride +
          (bug ? 0.21 : 0.401) * charge -
          0.294 * recoil,
        -k * 0.12,
        k * ((bug ? 0.528 : -0.093) + 0.48 * flee + 0.17 * dodge - 0.3 * collapse),
      )
      if (wing)
        wing.rotation.set(
          0.14 +
            0.127 * sin(t * 5) +
            0.19 * charge +
            0.48 * dive -
            T.MathUtils.clamp(0.13 * p.v.y, -0.6, 0.6),
          k * (0.229 + 0.091 * cos(t * 4.6) + 0.21 * dive + 0.14 * wingBeat) + 0.24 * bank,
          k *
            (-0.27 -
              0.13 * sin(t * 4.3) -
              0.31 * charge +
              0.18 * recoil -
              0.27 * dodge +
              0.47 * dive) +
            0.31 * bank,
        )
    }
    let planted = gait.landed
    for (const { k, z, thigh, shin, foot, index } of legs) {
      const contact = gait.foot(p, index, k * (bug ? 0.56 : 0.302), z)
      const lift = contact.lift
      if (contact.impact && (!bug || index < 2)) planted = true
      hip.set(
        k * (bug ? 0.19 : 0.216) + body.position.x,
        body.position.y - 0.267,
        z * 0.57 + body.position.z,
      )
      end.set(
        contact.x + k * (0.06 * brace - 0.18 * spring),
        (bug ? 0.052 : 0.118) + 0.19 * lift + flight * 0.214 + collapse * 0.31,
        contact.z + 0.28 * flight + 0.06 * collapse + spring * (index < 2 ? -0.42 : 0.14),
      )
      if (foot) {
        foot.position.copy(end)
        foot.rotation.set(-lift * 0.31 - 0.59 * flight, -k * 0.12, 0.07 * flight)
      }
      axis.subVectors(end, hip)
      const half = axis.length() * 0.5
      axis.normalize()
      pole.set(k * (bug ? 0.7 : 0.23), bug ? 0.82 : 0, bug ? z * 1.21 : -1)
      pole.addScaledVector(axis, -pole.dot(axis)).normalize()
      knee
        .copy(hip)
        .lerp(end, 0.5)
        .addScaledVector(pole, sqrt(max(0.002, (bug ? 0.39 : 0.226) - half * half)))
      align(thigh, hip, knee)
      align(shin, knee, end)
    }
    return planted && !p.dead
  }
  function reset() {
    gait = new AlienGait(heavy)
    lastCooldown = Infinity
    lastVitals = recoil = flinch = flight = 0
    flee = dodge = brace = dive = coil = spring = slam = recovery = bank = fall = 0
    group.visible = true
  }
  return { group, update, reset }
}
