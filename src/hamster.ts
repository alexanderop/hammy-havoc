import * as T from 'three'
import { ranger, shells } from './ranger'
import { Shapes } from './shapes'
import { rangerSuit } from './catalog'
import { armory } from './models'
import { face } from './face'
import { Sculpt, colors, pivot, navy, gold, biscuit, cream, ink, wine, type XYZ } from './sculpt'
export { colors }

// At long range use one draw call while keeping the pilot's size and suit color.
export function distantPilot(skin: number, variant: number) {
  const s = new Shapes(),
    root = new T.Group()
  const paint = skin === rangerSuit ? shells[variant] : colors[skin]
  s.ball(0, 1.52, 0, 0.62, 0.56, 0.58, paint, 9)
  s.ball(0, 1.51, -0.36, 0.51, 0.34, 0.31, skin === rangerSuit ? navy : cream, 8)
  s.box(0, 0.84, 0, 0.8, 0.71, 0.64, paint)
  s.box(0, 1, 0.36, 0.78, 0.62, 0.33, navy)
  for (const side of [-1, 1]) {
    s.ball(0.39 * side, 1.94, 0, 0.2, 0.21, 0.17, paint, 6)
    s.box(0.53 * side, 0.88, 0, 0.27, 0.54, 0.33, paint)
    s.box(0.23 * side, 0.28, 0, 0.33, 0.54, 0.44, navy)
  }
  s.finish(root).castShadow = false
  return root
}
const sky = '#50faff',
  white = '#fff9ed'
function hood(head: T.Group, skin: number, s: Sculpt) {
  const c = colors[skin],
    dark = wine[skin]
  s.oval(0, 0, 0, 0.836, 0.704, 0.677, c, 0.16, 48)
  s.oval(0, -0.045, -0.328, 0.696, 0.563, 0.337, c, 0.16)
  const expression = face(head, s, skin === 4 ? white : c, dark)
  for (const k of [-1, 1]) {
    s.ball(0.224 * k, 0.469, -0.519, 0.063, 0.071, 0.047, ink, 20)
    s.ball(0.224 * k + 0.018, 0.489, -0.568, 0.017, 0.018, 0.012, white)
    // Two curved seams and a stitched hem follow the rear of the hood.
    const seam: XYZ[] = Array.from({ length: 28 }, (_, j) => {
      const a = -1.24 + j * 0.094,
        stretch = Math.cos(a) * (1 - 0.16 * Math.sin(a))
      return [0.452 * k * stretch, 0.704 * Math.sin(a), 0.571 * stretch]
    })
    s.stroke(seam, 0.009, dark)
    for (let n = 1; n < 26; n += 2) {
      const stitch = seam.slice(n, n + 2).map(([x, y, z]): XYZ => [x - 0.021 * k, y, z + 0.012])
      s.stroke(stitch, 0.0055, '#ffb370')
    }
    const ridge: XYZ[] = Array.from({ length: 19 }, (_, j) => {
      const a = j * 0.167
      return [k * 0.695 * Math.cos(a), -0.459, 0.564 * Math.sin(a)]
    })
    if (k === 1) s.stroke(ridge, 0.026, dark)
  }
  // Padded rear badge with a recessed embroidered paw.
  s.ball(0, -0.005, 0.676, 0.265, 0.26, 0.043, dark, 28)
  s.ball(0, 0.006, 0.688, 0.247, 0.245, 0.042, gold, 28)
  s.ball(0, 0.006, 0.708, 0.218, 0.219, 0.035, navy, 28)
  s.oval(0, -0.042, 0.748, 0.098, 0.073, 0.02, cream, 0.19, 16)
  for (const k of [-1, 1]) {
    s.ball(k * 0.11, 0.028, 0.739, 0.031, 0.048, 0.019, cream).rotation.z = k * -0.43
    s.ball(k * 0.045, 0.092, 0.742, 0.035, 0.048, 0.019, cream)
  }
  if (skin === 1 || skin === 4) {
    const count = skin === 1 ? 4 : 1
    for (let n = 0; n < count; n++) {
      const a = 0.31 * n
      s.oval(
        0,
        0.67 * Math.cos(a),
        0.66 * Math.sin(a),
        0.115,
        0.172,
        0.12,
        skin === 1 ? gold : c,
        0.32,
        16,
      ).rotation.x = 0.33 + a
    }
    for (const k of [-1, 1])
      for (let n = 0; n < 3; n++) {
        s.cylinder(k * (0.118 + n * 0.14), 0.369 - 0.059 * n, -0.595, 0.06, 0.147, white, 0.003, 8)
      }
  }
  s.bake(head, 0.54)
  const feelers: T.Group[] = []
  const ears = [-1, 1].map((k) => {
    const ear = pivot(head, 0.543 * k, 0.407, -0.006)
    if (skin === 3) {
      s.oval(k * 0.115, 0.292, 0, 0.18, 0.46, 0.135, c).rotation.z = -k * 0.293
      s.oval(k * 0.115, 0.292, -0.043, 0.134, 0.391, 0.11, '#ffbbad').rotation.z = -k * 0.293
    } else if (skin === 2) {
      s.oval(k * 0.077, 0.147, 0, 0.19, 0.28, 0.14, c, 0.52).rotation.z = -k * 0.39
      s.oval(k * 0.077, 0.147, -0.046, 0.137, 0.216, 0.113, '#ffa0a5', 0.44).rotation.z = -k * 0.39
    } else {
      s.oval(k * 0.03, 0.077, 0, 0.229, 0.241, 0.124, biscuit, 0.03)
      s.oval(k * 0.034, 0.081, -0.08, 0.177, 0.183, 0.09, '#f9b9a2', 0.04)
    }
    s.bake(ear, 0.23)
    if (!skin) {
      const feeler = pivot(head, 0.141 * k, 0.59, -0.163)
      s.stroke(
        [
          [0, 0, 0],
          [0.048 * k, 0.211, 0],
          [0.167 * k, 0.36, -0.026],
          [0.28 * k, 0.403, -0.045],
        ],
        0.029,
        c,
        0.019,
      )
      s.ball(0.28 * k, 0.405, -0.045, 0.079, 0.077, 0.078, c, 20)
      s.bake(feeler, 0.94)
      feelers.push(feeler)
    }
    return ear
  })
  return { ears, feelers, expression }
}
function shell(parent: T.Group, skin: number, s: Sculpt) {
  const c = colors[skin],
    dark = wine[skin]
  s.oval(0, 0.637, 0, 0.62, 0.49, 0.5, c, 0.17)
  s.oval(0, 0.625, -0.224, 0.422, 0.416, 0.349, cream, 0.04)
  s.oval(0, 1.043, 0, 0.58, 0.135, 0.57, skin === 2 ? gold : dark)
  for (const k of [-1, 1]) {
    s.stroke(
      [
        [k * 0.372, 0.783, -0.393],
        [k * 0.427, 1.003, -0.12],
        [k * 0.435, 0.921, 0.367],
        [k * 0.36, 0.58, 0.43],
      ],
      0.092,
      navy,
    )
    s.box(0.401 * k, 0.824, 0.432, 0.158, 0.15, 0.13, gold, 0.038)
    if (!skin)
      for (let i = 0; i < 2; i++) {
        const y = 0.706 - 0.203 * i
        s.stroke(
          [
            [0.486 * k, y, 0.173],
            [0.601 * k, y, 0.225],
            [0.713 * k, y - 0.035, 0.242],
          ],
          0.082,
          dark,
          0.057,
        )
        s.ball(0.71 * k, y - 0.035, 0.242, 0.085, 0.081, 0.09, c)
        s.stroke(
          [
            [0.71 * k, y - 0.035, 0.242],
            [0.831 * k, y - 0.137, 0.239],
            [0.881 * k, y - 0.291, 0.224],
          ],
          0.078,
          c,
          0.009,
        )
      }
  }
  if (skin === 2) {
    s.oval(-0.64, 0.883, 0.46, 0.41, 0.122, 0.069, gold).rotation.z = 0.21
    s.oval(-0.57, 0.79, 0.42, 0.367, 0.12, 0.08, gold).rotation.z = 0.5
  }
  s.bake(parent, 0.34)
  const pack = pivot(parent, 0, 0.676, 0.493)
  s.box(0, 0, 0.021, 0.78, 0.552, 0.325, navy, 0.121)
  s.box(0, 0.045, 0.112, 0.731, 0.413, 0.255, dark, 0.092)
  s.box(0, 0.061, 0.17, 0.666, 0.306, 0.189, c, 0.071)
  s.box(0, 0.044, 0.248, 0.356, 0.161, 0.064, navy, 0.032)
  for (let i = -1; i <= 1; i++)
    s.box(i * 0.087, 0.044, 0.281, 0.048, 0.093, 0.017, sky, 0.008).rotation.z = -0.31
  for (const k of [-1, 1]) {
    const x = k * 0.351
    s.cylinder(x, -0.063, 0.075, 0.148, 0.539, navy, 0.148, 18)
    s.cylinder(x, -0.026, 0.075, 0.156, 0.318, white, 0.156, 18)
    s.cylinder(x, 0.129, 0.075, 0.143, 0.094, gold, 0.157, 18)
    s.cylinder(x, -0.193, 0.075, 0.161, 0.066, gold, 0.162, 18)
    s.cylinder(x, -0.319, 0.075, 0.132, 0.093, '#4d5364', 0.16, 18)
    s.cylinder(x, -0.352, 0.075, 0.141, 0.064, sky, 0.124, 18)
    s.box(x, -0.026, 0.226, 0.139, 0.22, 0.043, navy, 0.021)
    s.box(x, -0.026, 0.251, 0.066, 0.155, 0.018, sky, 0.009)
  }
  s.bake(pack, 0.65).castShadow = false
  pack.scale.set(0.91, 0.83, 0.94)
  return pack
}
function pincers(parent: T.Group, s: Sculpt) {
  return [-1, 1].map((k) => {
    const arm = pivot(parent, 0.496 * k, 0.817, 0.239)
    s.stroke(
      [
        [0, 0, 0],
        [k * 0.124, 0.029, 0.03],
        [k * 0.224, 0.092, 0.042],
      ],
      0.092,
      '#a92128',
      0.068,
    )
    s.ball(0.199 * k, 0.091, 0.042, 0.101, 0.091, 0.103, gold)
    s.bake(arm)
    const claw = pivot(arm, k * 0.316, 0.114, 0.046)
    s.oval(0, 0, 0, 0.158, 0.197, 0.133, colors[0], -0.04, 20)
    s.stroke(
      [
        [0.004 * k, 0.089, 0],
        [0.113 * k, 0.133, 0],
        [0.212 * k, 0.118, 0],
        [0.296 * k, 0.051, 0],
      ],
      0.112,
      colors[0],
      0.011,
    )
    s.bake(claw, 0.8)
    const jaw = pivot(claw, 0.019 * k, -0.079, 0)
    s.stroke(
      [
        [0, 0, 0],
        [0.117 * k, -0.047, 0],
        [0.207 * k, -0.023, 0],
        [0.265 * k, 0.04, 0],
      ],
      0.096,
      colors[0],
      0.012,
    )
    s.bake(jaw, 0.8)
    return { arm, claw, jaw }
  })
}
function boots(parent: T.Group, skin: number, s: Sculpt) {
  const c = colors[skin]
  return [-1, 1].map((k) => {
    const leg = pivot(parent, k * 0.306, 0.395, 0)
    s.oval(0, -0.046, 0, 0.211, 0.193, 0.227, c)
    s.oval(0, -0.147, -0.072, 0.227, 0.162, 0.301, c, 0.13)
    s.box(0, -0.293, -0.076, 0.465, 0.128, 0.624, gold, 0.06)
    s.box(0, -0.34, -0.076, 0.469, 0.11, 0.633, navy, 0.05)
    s.oval(0, -0.163, -0.184, 0.212, 0.118, 0.185, c, 0.1)
    s.box(0, -0.139, 0.209, 0.251, 0.143, 0.075, wine[skin], 0.034)
    s.box(0, -0.143, 0.248, 0.172, 0.042, 0.013, '#ffcd57')
    s.bake(leg, 0.55)
    return leg
  })
}
function plush(group: T.Group, torso: T.Group, head: T.Group, skin: number, s: Sculpt) {
  const pack = shell(torso, skin, s)
  const { ears, feelers, expression } = hood(head, skin, s)
  const claws = skin === 0 ? pincers(torso, s) : []
  const feet = boots(group, skin, s)
  const arms = [-1, 1].map((k) => {
    const shoulder = pivot(torso, k * 0.465, 0.808, -0.14)
    s.oval(0, -0.035, -0.156, 0.192, 0.192, 0.295, colors[skin], 0.02, 20)
    s.cylinder(0, -0.03, -0.366, 0.152, 0.093, wine[skin], 0.161).rotation.x = Math.PI / 2
    s.cylinder(0, -0.03, -0.401, 0.148, 0.033, gold).rotation.x = Math.PI / 2
    s.ball(0, -0.033, -0.459, 0.137, 0.126, 0.144, cream)
    for (let i = -1; i <= 1; i++) s.ball(i * 0.052, -0.05, -0.561, 0.042, 0.069, 0.051, '#ffe0ae')
    s.bake(shoulder, 0.3)
    return shoulder
  })
  return { feet, arms, expression, claws, feelers, ears, pack }
}
export function hamster(skin: number, detail = 1, variant = 0) {
  const group = new T.Group(),
    body = pivot(group, 0, 0.5),
    torso = pivot(body, 0, -0.5),
    head = pivot(torso, 0, 1.568)
  const suit =
    skin === rangerSuit
      ? { armored: true as const, ...ranger(group, torso, head, detail, variant) }
      : { armored: false as const, ...plush(group, torso, head, skin, new Sculpt(detail)) }
  const held = armory()
  torso.add(held.group)
  held.group.position.set(0.535, 0.785, -0.741)
  held.group.scale.setScalar(0.85)
  const bubble = new T.Mesh(
    new T.SphereGeometry(1.34, 32, 20),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        tint: { value: new T.Color('#63f4ff') },
        strength: { value: 0 },
        fracture: { value: 0 },
        sweep: { value: -1 },
      },
      vertexShader: `
        varying vec3 n,v,local;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          v=-p.xyz;n=normalMatrix*normal;local=normalize(position);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `
        varying vec3 n,v,local;
        uniform vec3 tint;
        uniform float strength,fracture,sweep;
        void main(){
          float edge=pow(1.-clamp(dot(normalize(v),normalize(n)),0.,1.),2.4);
          float scan=1.-smoothstep(.0,.11,abs(local.y*.5+.5-sweep));
          float fissure=0.;
          if(fracture>0.){
            float wave=sin(local.x*16.+local.z*8.)*.095+sin(local.z*38.+local.x*47.)*.033;
            float line=abs(sin((local.y+wave)*7.+fracture*4.));
            fissure=1.-smoothstep(.02,.18,line);
          }
          gl_FragColor=vec4(tint+vec3(.27)*fissure,strength*(.052+edge+.65*scan+.84*fissure));
          #include <colorspace_fragment>
        }`,
    }),
  )
  bubble.position.y = 1.28
  group.add(bubble)
  const jets = [-1, 1].map((k) => {
    const node = suit.armored
      ? pivot(suit.pack, k * 0.287, -0.297, 0.047)
      : pivot(suit.pack, k * 0.351, -0.377, 0.075)
    for (const [color, r, d] of [
      [0x38c7ff, 0.119, 0.82],
      [0x92ffff, 0.081, 0.63],
      [0xffffff, 0.058, 0.4],
    ] as const) {
      const flame = new T.Mesh(
        new T.ConeGeometry(r, d, 14),
        new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.73, depthWrite: false }),
      )
      flame.position.y = -d / 2
      flame.rotation.x = Math.PI
      node.add(flame)
    }
    return node
  })
  return {
    group,
    body,
    torso,
    head,
    jets,
    held,
    bubble,
    ...suit,
  }
}
