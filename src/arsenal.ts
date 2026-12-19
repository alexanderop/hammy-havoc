import * as T from 'three'
import { Prop, both, black, rubber, graphite, steel, alloy, ice, copper, orange } from './prop'
import { cometReceiver, popcornReceiver } from './receiver'
import { pip } from './pip'
import { rangerPart } from './rangerAssets'
import { pulse, pulseCell } from './pulse'
import { firefly } from './firefly'
import { fluxPistol } from './fluxPistol'
import { starbloom } from './starbloom'
import { prismRig } from './prism'
import { nova } from './nova'
import type { Weapon } from './equipment'

// Paired swept orange casings enclose a row of luminous charge cells.
function popcorn(s: Prop) {
  const ember = '#ae3916',
    amber = '#ffb23f'
  s.shell(rubber, [
    [-1.21, 0.185, -0.053, 0.141],
    [-0.93, 0.222, -0.122, 0.179],
    [-0.34, 0.218, -0.148, 0.154],
    [0.21, 0.209, -0.179, 0.122],
    [0.65, 0.167, -0.154, 0.095],
  ])
  s.shell(steel, [
    [-0.303, 0.193, -0.111, 0.16],
    [-0.189, 0.226, -0.151, 0.202],
    [0.093, 0.216, -0.151, 0.189],
    [0.311, 0.189, -0.12, 0.14],
  ])
  s.shell(black, [
    [-0.21, 0.178, 0.04, 0.194],
    [-0.164, 0.185, 0.049, 0.222],
    [0.147, 0.173, 0.027, 0.206],
    [0.249, 0.137, 0.025, 0.18],
  ])
  s.shell(graphite, [
    [0.244, 0.191, -0.127, 0.115],
    [0.349, 0.21, -0.117, 0.165],
    [0.575, 0.199, -0.118, 0.158],
    [0.746, 0.164, -0.111, 0.093],
  ])
  for (const k of both) {
    const x = 0.122 * k
    s.band(black, x, 0.051, -1.179, 0.113, 0.296, 0.121)
    s.band(steel, x, 0.051, -1.222, 0.125, 0.061, 0.129)
    s.band(rubber, x, 0.051, -1.319, 0.123, 0.052)
    s.band(orange, x, 0.051, -1.263, 0.123, 0.024)
    s.shell(
      ember,
      [
        [-1.107, 0.087, -0.057, 0.154],
        [-0.988, 0.124, -0.103, 0.216],
        [-0.586, 0.129, -0.136, 0.218],
        [-0.412, 0.095, -0.123, 0.156],
      ],
      x,
    )
    s.shell(
      orange,
      [
        [-0.979, 0.083, 0.061, 0.216],
        [-0.872, 0.128, -0.045, 0.24],
        [-0.652, 0.131, -0.078, 0.242],
        [-0.524, 0.093, 0.003, 0.18],
      ],
      x,
    )
    s.shell(
      black,
      [
        [-0.36, 0.018, -0.044, 0.13],
        [-0.24, 0.043, -0.092, 0.133],
        [0.246, 0.041, -0.086, 0.1],
        [0.369, 0.012, -0.056, 0.044],
      ],
      0.196 * k,
    )
    s.shell(
      orange,
      [
        [-0.234, 0.012, -0.039, 0.085],
        [-0.124, 0.033, -0.074, 0.133],
        [0.17, 0.032, -0.082, 0.139],
        [0.273, 0.019, -0.059, 0.054],
      ],
      k * 0.213,
    )
    s.box(k * 0.158, 0.2, -0.028, 0.051, 0.056, 0.431, rubber, 0.012)
    s.box(k * 0.16, 0.23, -0.025, 0.031, 0.009, 0.393, alloy, 0.004)
    s.shell(
      ember,
      [
        [0.35, 0.037, 0.04, 0.142],
        [0.416, 0.056, 0.003, 0.182],
        [0.568, 0.061, -0.013, 0.177],
        [0.681, 0.019, 0.037, 0.12],
      ],
      k * 0.144,
    )
    if (!s.hero) continue
    for (let j = 0; j < 5; j++) {
      const z = -0.852 + j * 0.043
      s.box(k * 0.133, 0.241, z, 0.134, 0.009, 0.022, black, 0.004).rotation.y = -k * 0.27
      s.box(k * 0.252, 0.071, z, 0.008, 0.129, 0.021, rubber, 0.004).rotation.x = -0.27
    }
    for (const z of [-0.088, 0.141]) s.stud(0.247 * k, 0.065, z, 0.025)
    s.stud(0.147 * k, 0.181, 0.482, 0.017, 'top')
    s.stud(0.161 * k, 0.232, -0.184, 0.011, 'top')
    for (let j = 0; j < 3; j++)
      s.box(0.249 * k, -0.011, 0.052 + j * 0.036, 0.005, 0.051, 0.021, ice).rotation.x = 0.57
  }
  // The cartridge array empties individually and lights up again at reload.
  const indicators: T.Mesh[] = []
  for (let i = 0; i < 5; i++) {
    const z = -0.158 + i * 0.073
    s.cylinder(0, 0.203, z, 0.033, 0.22, graphite, 0.033, 14).rotation.z = 1.571
    for (const k of both) s.box(k * 0.093, 0.225, z, 0.02, 0.019, 0.05, copper, 0.006)
    if (s.hero) {
      const cell = new T.Mesh(
        new T.CylinderGeometry(0.034, 0.034, 0.14, 16),
        new T.MeshPhongMaterial({
          color: amber,
          emissive: 0x9c3902,
          specular: 0xffffff,
          shininess: 30,
        }),
      )
      cell.rotation.z = 1.571
      cell.position.set(0, 0.203, z)
      s.group.add(cell)
      indicators.push(cell)
    } else s.light.box(0, 0.231, z, 0.14, 0.012, 0.033, amber)
  }
  if (s.hero) {
    const cycle = popcornReceiver(s)
    s.motion((_time, _kick, reload, ammo, age, _swap, _cell, reserve) => {
      const rounds = cycle(age, reload, ammo, reserve)
      indicators.forEach((m, i) => {
        m.visible = i < rounds
      })
    })
  }
  s.shell(black, [
    [0.151, 0.102, 0.127, 0.214],
    [0.227, 0.121, 0.121, 0.287],
    [0.326, 0.115, 0.107, 0.277],
  ])
  s.shell(steel, [
    [0.201, 0.117, 0.225, 0.277],
    [0.239, 0.126, 0.181, 0.304],
    [0.287, 0.125, 0.186, 0.298],
  ])
  s.meter(0, 0.227, 0.329, 0.135, 0.089)
  s.mark('RIFT  05', -0.248, 0.041, 0.016, 0.18)
  s.mark('CAUTION', 0, 0.166, 0.455, 0.192, 'top')
  if (s.hero) {
    for (const k of both) {
      s.shell(
        black,
        [
          [0.366, 0.02, -0.08, 0.044],
          [0.417, 0.035, -0.086, 0.072],
          [0.537, 0.036, -0.1, 0.063],
          [0.662, 0.017, -0.09, 0.042],
        ],
        k * 0.191,
      )
      for (let j = 0; j < 4; j++)
        s.box(k * 0.228, -0.013, 0.435 + j * 0.033, 0.008, 0.088, 0.017, steel, 0.003).rotation.x =
          0.23
      s.box(k * 0.154, 0.185, 0.411, 0.052, 0.007, 0.019, rubber)
      s.box(k * 0.15, 0.182, 0.443, 0.052, 0.007, 0.017, rubber)
      s.box(k * 0.125, 0.173, 0.536, 0.072, 0.009, 0.021, ice)
      s.box(k * 0.137, 0.175, 0.564, 0.071, 0.009, 0.014, ice)
      s.box(k * 0.159, 0.142, -0.994, 0.119, 0.021, 0.027, black, 0.004)
      s.box(k * 0.252, 0.071, -0.592, 0.012, 0.118, 0.044, steel, 0.004)
    }
    s.shell(black, [
      [0.564, 0.077, 0.106, 0.145],
      [0.617, 0.102, 0.106, 0.148],
      [0.792, 0.091, 0.032, 0.098],
    ])
    for (let j = 0; j < 5; j++)
      s.box(0, 0.147 - j * 0.008, 0.626 + j * 0.028, 0.158, 0.016, 0.018, steel, 0.004).rotation.x =
        0.19
  }
}

function comet(s: Prop) {
  if (s.hero) cometReceiver(s)
  const blue = '#28485b',
    mint = '#84ffcf'
  s.shell(black, [
    [-1.89, 0.054, 0.021, 0.111],
    [-1.21, 0.079, -0.004, 0.127],
    [-0.72, 0.127, -0.069, 0.14],
    [0.17, 0.156, -0.121, 0.146],
    [0.72, 0.116, -0.143, 0.081],
  ])
  s.shell(blue, [
    [-1.381, 0.079, -0.014, 0.141],
    [-1.155, 0.124, -0.032, 0.178],
    [-0.33, 0.142, -0.088, 0.174],
    [0.057, 0.151, -0.103, 0.147],
  ])
  s.shell(steel, [
    [-1.942, 0.061, 0.014, 0.114],
    [-1.862, 0.093, -0.012, 0.151],
    [-1.71, 0.092, -0.008, 0.148],
    [-1.663, 0.063, 0.018, 0.116],
  ])
  s.shell(graphite, [
    [-0.27, 0.152, 0.036, 0.172],
    [0.182, 0.172, -0.139, 0.182],
    [0.584, 0.159, -0.136, 0.144],
    [0.754, 0.119, -0.103, 0.094],
  ])
  for (const k of both) {
    s.shell(
      ice,
      [
        [-1.26, 0.018, 0.031, 0.092],
        [-1.07, 0.031, -0.052, 0.124],
        [-0.721, 0.032, -0.076, 0.134],
        [-0.534, 0.011, -0.015, 0.082],
      ],
      0.12 * k,
    )
    s.shell(
      rubber,
      [
        [-0.617, 0.018, -0.039, 0.119],
        [-0.42, 0.043, -0.065, 0.132],
        [0.231, 0.041, -0.083, 0.1],
        [0.38, 0.026, -0.074, 0.06],
      ],
      k * 0.134,
    )
    s.light.box(0.176 * k, 0.031, -0.139, 0.008, 0.009, 0.51, mint)
    s.shell(
      blue,
      [
        [0.141, 0.021, -0.078, 0.124],
        [0.244, 0.041, -0.096, 0.152],
        [0.536, 0.039, -0.094, 0.139],
        [0.648, 0.012, -0.07, 0.1],
      ],
      0.145 * k,
    )
    s.box(0.131 * k, 0.154, 0.39, 0.025, 0.021, 0.326, alloy, 0.005)
    s.stud(0.186 * k, 0.051, 0.296, 0.015)
    s.stud(0.186 * k, 0.044, 0.486, 0.015)
    if (s.hero)
      for (let i = 0; i < 6; i++)
        s.box(0.149 * k, 0.051, -1.052 + 0.046 * i, 0.014, 0.085, 0.023, black, 0.005).rotation.x =
          0.36
  }
  s.shell(black, [
    [-0.63, 0.085, 0.153, 0.213],
    [-0.46, 0.096, 0.142, 0.263],
    [-0.011, 0.096, 0.112, 0.25],
    [0.114, 0.073, 0.12, 0.169],
  ])
  const y = 0.326
  s.band(rubber, 0, y, -0.36, 0.129, 0.861, 0.128)
  for (const [z, r, width, c] of [
    [-0.772, 0.155, 0.149, blue],
    [-0.691, 0.158, 0.022, alloy],
    [-0.529, 0.139, 0.054, graphite],
    [-0.346, 0.136, 0.065, steel],
    [-0.18, 0.15, 0.151, blue],
    [-0.08, 0.153, 0.032, copper],
    [0.011, 0.16, 0.135, graphite],
    [0.091, 0.161, 0.035, black],
    [0.115, 0.153, 0.018, alloy],
    [0.132, 0.145, 0.023, rubber],
    [0.146, 0.134, 0.018, black],
  ] as const)
    s.band(c, 0, y, z, r, width)
  s.cylinder(0, 0.479, -0.322, 0.066, 0.054, rubber)
  s.cylinder(0, 0.507, -0.322, 0.057, 0.015, steel)
  s.cylinder(-0.152, y, -0.323, 0.056, 0.071, rubber).rotation.z = 1.571
  s.cylinder(-0.188, y, -0.323, 0.052, 0.011, steel).rotation.z = 1.571
  s.stud(-0.193, y, -0.323, 0.026)
  if (s.hero) {
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2
      s.box(
        0.16 * Math.sin(a),
        y + 0.16 * Math.cos(a),
        0.012,
        0.012,
        0.009,
        0.1,
        black,
      ).rotation.z = -a
    }
    const lens = new T.Mesh(
      new T.SphereGeometry(1, 48, 32),
      new T.ShaderMaterial({
        vertexShader: `varying vec3 v;varying vec2 p;
       void main(){p=position.xy;vec4 eye=modelViewMatrix*vec4(position,1.);v=normalize(-eye.xyz);gl_Position=projectionMatrix*eye;}`,
        fragmentShader: `varying vec3 v;varying vec2 p;
     void main(){
       float d=length(p);
       vec2 q=p+v.xy*.36;
       float r=length(q);
       float h=q.y-.22*q.x+.27*r*r;
       vec3 c=mix(vec3(.002,.011,.022),vec3(.015,.102,.094),pow(d,2.4));
       // Multiple internal reflections move at different rates across the glass.
       float cloud=.61+.12*sin(10.*q.x-4.*q.y)+.07*sin(18.*q.x+21.*q.y);
       c+=vec3(.053,.21,.33)*cloud*smoothstep(-.05,.48,h);
       c+=vec3(.056,.097,.12)*smoothstep(.26,.32,h)*(1.-smoothstep(.31,.67,h));
       c+=vec3(.23,.48,.56)*exp(-11.*dot(q+vec2(.21,-.51),q+vec2(.21,-.51)));
       c+=vec3(.73,.96,1.)*pow(max(0.,1.-length(q-vec2(-.29,.49))),22.);
       c+=vec3(.11,.027,.31)*exp(-14.*dot(p-vec2(.36,-.5),p-vec2(.36,-.5)));
       c+=vec3(.018,.28,.13)*exp(-18.*abs(length(p+vec2(.13,.04))-.79))*(1.-smoothstep(-.45,.27,h));
       c+=vec3(.1,.28,.24)*exp(-145.*abs(r-.65))*.47;
       c+=vec3(.09,.65,.58)*exp(-190.*abs(d-.87));
       c+=vec3(.054,.125,.124)*smoothstep(.25,.9,d)*smoothstep(-.6,.8,-p.x);
       c*=1.-smoothstep(.91,1.,d);
       gl_FragColor=vec4(c,1.);
       #include <colorspace_fragment>
     }`,
      }),
    )
    lens.scale.set(0.119, 0.119, 0.022)
    lens.position.set(0, y, 0.147)
    s.group.add(lens)
  } else s.band('#117475', 0, y, 0.151, 0.117, 0.012)
  s.shell(black, [
    [0.139, 0.083, 0.162, 0.19],
    [0.224, 0.106, 0.145, 0.234],
    [0.346, 0.106, 0.12, 0.239],
  ])
  s.shell(steel, [
    [0.265, 0.109, 0.133, 0.237],
    [0.304, 0.113, 0.136, 0.248],
    [0.322, 0.11, 0.14, 0.245],
  ])
  s.meter(0, 0.197, 0.349, 0.115, 0.078)
  s.mark('COMET', -0.178, 0.078, -0.19, 0.259)
  s.shell(black, [
    [0.352, 0.097, 0.132, 0.172],
    [0.4, 0.102, 0.131, 0.178],
    [0.578, 0.099, 0.12, 0.155],
  ])
  s.mark('S / 04', 0, 0.18, 0.413, 0.136, 'top', mint)
  if (s.hero) {
    for (const k of both) {
      s.box(k * 0.139, 0.145, 0.356, 0.025, 0.032, 0.303, black, 0.006)
      s.light.box(k * 0.14, 0.162, 0.37, 0.012, 0.003, 0.198, mint)
      s.stud(0.137 * k, 0.161, 0.247, 0.009, 'top')
      s.box(k * 0.18, -0.009, 0.35, 0.017, 0.024, 0.233, rubber, 0.005)
      for (let i = 0; i < 4; i++)
        s.box(0.187 * k, 0.045, 0.349 + i * 0.032, 0.007, 0.072, 0.016, black, 0.002).rotation.x =
          0.32
    }
    for (let i = 0; i < 5; i++)
      s.box(0, 0.17 - i * 0.004, 0.48 + i * 0.026, 0.167, 0.012, 0.014, steel, 0.003)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      s.box(
        0.139 * Math.sin(a),
        y + 0.139 * Math.cos(a),
        0.156,
        0.003,
        i % 4 ? 0.008 : 0.017,
        0.002,
        i % 4 ? steel : ice,
      ).rotation.z = -a
    }
  }
}

// The rig owns the animated parts and the fallback. The Blender shell
// replaces only its static casing when the appropriate pack is ready.
const art = {
  arc: [
    (s: Prop) => {
      pulse(s)
      pulseCell(s)
      for (const side of both) {
        s.box(side * 0.15, 0.12, -0.79, 0.075, 0.21, 1.04, graphite, 0.025)
        for (let j = 0; j < 6; j++) {
          const z = -0.52 - j * 0.14
          s.box(side * 0.18, 0.12, z, 0.09, 0.25, 0.084, steel, 0.015)
          s.light.box(side * 0.222, 0.12, z, 0.014, 0.19, 0.054, '#8bdfff', 0.005)
        }
        s.box(side * 0.143, 0.1, -1.34, 0.06, 0.135, 0.32, alloy, 0.016)
        s.light.box(side * 0.143, 0.1, -1.51, 0.048, 0.109, 0.024, '#b4dfff', 0.005)
      }
    },
    undefined,
  ],
  thorn: [
    (s: Prop) => {
      pip(s)
      s.box(0, 0.081, -0.69, 0.265, 0.28, 0.32, graphite, 0.035)
      for (const side of both) {
        s.box(side * 0.128, 0.092, -0.67, 0.044, 0.21, 0.29, copper, 0.018)
        s.light.box(side * 0.152, 0.098, -0.7, 0.011, 0.047, 0.185, '#ff994a', 0.004)
      }
      s.shell(alloy, [
        [-1.08, 0.009, -0.26, -0.25],
        [-0.74, 0.055, -0.28, -0.065],
        [-0.48, 0.05, -0.19, -0.069],
      ])
    },
    undefined,
  ],
  striker: [
    (s: Prop) => {
      pulse(s)
      pulseCell(s)
      for (const side of both) {
        s.box(side * 0.154, 0.228, -0.295, 0.054, 0.255, 0.34, graphite, 0.018)
        for (let n = 0; n < 3; n++)
          s.light.box(
            side * 0.182,
            0.23,
            -0.18 - n * 0.095,
            0.012,
            0.145,
            0.047,
            '#ffb028',
            0.006,
          ).rotation.x = -0.26
      }
      s.box(0, 0.38, -0.29, 0.32, 0.04, 0.35, black, 0.01)
      s.box(0, 0.375, -0.3, 0.27, 0.055, 0.15, copper, 0.008)
    },
    undefined,
  ],
  pulse: [pulse, 'Pulse'],
  pistol: [pip, 'Pip'],
  shotgun: [popcorn, 'Popcorn'],
  sniper: [comet, 'Comet'],
  rocket: [firefly, 'Firefly'],
  bloom: [starbloom, 'Bloom'],
  flux: [fluxPistol, 'Flux'],
  sword: [nova, 'Nova'],
  aurora: [(s: Prop) => prismRig(s, 'aurora'), 'Aurora'],
  meteor: [(s: Prop) => prismRig(s, 'meteor'), 'Meteor'],
  dragon: [(s: Prop) => prismRig(s, 'dragon'), 'Dragon'],
} as const
export function equipmentModel(kind: Weapon, hero = false) {
  const prop = new Prop(kind, hero)
  if (hero && kind === 'pulse') {
    pulseCell(prop)
    const body = rangerPart('Pulse')
    if (body) {
      prop.meter(0, 0.231, 0.022, 0.184, 0.161)
      return prop.build(body)
    }
  }
  const [rig, shell] = art[kind]
  rig(prop)
  if (
    kind === 'arc' ||
    kind === 'striker' ||
    kind === 'pulse' ||
    kind === 'sniper' ||
    kind === 'shotgun'
  )
    cradle(prop)
  return prop.build(shell)
}

// Continue the lower silhouette around to the far side, visible when
// inspecting a pickup or when a pilot carries it across their chest.
function cradle(s: Prop) {
  const paint = s.kind === 'shotgun' ? orange : s.kind === 'sniper' ? '#345368' : '#236064'
  const end =
    s.kind === 'striker' || s.kind === 'pulse' ? 0.84 : s.kind === 'sniper' ? 0.754 : 0.746
  s.shell(black, [
    [0.003, 0.059, -0.142, -0.065],
    [0.05, 0.081, -0.299, -0.058],
    [0.174, 0.081, -0.423, -0.067],
    [0.262, 0.073, -0.38, -0.081],
  ])
  s.shell(steel, [
    [0.03, 0.089, -0.33, -0.286],
    [0.113, 0.09, -0.426, -0.348],
    [0.239, 0.084, -0.441, -0.375],
    [0.289, 0.071, -0.414, -0.372],
  ])
  s.shell(rubber, [
    [-0.721, 0.076, -0.131, -0.036],
    [-0.632, 0.109, -0.195, -0.074],
    [-0.312, 0.122, -0.225, -0.084],
    [-0.221, 0.084, -0.178, -0.061],
  ])
  s.shell(black, [
    [end - 0.22, 0.127, -0.154, 0.071],
    [end - 0.085, 0.158, -0.216, 0.107],
    [end - 0.015, 0.159, -0.24, 0.102],
    [end + 0.024, 0.15, -0.219, 0.082],
  ])
  s.shell(graphite, [
    [end - 0.001, 0.141, -0.232, 0.091],
    [end + 0.026, 0.157, -0.243, 0.092],
    [end + 0.057, 0.154, -0.245, 0.085],
  ])
  s.shell(rubber, [
    [end + 0.042, 0.148, -0.23, 0.081],
    [end + 0.083, 0.136, -0.22, 0.066],
  ])
  for (const k of both) {
    s.plate(k * 0.08, 0, 0, rubber, [
      [-0.366, 0.014, 0.066, 0.181],
      [-0.255, 0.017, 0.069, 0.128],
      [-0.133, 0.012, 0.07, 0.092],
    ])
    s.shell(
      paint,
      [
        [0.352, 0.011, -0.102, -0.044],
        [0.454, 0.031, -0.241, -0.072],
        [end - 0.124, 0.027, -0.247, -0.091],
        [end - 0.063, 0.01, -0.202, -0.081],
      ],
      k * 0.109,
    )
    if (!s.hero) continue
    for (let j = 0; j < 4; j++)
      s.box(
        k * 0.097,
        -0.203 - j * 0.035,
        0.1 + 0.014 * j,
        0.008,
        0.015,
        0.082,
        black,
        0.003,
      ).rotation.x = 0.09
    for (let j = 0; j < 5; j++)
      s.box(
        k * 0.119,
        -0.161,
        -0.574 + j * 0.052,
        0.014,
        0.067,
        0.028,
        graphite,
        0.004,
      ).rotation.x = 0.29
    for (let j = 0; j < 6; j++)
      s.box(k * 0.061, -0.19 + 0.041 * j, end + 0.086, 0.097, 0.022, 0.013, graphite, 0.004)
  }
}
