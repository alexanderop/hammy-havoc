import * as T from 'three'
import { Plating } from './plating'
import type { Motion } from './motion'

const titanium = '#a4b7ca'
const rim = '#e0edfa'
const slate = '#455567'
const lens = '#071428'

// The two swept fins and inset optics form a fox mask at both detail levels.
export function trackerHelmet(head: T.Group, detail: number, paint: string, glow = '#48f5ff') {
  const s = new Plating(detail, {
    [titanium]: 'brushed',
    [rim]: 'polished',
    [slate]: 'graphite',
    [lens]: 'glass',
  })
  s.plate(
    0,
    0,
    0,
    titanium,
    [
      [-0.36, 0.27, 0.34],
      [-0.22, 0.43, 0.42],
      [0.12, 0.49, 0.47],
      [0.31, 0.4, 0.395],
      [0.44, 0.2, 0.24],
    ],
    0.55,
  )
  s.plate(
    0,
    0,
    -0.062,
    lens,
    [
      [-0.2, 0.29, 0.43],
      [-0.092, 0.469, 0.478],
      [0.18, 0.508, 0.48],
    ],
    0.53,
  )
  s.plate(0, 0, -0.409, slate, [
    [-0.39, 0.127, 0.072],
    [-0.24, 0.243, 0.122],
    [-0.12, 0.183, 0.149],
    [-0.064, 0.045, 0.128],
  ])
  s.plate(0, 0, -0.39, paint, [
    [0.14, 0.085, 0.153],
    [0.245, 0.244, 0.113],
    [0.36, 0.146, 0.042],
  ])
  for (const k of [-1, 1]) {
    s.plate(k * 0.422, 0.305, 0.072, titanium, [
      [-0.225, 0.13, 0.192],
      [0.012, 0.106, 0.131],
      [0.271, 0.012, 0.05, 0.062],
    ]).rotation.z = -k * 0.454
    s.plate(k * 0.43, 0.29, -0.06, paint, [
      [-0.12, 0.089, 0.05],
      [0.049, 0.06, 0.033],
      [0.19, 0.013, 0.018, 0.06],
    ]).rotation.z = -k * 0.454
    s.box(k * 0.473, 0, 0.034, 0.102, 0.29, 0.358, slate, 0.032)
    s.cylinder(k * 0.536, 0.022, 0.018, 0.116, 0.056, paint, 0.115, 8).rotation.z = Math.PI / 2
    s.cylinder(k * 0.568, 0.022, 0.018, 0.061, 0.018, rim, 0.061, 8).rotation.z = Math.PI / 2
    s.box(k * 0.22, 0.188, -0.445, 0.478, 0.083, 0.201, titanium, 0.021).rotation.set(
      0,
      -k * 0.36,
      k * 0.216,
      'YXZ',
    )
    s.box(k * 0.167, 0.036, -0.554, 0.202, 0.052, 0.019, glow, 0.009).rotation.z = k * 0.31
    s.box(k * 0.316, 0.097, -0.473, 0.159, 0.042, 0.041, glow, 0.007).rotation.set(
      0,
      -k * 0.81,
      k * 0.32,
      'YXZ',
    )
    s.box(k * 0.306, -0.19, -0.383, 0.194, 0.294, 0.15, titanium, 0.022).rotation.set(
      0,
      -k * 0.58,
      -k * 0.657,
      'YXZ',
    )
    s.box(k * 0.327, -0.168, -0.461, 0.052, 0.173, 0.036, paint, 0.005).rotation.set(
      0,
      -k * 0.58,
      -k * 0.657,
      'YXZ',
    )
  }
  for (let i = 0; i < 3; i++)
    s.box(0, -0.166 - i * 0.05, -0.559 + i * 0.012, 0.235 - i * 0.042, 0.017, 0.022, rim)
  s.armor(head).name = 'Tracker mask'
  return []
}

export function capeColor(style: number, suit: number) {
  return [
    '#bf391c',
    '',
    suit === 2 ? '#cd1033' : '#151529',
    '#bc2639',
    '#572d74',
    '#851737',
    '#36f6ff',
    '#254cec',
  ][style]
}
export function trackerMantle(torso: T.Group, detail: number, paint: string, style = 0, suit = 0) {
  const scarf = capeColor(style, suit)
  const lining =
    style === 0 ? '#802613' : style === 6 ? '#afbaff' : style === 5 ? '#ffcd57' : '#34415c'
  const s = new Plating(detail, {
    [scarf]: 'fabric',
    [lining]: 'fabric',
    [titanium]: 'brushed',
    [rim]: 'polished',
  })
  // Close the mantle around the collar, leaving the jet nozzles clear.
  s.oval(0, 1.58, -0.027, 0.398, 0.113, 0.34, lining, 0, 20)
  s.oval(0, 1.64, -0.041, 0.364, 0.094, 0.326, scarf, 0, 24).rotation.z = 0.105
  s.oval(-0.02, 1.568, -0.093, 0.35, 0.068, 0.311, scarf, 0, 22).rotation.z = -0.16
  for (const k of [-1, 1]) {
    s.plate(k * 0.187, 1.346, -0.289, titanium, [
      [-0.119, 0.092, 0.047],
      [0.012, 0.161, 0.076],
      [0.125, 0.135, 0.051],
    ]).rotation.set(0, -k * 0.34, k * 0.18, 'YXZ')
    s.box(k * 0.18, 1.326, -0.373, 0.196, 0.047, 0.028, paint, 0.006).rotation.set(
      0,
      -k * 0.34,
      k * 0.18,
      'YXZ',
    )
  }
  s.cylinder(-0.249, 1.59, -0.324, 0.084, 0.045, rim, 0.084, 6).rotation.x = Math.PI / 2
  s.cylinder(-0.249, 1.59, -0.349, 0.053, 0.014, paint, 0.053, 6).rotation.x = Math.PI / 2
  s.armor(torso).name = 'Tracker mantle'

  // One two-sided sheet. The central notch splits the hem into two tails.
  const shape = new T.PlaneGeometry(1, 1, 16, 12)
  const pos = shape.getAttribute('position')
  const color = new T.Color()
  const colors = new Float32Array(pos.count * 3)
  const folds: { u: number; v: number; fold: number; length: number }[] = []
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2
    const v = 0.5 - pos.getY(i)
    const length =
      style === 3
        ? 0.79 - 0.08 * u * u
        : style === 4
          ? 1.31 + 0.17 * Math.sin(29 * u)
          : style
            ? 1.51 - 0.085 * u * u
            : 1.53 - Math.max(0, 0.37 - Math.abs(u) * 1.46) - 0.19 * u * u
    const fold = Math.cos(4 * Math.PI * u)
    folds.push({ u, v, fold, length })
    color
      .set(v > 0.82 ? lining : scarf)
      .multiplyScalar((0.79 + 0.2 * fold) * (1 - 0.35 * v))
      .toArray(colors, i * 3)
  }
  shape.setAttribute('color', new T.BufferAttribute(colors, 3))
  shape.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0.85), 1.35)
  const fabric = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.93,
  })
  // Draw piping and a pair of angular trail marks in cloth space so the
  // embroidery follows the folds without a texture download or extra mesh.
  fabric.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 cloth;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n cloth=uv;')
    shader.fragmentShader =
      'varying vec2 cloth;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float x=abs(cloth.x-.5);
      float y=cloth.y-.72*x;
      float mark=min(abs(y-.45),abs(y-.55));
      float stitch=min(abs(x-.458),abs(cloth.y-.062));
      float trim=1.-smoothstep(.006,.011,stitch);
      float crest=(1.-smoothstep(.018,.024,mark))*(1.-smoothstep(.235,.24,x));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.43,.115),max(trim,crest));
      `,
      )
  }
  if (style === 6) {
    fabric.transparent = true
    fabric.opacity = 0.58
    fabric.depthWrite = false
  }
  const cape = new T.Mesh(shape, fabric)
  cape.name = 'Tracker cape'
  cape.castShadow = true
  torso.add(cape)
  function drape(t: number, lift: number, sway: number) {
    for (let i = 0; i < folds.length; i++) {
      const { u, v, fold, length } = folds[i]
      const wave = Math.sin(4 * t - 4.7 * v + u * 2.7)
      const angle = 0.115 + (0.32 + 0.68 * v) * lift + v * wave * (0.047 + 0.09 * lift)
      pos.setXYZ(
        i,
        u * (0.295 + v * 0.35) + sway * v * v,
        1.61 - Math.cos(angle) * v * length,
        0.18 + Math.min(v * 1.6, 0.36) + 0.047 * fold * v + Math.sin(angle) * v * length,
      )
    }
    pos.needsUpdate = true
    shape.computeVertexNormals()
  }
  drape(0, 0, 0)
  function animate(time: number, motion: Motion, riding: boolean) {
    cape.visible = !riding
    if (!riding)
      drape(
        time,
        0.56 * motion.stride + 0.92 * motion.air + 0.28 * motion.dash,
        0.14 * motion.turn - 0.18 * motion.right,
      )
  }
  return { mesh: cape, animate }
}
