import * as T from 'three'
import { Shapes } from '../../shapes'
import { paint, texture } from '../../surface'

const casing = '#273356',
  silver = '#b1c9de',
  plasma = '#6fffee',
  flame = '#ff9f4b'
const turn = Math.PI * 2

// Geometry outside the playable footprint has its own atmospheric fade.
// It never casts moving shadows across the firing lanes.
function bake(group: T.Group, metal: Shapes, lamps: Shapes) {
  const solid = metal.finish(group),
    light = lamps.lights(group)
  solid.castShadow = solid.receiveShadow = false
  solid.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float height=(vec4(-vViewPosition,0.)*viewMatrix).y+cameraPosition.y;
      outgoingLight=mix(vec3(.43,.43,.72),outgoingLight,smoothstep(-14.,3.,height));
      #include <opaque_fragment>`,
    )
  }
  for (const mesh of [solid, light]) mesh.material.fog = false
}

function rotor(parent: T.Group, r: number, count: number, inner: boolean) {
  const group = new T.Group()
  parent.add(group)
  const metal = new Shapes(),
    lamps = new Shapes()
  const ring = (radius: number, tube: number, z: number, color: string, lit = false) => {
    const target = lit ? lamps : metal
    target.piece(new T.TorusGeometry(radius, tube, lit ? 4 : 6, 64), 0, 0, z, color)
  }
  ring(r, inner ? 0.38 : 0.77, 0, casing)
  ring(r - 0.46, 0.14, 0.53, plasma, true)
  ring(r + 0.75, 0.15, -0.5, silver)
  if (!inner) ring(r - 1.6, 0.066, 0, plasma, true)
  for (let j = 0; j < count; j++) {
    const a = (turn * j) / count
    const panel = (
      shapes: Shapes,
      radius: number,
      z: number,
      w: number,
      h: number,
      depth: number,
      color: string,
      tilt = 0,
    ) => {
      shapes.box(Math.cos(a) * radius, Math.sin(a) * radius, z, w, h, depth, color).rotation.z =
        a + tilt
    }
    const key = j % 3 === 0
    panel(
      metal,
      r + 0.32,
      0.1,
      key ? 2.7 : 1.04,
      inner ? 1.12 : 2.55,
      1.85,
      key ? silver : '#647493',
    )
    panel(metal, r + 0.5, 1.05, key ? 2.45 : 0.73, inner ? 0.73 : 2, 0.26, casing)
    panel(lamps, r + 0.5, 1.2, key ? 1.82 : 0.14, inner ? 0.18 : 1.33, 0.07, key ? flame : plasma)
    if (key) {
      panel(metal, r + 1.83, -0.2, 2, 0.61, 1.4, casing)
      panel(lamps, r + 2.7, 0.58, 0.35, 0.4, 0.19, plasma)
    }
    if (inner) panel(metal, r - 1.15, 0, 2.4, 0.57, 0.53, silver, 0.57)
  }
  bake(group, metal, lamps)
  return group
}

function core(engine: T.Group) {
  const lamps = new Shapes()
  lamps.piece(new T.IcosahedronGeometry(1.65, 1), 0, 0, 0, '#e1ffff')
  lamps.cylinder(0, -18, 0, 0.1, 37, plasma, 0.22, 10)
  lamps.lights(engine).material.fog = false
  const halo = paint(256)
  const glow = halo.createRadialGradient(128, 128, 0, 128, 128, 128)
  glow.addColorStop(0, '#edffff')
  glow.addColorStop(0.15, '#47fffbe8')
  glow.addColorStop(0.4, '#16e9ff5b')
  glow.addColorStop(1, '#365bff00')
  halo.fillStyle = glow
  halo.fillRect(0, 0, 256, 256)
  const material = new T.MeshBasicMaterial({
    map: texture(halo),
    blending: T.AdditiveBlending,
    transparent: true,
    side: T.FrontSide,
    depthWrite: false,
    fog: false,
  })
  const flare = new T.Mesh(new T.PlaneGeometry(19, 19), material)
  flare.position.z = 2
  engine.add(flare)
  const shaft = new T.Mesh(new T.PlaneGeometry(3, 68), material)
  shaft.position.y = -13
  engine.add(shaft)
  return flare
}

export function auroraEngine(scene: T.Scene) {
  const engine = new T.Group()
  engine.position.set(13, 20, -51)
  engine.rotation.y = -0.44
  scene.add(engine)
  const crown = rotor(engine, 13.3, 24, false)
  const iris = rotor(engine, 7.3, 18, true)
  const flare = core(engine)
  const metal = new Shapes(),
    lamps = new Shapes()
  for (const side of [-1, 1]) {
    const x = side * 16.4
    metal.cylinder(x, -45, 0, 1.8, 89, casing, 3.8, 6)
    metal.cylinder(x, -19, 0, 2.7, 30, '#526185', 3.3, 6)
    metal.box(x, -8, 2.2, 1.32, 22, 1, silver)
    metal.box(x, -8, 2.77, 0.68, 21, 0.21, casing)
    lamps.box(x, -8, 2.91, 0.15, 18, 0.12, plasma)
    metal.box(x * 0.76, -9, 0, 1.8, 13, 2.3, casing).rotation.z = -side * 0.81
    for (let i = 0; i < 5; i++) lamps.box(x, -4 - i * 0.64, 2.99, 1.1, 0.21, 0.08, flame)
  }
  // Concentric induction coils below the beam.
  for (let i = 0; i < 5; i++) {
    const y = -14 - i * 2.7,
      r = 3.1 + i * 0.7
    metal.cylinder(0, y, 0, r, 1.35, casing, r + 0.7, 12)
    lamps.cylinder(0, y + 0.73, 0, r, 0.12, plasma, r, 12)
  }
  metal.cylinder(0, -38, 0, 6, 25, casing, 4, 12)
  bake(engine, metal, lamps)
  return (time: number) => {
    crown.rotation.z = time * 0.032
    iris.rotation.z = -time * 0.135
    iris.rotation.y = 0.56 * Math.sin(time * 0.23)
    flare.scale.setScalar(1 + Math.sin(time * 1.7) * 0.09)
  }
}
