import * as T from 'three'
import { foil, plume } from './invasion'
import { Shapes } from './shapes'
import { paint, texture } from './surface'

const sides = [-1, 1]
const ink = '#101b31',
  steel = '#52647c',
  ceramic = '#dceaf8',
  orange = '#ff601d',
  ice = '#82ffff'
export function glow(color: string) {
  const c = paint(128)
  const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [at, value] of [
    [0, '#ffffff'],
    [0.15, color + 'df'],
    [0.35, color + '6f'],
    [0.65, color + '20'],
    [1, color + '00'],
  ] as const)
    gradient.addColorStop(at, value)
  c.fillStyle = gradient
  c.fillRect(0, 0, 128, 128)
  return new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: texture(c),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
}
export type Exhaust = { engine: T.Mesh; flame: T.Mesh; flare: T.Mesh }
export function shuttle(wind: { value: number }, jets?: Exhaust[]) {
  const trim = '#a4b9ce'
  const g = new T.Group(),
    s = new Shapes(),
    l = new Shapes()
  s.ball(0, 0, -0.5, 0.61, 0.44, 2.24, ink, 24)
  s.ball(0, 0.09, -0.62, 0.56, 0.45, 2.14, ceramic, 24)
  s.ball(0, 0.34, -0.56, 0.41, 0.46, 1.26, orange, 24)
  s.ball(0, 0.4, -0.64, 0.39, 0.44, 1.16, '#123854', 24)
  // Spine, heat exchanger, and the recessed running lights over the tail.
  s.box(0, 0.39, 0.87, 0.7, 0.31, 1.15, steel, 0.1)
  s.box(0, 0.35, 1.3, 0.52, 0.33, 0.52, ink, 0.08)
  s.box(0, 0.37, 1.574, 0.36, 0.15, 0.036, steel, 0.025)
  l.box(0, 0.37, 1.596, 0.29, 0.047, 0.012, ice)
  s.box(0, 0.563, 0.89, 0.29, 0.064, 1.04, ink, 0.025)
  for (let i = 0; i < 8; i++)
    s.box(0, 0.602, 0.5 + i * 0.11, 0.245, 0.023, 0.04, steel).rotation.x = 0.32
  for (const k of sides) {
    s.box(k * 0.256, 0.545, 0.9, 0.13, 0.087, 1.05, orange, 0.03)
    s.box(k * 0.401, 0.272, 0.74, 0.12, 0.17, 1.34, ink, 0.04)
    s.box(k * 0.405, 0.376, 0.92, 0.085, 0.044, 0.86, trim, 0.02)
    for (let j = 0; j < 3; j++) l.box(k * 0.405, 0.404, 0.67 + j * 0.135, 0.065, 0.016, 0.044, ice)
    // Split ailerons, wing-tip housings and dark leading edges.
    foil(s, k, steel, [
      [1.81, 0.046, 0.99, 0.065, 0.55],
      [2.5, 0.04, 1.34, 0.04, 0.32],
      [2.92, 0.201, 1.75, 0.012, 0.05],
    ])
    foil(s, k, trim, [
      [1.89, 0.081, 1.14, 0.043, 0.34],
      [2.46, 0.079, 1.43, 0.025, 0.21],
      [2.81, 0.18, 1.69, 0.01, 0.04],
    ])
    s.box(k * 2.35, 0.066, 1.22, 0.114, 0.13, 1.15, ink, 0.04)
    s.box(k * 2.35, 0.138, 1.19, 0.098, 0.044, 0.62, orange, 0.02)
    l.box(k * 2.35, 0.075, 1.8, 0.11, 0.08, 0.04, ice)
    const lamp = glow(k > 0 ? '#62eaff' : '#ff421b')
    lamp.scale.setScalar(0.52)
    lamp.position.set(k * 2.94, 0.196, 1.79)
    g.add(lamp)
    l.ball(k * 2.94, 0.196, 1.79, 0.042, 0.04, 0.046, k > 0 ? ice : '#ff573d', 8)
  }

  for (const k of sides) {
    foil(s, k, ink, [
      [0, 0, -0.2, 0.17, 1.55],
      [1.3, -0.1, 0.23, 0.14, 1.08],
      [2.5, -0.04, 1.25, 0.07, 0.47],
      [2.97, 0.18, 1.76, 0.01, 0.04],
    ])
    foil(s, k, ceramic, [
      [0, 0.06, -0.22, 0.15, 1.56],
      [1.3, 0, 0.26, 0.1, 1.07],
      [2.45, 0.01, 1.22, 0.05, 0.47],
      [2.96, 0.2, 1.76, 0.015, 0.04],
    ])
    foil(s, k, orange, [
      [1.6, 0.08, 0.51, 0.04, 0.88],
      [1.83, 0.08, 0.71, 0.04, 0.78],
    ])
    s.box(k * 1.14, 0.42, 1.07, 0.105, 1.21, 0.68, orange, 0.04).rotation.set(0.54, 0, -k * 0.4)
    s.box(k * 1.35, 0.91, 1.36, 0.11, 0.16, 0.71, ink, 0.035).rotation.set(0.54, 0, -k * 0.4)
    l.box(k * 1.35, 0.93, 1.39, 0.12, 0.048, 0.72, ice).rotation.set(0.54, 0, -k * 0.4)
    const x = k * 0.89
    s.ball(x, 0, -0.2, 0.41, 0.41, 1.85, steel)
    for (const [z, r, d, color] of [
      [0.4, 0.45, 1.56, ceramic],
      [0.83, 0.467, 0.36, orange],
      [1.19, 0.43, 0.24, ink],
      [1.35, 0.39, 0.18, steel],
      [1.49, 0.345, 0.19, ink],
    ] as const)
      s.cylinder(x, 0, z, r, d, color, r, 16).rotation.x = Math.PI / 2
    for (let j = 0; j < 16; j++) {
      const a = (j * Math.PI) / 8
      const plate = s.box(
        x + 0.442 * Math.cos(a),
        0.442 * Math.sin(a),
        1.2,
        0.047,
        0.145,
        0.38,
        j % 4 ? steel : trim,
        0.012,
      )
      plate.rotation.z = a
    }
    for (let j = 0; j < 2; j++) {
      s.cylinder(x, 0, 0.49 + j * 0.48, 0.474, 0.045, ink, 0.474, 32).rotation.x = Math.PI / 2
    }
    l.cylinder(x, 0, 1.59, 0.29, 0.035, ice).rotation.x = Math.PI / 2
    l.ball(x, 0, 1.62, 0.19, 0.19, 0.16, '#fff')
    l.box(k * 2.39, 0.02, 1.57, 0.58, 0.061, 0.09, ice).rotation.y = -k * 0.58
    const engine = plume(3.43, 0.28, '#46defe', wind, true)
    engine.rotation.x = -Math.PI / 2
    engine.position.set(x, 0, 1.62)
    const flame = glow('#3bacff')
    flame.scale.setScalar(1.86)
    flame.position.set(x, 0, 1.82)
    const flare = flame.clone()
    flare.scale.set(2.4, 0.12, 1)
    jets?.push({ engine, flame, flare })
    g.add(engine, flame, flare)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      s.box(
        x + 0.341 * Math.cos(a),
        0.341 * Math.sin(a),
        1.53,
        0.042,
        0.063,
        0.17,
        steel,
      ).rotation.z = a
    }
    for (let n = 0; n < 3; n++)
      s.box(k * (1.55 + n * 0.125), 0.132, 0.63 + n * 0.125, 0.074, 0.035, 0.68, ink).rotation.y =
        -k * 0.4
  }
  const skin = s.finish(g, true)
  skin.material.shininess = 64
  skin.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 V=normalize(vViewPosition);
      vec3 R=reflect(-V,normal);
      float rim=pow(1.-clamp(dot(V,normal),0.,1.),3.);
      vec3 tint=mix(vec3(.09,.38,.92),vec3(.59,.83,1.),smoothstep(-.35,.45,R.y));
      float glint=pow(max(0.,dot(R,normalize(vec3(.8,.21,-.5)))),20.);
      outgoingLight=outgoingLight*.78+tint*(.013+.32*rim)+vec3(1.,.65,.31)*glint;
      #include <opaque_fragment>
    `,
    )
  }
  l.lights(g)
  return g
}
