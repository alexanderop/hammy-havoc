import * as T from 'three'
import { type Block } from '../../arena'
import { Shapes } from '../../shapes'
import { bark, fern, garden, gold, jungle, moss, ocean, sides, team } from './garden'

const timber = '#ac6132',
  honey = '#df934b',
  jade = '#54facc',
  shade = '#21454b'

function creeper(s: Shapes, x: number, y: number, z: number, length: number) {
  s.cylinder(x, y - length / 2, z, 0.028, length, '#244438', 0.055, 5)
  for (let i = 0; i < length / 0.19; i++) {
    const side = i % 2 ? -1 : 1
    const g = new T.BufferGeometry()
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [0, 0.23, 0, -0.12, 0, 0, 0, 0, 0.07, 0.12, 0, 0, 0, -0.23, 0],
        3,
      ),
    )
    g.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3])
    g.computeVertexNormals()
    g.rotateZ(0.72 * side)
    s.piece(g, x + side * 0.11, y - i * 0.19, z, i % 3 ? '#5fac35' : '#9ed431')
  }
}

function trunk(s: Shapes, b: Block) {
  const { x, z, w, h } = b
  s.cylinder(x, h / 2, z, w * 0.38, h, bark, w * 0.55, 10)
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5
    s.cylinder(
      x + Math.cos(a) * w * 0.36,
      h * 0.5,
      z + Math.sin(a) * w * 0.36,
      0.11,
      h,
      i % 2 ? '#864632' : '#985938',
      0.5,
      6,
    )
    if (i % 2) {
      const y = h - 4 - (i % 3)
      const branch = s.cylinder(
        x + Math.cos(a) * 2.5,
        y,
        z + Math.sin(a) * 2.5,
        0.4,
        7,
        bark,
        0.95,
        6,
      )
      branch.rotation.z = -0.85
      branch.rotation.y = -a
      fern(s, x + Math.cos(a) * 5, y + 2, z + Math.sin(a) * 5, 6, 9)
    }
  }
  for (const y of [0.5, 2.4, 6, 8.6, 11.3]) {
    s.cylinder(x, y, z, w * 0.57, 0.32, y === 6 ? gold : timber, w * 0.57, 12)
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    s.ball(
      x + 3 * Math.sin(a),
      h - 0.6 + i * 0.5,
      z + 3 * Math.cos(a),
      6,
      3,
      6,
      i % 2 ? '#218e4c' : '#56a63b',
      7,
    )
  }
  fern(s, x, h + 3, z, 7, 10)
  fern(s, x, 17, z, 4.8, 14)
  for (let i = 0; i < 6; i++)
    creeper(s, x + 3.4 * Math.cos(i), h - 1, z + 3.4 * Math.sin(i), 3 + (i % 3))
  for (const k of sides) fern(s, x + k * w * 0.4, 0.26, z + k * w * 0.4, 1.52, 9)
}

function deck(s: Shapes, b: Block) {
  const { x, z, w, h, d } = b
  const side = Math.sign(x)
  if (b.kind === 'step') {
    s.box(x, h * 0.5, z, w, h, d, bark)
    if (h > 1)
      for (const k of sides) {
        const u = x + (k * w) / 2
        s.box(u, h / 2, z, 0.044, h, d - 0.024, timber)
        s.cylinder(u, h - 0.34, z, 0.055, 0.07, gold, undefined, 6).rotation.z = Math.PI / 2
      }
    s.box(x, h - 0.087, z, w + 0.03, 0.17, d - 0.02, honey)
    s.box(x, h - 0.052, z + 0.5 * side * d, w, 0.1, 0.036, team(x))
    return
  }
  if (b.kind === 'canopy') {
    // Wide eaves with stepped glazed roof tiles, open at both staircase ends.
    const bottom = b.bottom!
    s.box(x, bottom + 0.12, z, w, 0.24, d, bark)
    for (let i = 0; i < 4; i++) {
      s.box(
        x,
        bottom + 0.24 + ((i + 0.5) * (h - bottom - 0.24)) / 4,
        z,
        w - 0.3 * i,
        (h - bottom - 0.24) / 4,
        d - 0.3 * i,
        i === 0 ? gold : i % 2 ? ocean : shade,
      )
    }
    for (const k of sides) {
      for (const j of sides) {
        const u = x + k * (w / 2 - 0.17),
          v = z + j * (d / 2 - 0.2)
        s.box(u, bottom - 1.96, v, 0.22, 3.98, 0.22, timber)
        s.box(u, bottom - 0.15, v, 0.49, 0.35, 0.49, gold)
        s.cylinder(u, bottom + 0.42, v, 0.01, 0.77, gold, 0.34, 4)
        s.cylinder(u, bottom - 0.87, v, 0.27, 0.68, team(x), 0.31, 7)
        creeper(s, u + k * 0.27, bottom, v, 0.8 + Math.abs(Math.sin(v)) * 1.3)
        fern(s, u - k * 0.5, h, v - j * 0.46, 1.45, 7)
      }
      for (let i = -1; i <= 1; i++) {
        const u = x + i * 1.65,
          v = z + k * (d / 2 + 0.03)
        s.box(u, bottom - 0.18, v, 1.3, 0.77, 0.07, team(x))
        s.box(u, bottom - 0.58, v, 1.3, 0.09, 0.08, gold)
        s.box(u, bottom - 0.16, v, 0.36, 0.36, 0.09, '#fff5ce').rotation.z = Math.PI / 4
      }
    }
    return
  }
  const planks = Math.ceil(w / 0.48)
  s.box(x, h - 0.31, z, w, 0.18, d - 0.3, bark)
  for (let i = 0; i < planks; i++)
    s.box(
      x + ((i + 0.5) * w) / planks - w / 2,
      h - 0.112,
      z,
      w / planks - 0.018,
      0.224,
      d,
      i % 3 ? honey : '#ca793f',
    )
  if (b.kind === 'bridge') {
    for (const k of sides) {
      const v = k * (d / 2 - 0.09)
      for (let i = -10; i <= 10; i++) {
        const u = i * 0.95,
          height = 1.5 - 0.92 * Math.cos((Math.PI * i) / 20)
        if (i % 2 === 0) {
          s.cylinder(u, h + height * 0.5 - 0.17, v, 0.088, height + 0.66, bark, 0.088, 7)
          s.cylinder(u, h + height, v, 0.102, 0.18, gold, 0.102, 7)
        }
        if (i < 10) {
          const dy = 1.5 - 0.92 * Math.cos((Math.PI * (i + 1)) / 20) - height
          s.box(u + 0.475, h + height + dy / 2, v, 0.97, 0.072, 0.072, '#e4b46a').rotation.z =
            Math.atan2(dy, 0.95)
        }
      }
      s.box(0, h - 0.3, v, w, 0.19, 0.15, shade)
      for (let i = -4; i <= 4; i++) {
        const u = i * 1.9
        s.box(u, h - 0.33, v, 0.3, 0.38, 0.21, gold)
        if (Math.abs(i) > 2) creeper(s, u, h - 0.46, v, 1.1 + 0.83 * Math.cos(i))
      }
    }
  }
}

function shrine(s: Shapes, b: Block) {
  const { x, z, w, d, h } = b
  const bottom = b.bottom ?? 0,
    height = h - bottom
  const rows = Math.ceil(height / 1.26)
  for (let i = 0; i < rows; i++) {
    const y = bottom + (height * (i + 0.5)) / rows
    s.box(
      x,
      y,
      z,
      w - (i % 2) * 0.08,
      height / rows - 0.032,
      d - (i % 2) * 0.08,
      i % 2 ? '#63827a' : '#779385',
      0.075,
    )
  }
  s.box(x, h - 0.27, z, w + 0.055, 0.42, d + 0.055, shade)
  s.box(x, h - 0.38, z, w + 0.065, 0.07, d + 0.065, gold)
  s.box(x, h - 0.07, z, w + 0.04, 0.14, d + 0.04, moss)
  for (const k of sides) {
    const v = z + (k * d) / 2
    if (height >= 2.8) {
      const color = Math.abs(z) >= 15 ? team(z) : jade
      for (const j of sides) {
        s.box(x + j * (w / 2 - 0.32), height * 0.47, v, 0.29, height * 0.94, 0.14, shade)
        s.box(x + j * (w / 2 - 0.32), height * 0.59, v, 0.12, height * 0.69, 0.16, color)
      }
      for (const [size, c, off] of [
        [1.38, shade, 0.02],
        [1.08, gold, 0.045],
        [0.88, ocean, 0.07],
        [0.42, color, 0.09],
      ] as const)
        s.box(x, height * 0.5, v + k * off, size, size, 0.05, c).rotation.z = Math.PI / 4
    }
    if (!bottom) fern(s, x + k * (w / 2 - 0.44), 0, v, 0.93, 6)
    fern(s, x + k * (w / 2 - 0.34), h, v - k * 0.46, 1.18, 7)
    for (let i = 0; i < 5; i++) {
      const u = x + k * (w / 2 - 0.14 - i * 0.19)
      const len = 0.21 + Math.abs(Math.sin(i * 12 + x)) * 1.18
      if (i === 2) creeper(s, u, h, v + k * 0.145, len + 0.48)
      else s.box(u, h - len / 2, v + k * 0.071, 0.19, len, 0.062, i % 2 ? '#488b35' : moss)
    }
  }
}

function mushroom(s: Shapes, b: Block) {
  const { x, z, w } = b
  s.cylinder(x, 0.07, z, w * 0.54, 0.12, '#ffe9a7', w * 0.45)
  s.cylinder(x, 0.155, z, w * 0.46, 0.15, '#fe4539', w * 0.55)
  s.cylinder(x, 0.241, z, 0.87, 0.027, '#ffb326')
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5
    s.cylinder(
      x + 1.24 * Math.sin(a),
      0.24,
      z + 1.24 * Math.cos(a),
      i % 2 ? 0.13 : 0.2,
      0.04,
      '#fffad7',
      undefined,
      8,
    )
  }
  for (const k of sides)
    s.box(x + 0.26 * k, 0.268, z, 0.77, 0.035, 0.23, shade).rotation.y = -k * Math.sign(z) * 0.66
  for (const k of sides) {
    const u = x + k * 1.85,
      v = z + Math.sign(z) * 0.86
    s.cylinder(u, 0.22, v, 0.12, 0.43, '#ffeac9')
    s.cylinder(u, 0.48, v, 0.16, 0.25, '#fe4539', 0.43, 8)
    s.cylinder(u, 0.61, v, 0.12, 0.025, '#fffad7')
  }
}

function falls(scene: T.Scene, s: Shapes, b: Block) {
  const sign = Math.sign(b.z),
    x = b.x,
    z = b.z + sign * (b.d / 2 + 0.05)
  const water = new T.MeshBasicMaterial({
    color: '#69edfd',
    transparent: true,
    opacity: 0.61,
    side: T.DoubleSide,
    depthWrite: false,
  })
  const curtain = new T.Mesh(new T.PlaneGeometry(3.76, b.h), water)
  curtain.position.set(x, b.h / 2, z)
  scene.add(curtain)
  for (let i = 0; i < 16; i++) {
    const u = x - 1.79 + i * 0.24
    s.ball(
      u,
      0.11,
      z,
      0.34,
      0.19 + 0.084 * Math.sin(i * 4.2),
      0.58,
      i % 3 ? '#c4fafa' : '#eaffff',
      6,
    )
  }
  const clock = { value: 0 }
  water.onBeforeCompile = (shader) => {
    shader.uniforms['fallsTime'] = clock
    shader.vertexShader =
      'varying vec2 curtainUV;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n curtainUV=uv;',
      )
    shader.fragmentShader =
      'varying vec2 curtainUV;uniform float fallsTime;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p=curtainUV;
      float t=fallsTime;
      float fall=p.y + t*.94;
      float x=p.x + sin(fall*12.+p.x*15.)*.004;
      float a=sin(x*162.+fall*1.4)+cos(x*79.-fall*2.35);
      float b=sin(x*351.-fall*9.)+cos(x*240.+fall*4.);
      float spark=smoothstep(.55,1.72,a+.55*b);
      float foam=smoothstep(.90,1.,p.y)+1.-smoothstep(.0,.11,p.y-spark*.04);
      diffuseColor.rgb=mix(vec3(.026,.62,.86),vec3(.86,1.,1.),min(1.,spark*.74+foam));
      diffuseColor.a=.54+spark*.22+foam*.19;
    `,
      )
  }
  return (time: number) => {
    clock.value = time
  }
}

export function canopyScenery(scene: T.Scene, blocks: Block[], r: number, d: number) {
  const s = new Shapes(),
    updates: ((time: number) => void)[] = []
  garden(scene, blocks, r, d)
  jungle(scene, r, d)
  for (const b of blocks) {
    if (b.kind === 'tower') trunk(s, b)
    if (b.kind === 'bridge' || b.kind === 'walkway' || b.kind === 'canopy' || b.kind === 'step')
      deck(s, b)
    if (b.kind === 'board') mushroom(s, b)
    if (b.kind === 'rock' || b.kind === 'arch') shrine(s, b)
    if (b.kind === 'arch') updates.push(falls(scene, s, b))
  }
  for (const k of sides) {
    s.box(0, -0.8, k * d, 2 * r, 1.64, 0.42, bark)
    s.box(k * r, -0.8, 0, 0.42, 1.64, 2 * d, bark)
    for (let x = -r; x <= r; x += 2.5) fern(s, x, 0, k * d, 1.2, 6)
    for (let z = -d; z <= d; z += 2.5) fern(s, k * r, 0, z, 1.35, 7)
  }
  const mesh = s.finish(scene)
  mesh.material.side = T.DoubleSide
  const breeze = { value: 0 }
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms['breeze'] = breeze
    shader.vertexShader =
      'uniform float breeze;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float leaf=step(max(color.r,color.b)*1.3,color.g)*smoothstep(4.,12.,position.y);
      transformed.xz+=leaf*vec2(.18,.09)*sin(breeze*1.4+dot(position.xz,vec2(.5,.32)));
    `,
      )
  }
  return (time: number) => {
    breeze.value = time
    for (const update of updates) update(time)
  }
}
