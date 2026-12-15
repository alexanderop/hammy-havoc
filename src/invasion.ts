import * as T from 'three'
import { type Point } from './arena'
import { basin, coast } from './catalog'
import { Shapes } from './shapes'
import { Sculpt } from './sculpt'

const { sin, cos, PI } = Math
const ink = '#121326',
  spine = '#272443',
  purple = '#633cb5',
  shell = '#9070d5'
const ion = '#67fffa',
  hot = '#f993ff',
  white = '#edffff'
const sides = [-1, 1]
type Rib = [x: number, y: number, z: number, height: number, depth: number]

// Loft mirrored hydrofoils from oval cross sections. Their tips sweep forward
// and up, so the carrier retains a forked silhouette from underneath as well.
export function foil(parts: Shapes, side: number, color: string, ribs: Rib[]) {
  const pos: number[] = [],
    tri: number[] = []
  const n = 14
  for (let i = 0; i < ribs.length; i++) {
    const [x, y, z, h, d] = ribs[i]
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * PI) / n
      pos.push(side * x, y + h * cos(a) - 0.11 * h * sin(a), z + d * sin(a))
      if (i === 0) continue
      const u = (i - 1) * n + j,
        v = (i - 1) * n + ((j + 1) % n)
      if (side > 0) tri.push(u, v, u + n, v, v + n, u + n)
      else tri.push(u, u + n, v, v, u + n, v + n)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(tri)
  geo.computeVertexNormals()
  parts.piece(geo, 0, 0, 0, color)
}

// Gloss follows the view instead of relying on an environment map, keeping
// the hull readable in the bright canyon and the much darker city mission.
function shellFinish(parts: Shapes, parent: T.Group) {
  const hull = parts.finish(parent, true)
  hull.castShadow = hull.receiveShadow = false
  hull.material.fog = false
  hull.material.shininess = 50
  hull.material.specular.set('#7e67a2')
  hull.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 V=normalize(vViewPosition);
      vec3 R=reflect(-V,normal);
      float rim=pow(1.-clamp(dot(V,normal),0.,1.),2.6);
      float polish=pow(max(0.,dot(R,normalize(vec3(-.72,.38,-.1)))),24.);
      vec3 lacquer=mix(vec3(.33,.086,.51),vec3(.11,.52,.65),smoothstep(-.4,.74,R.y));
      outgoingLight=outgoingLight*.76+lacquer*(.028+rim*.43)+vec3(.55,.41,.81)*polish*.6;
      #include <opaque_fragment>
    `,
    )
  }
}

export function mothership() {
  const hull = new Sculpt(1),
    windows = new Sculpt(0.78)
  const ship = new T.Group()
  hull.ball(0, 0, 0, 9.3, 3.98, 7.77, ink, 40)
  hull.ball(0, 1.31, -0.64, 8.85, 3.56, 6.97, purple, 34)
  hull.ball(0, 2.1, -0.82, 5.75, 3.31, 6.8, shell, 26)
  hull.ball(0, 2.34, -0.16, 4.52, 3.29, 6.16, spine, 26)
  for (const s of sides) {
    foil(hull, s, ink, [
      [1, 0.41, 0, 2.84, 5.81],
      [6, 0.86, -0.24, 2.95, 6.3],
      [11, 1.4, -0.23, 2.58, 5.86],
      [16, 1.55, 1.59, 2.31, 5.29],
      [21, 1.24, 3.26, 1.97, 4.68],
      [24, 1.21, 5.23, 1.55, 4.31],
      [27, 1.67, 7.48, 1, 3.32],
      [30, 2.32, 11, 0.05, 0.06],
    ])
    foil(hull, s, purple, [
      [2, 1.6, -1.11, 2.68, 5.55],
      [7, 2.26, -1.41, 2.51, 5.97],
      [12, 2.82, -0.8, 2.16, 5.51],
      [17, 3.02, 1.29, 1.85, 5.37],
      [22, 3.36, 3.18, 1.58, 4.62],
      [27, 4.25, 5.52, 1.06, 3.65],
      [30, 5.75, 8.3, 0.52, 1.73],
      [32, 7.09, 10.48, 0.018, 0.024],
    ])
    foil(hull, s, shell, [
      [4, 2.9, -1.15, 1.41, 4.7],
      [10, 3.97, -0.91, 1.43, 4.63],
      [16, 4.05, 0.71, 1.05, 4],
      [23, 4.37, 3.21, 0.84, 3.6],
      [27, 5, 5.39, 0.65, 2.82],
      [32, 7.1, 10.5, 0.008, 0.01],
    ])
    // The lower hooks leave open sky between the wing and the intake.
    foil(hull, s, spine, [
      [3, -0.88, 1.32, 2.01, 4.43],
      [6, -1.43, 2.43, 1.84, 4.82],
      [9, -2.61, 4.73, 1.13, 3.8],
      [11, -4.41, 6.53, 0.81, 3.03],
      [12.35, -6.84, 9.82, 0.05, 0.1],
    ])
    windows.stroke(
      [
        [s * 3, -0.23, 6.55],
        [s * 6, -0.93, 7.33],
        [s * 9, -2.51, 8.51],
        [s * 11, -4.42, 9.57],
        [s * 12.23, -6.56, 9.9],
      ],
      0.168,
      ion,
      0.025,
    )
    windows.stroke(
      [
        [s * 6, 1.25, 6.03],
        [s * 11, 1.92, 5.66],
        [s * 16, 2.13, 6.92],
        [s * 21, 2.03, 7.98],
        [s * 24, 1.91, 9.43],
        [s * 27, 1.99, 10.81],
        [s * 29.78, 2.39, 11],
      ],
      0.174,
      hot,
      0.043,
    )
    // Rows of hangars and stepped engine cowls give the hull scale.
    for (let i = 0; i < 12; i++) {
      const x = 8 + i * 1.52,
        k = (x - 12) * 0.28
      const y = -0.51 + 0.1 * sin(i * 0.61)
      hull.ball(s * x, y, k, 0.82, 1.1 - 0.032 * i, 2.28, i % 3 ? spine : purple, 12)
      windows.ball(s * x, y - 0.79, k + 0.98, 0.51, 0.061, 0.17, i % 3 ? ion : white, 8)
    }
    for (let i = 0; i < 8; i++) {
      const x = 12 + i * 1.84
      windows.box(s * x, 2.96 + i * 0.089, 4.91 + i * 0.578, 0.88, 0.112, 0.14, white).rotation.y =
        -s * 0.32
    }
    for (const n of [0, 1]) {
      const x = s * (8.4 + n * 10.4),
        z = n ? 2.55 : -1.62
      hull.cylinder(x, -1.5, z, 1.88, 0.97, spine, 1.32, 16)
      windows.cylinder(x, -2.07, z, 1.28, 0.19, ion, 1.01, 16)
    }
  }
  hull.cylinder(0, -3.39, 0, 5.74, 1.39, spine, 4.02, 24)
  windows.cylinder(0, -4.12, 0, 3.98, 0.16, hot, 3.83, 24)
  hull.cylinder(0, -4.37, 0, 3.71, 0.42, ink, 3.24, 24)
  windows.cylinder(0, -4.65, 0, 2.68, 0.22, white, 2.11, 24)
  // The lens tilts toward the valley floor.
  const iris = new T.Group()
  iris.position.set(0, 0.66, 6.84)
  iris.rotation.x = 0.32
  ship.add(iris)
  const rotor = new Shapes(),
    sparks = new Shapes()
  rotor.cylinder(0, 0, 0, 3.33, 1.82, ink, 4.21, 24).rotation.x = PI / 2
  for (let i = 0; i < 18; i++) {
    const a = (PI * i) / 9
    rotor.box(
      3.21 * cos(a),
      3.21 * sin(a),
      0.84,
      0.82,
      1.02,
      0.52,
      i % 3 ? shell : purple,
      0.09,
    ).rotation.z = a + 0.2
    sparks.box(
      2.62 * cos(a),
      2.62 * sin(a),
      1.01,
      0.162,
      0.84,
      0.09,
      i % 3 ? ion : white,
    ).rotation.z = a
  }
  sparks.ball(0, 0, 1.03, 1.68, 1.68, 0.63, ion, 22)
  sparks.ball(0, 0, 1.52, 1.12, 1.12, 0.31, white, 16)
  shellFinish(rotor, iris)
  sparks.lights(iris)
  shellFinish(hull, ship)
  windows.lights(ship)
  return { ship, iris }
}

// A continuous travelling wave with a soft extinction at the far end. The
// same material drives the suspended ion wash and the escorts' wake.
export function plume(
  length: number,
  width: number,
  color: string,
  wind: { value: number },
  wake = false,
) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { wind, tint: { value: new T.Color(color) } },
    vertexShader: `
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform float wind;
      uniform vec3 tint;
      void main(){
        float wave=pow(.5+.5*cos(coord.y*20.+wind*4.),6.);
        float ribs=pow(.5+.5*sin(coord.x*125.664+wind+sin(wind*2.+4.*coord.y)),9.);
        float strength=(.26+.26*wave+.39*ribs)*coord.y*coord.y;
        gl_FragColor=vec4(tint,strength);
        #include <colorspace_fragment>
      }
    `,
  })
  const g = new T.CylinderGeometry(width, wake ? 0.018 : width * 1.72, length, 32, 1, true)
  g.translate(0, -length * 0.5, 0)
  return new T.Mesh(g, material)
}

export function escort(wind: { value: number }) {
  const dart = new T.Group(),
    shellParts = new Shapes(),
    runningLights = new Shapes()
  shellParts.ball(0, 0, 0.24, 0.63, 0.54, 1.96, spine, 13)
  shellParts.ball(0, 0.15, 0.46, 0.54, 0.51, 1.36, purple, 11)
  for (const s of sides) {
    foil(shellParts, s, shell, [
      [0, 0, 0.42, 0.52, 1.3],
      [1, 0.09, 0.04, 0.32, 1.18],
      [1.92, 0.17, -0.8, 0.22, 0.93],
      [2.65, 0.64, -1.7, 0.025, 0.02],
    ])
    foil(shellParts, s, ink, [
      [0, -0.22, 0.42, 0.21, 1.3],
      [1, -0.28, -0.04, 0.22, 1.4],
      [2.34, -0.6, -1.53, 0.022, 0.03],
    ])
    runningLights.ball(s * 0.92, -0.13, -1.21, 0.29, 0.26, 0.61, ion, 8)
    runningLights.ball(s * 2.39, 0.443, -1.4, 0.109, 0.104, 0.41, hot, 8)
  }
  shellFinish(shellParts, dart)
  runningLights.lights(dart)
  const tail = plume(9.27, 0.42, ion, wind, true)
  tail.rotation.x = PI / 2
  tail.position.z = -1.13
  dart.add(tail)
  return dart
}

// The luminous boundary coincides with the 3.2-unit capture range. Leave
// the central sightline clear, even when looking out from inside the field.
function objective() {
  const group = new T.Group()
  const edge = new T.Mesh(
    new T.RingGeometry(3.045, 3.2, 80),
    new T.MeshBasicMaterial({ side: T.DoubleSide, color: ion }),
  )
  edge.rotation.x = -PI / 2
  edge.position.y = 0.095
  group.add(edge)
  const halo = new Shapes()
  for (let i = 0; i < 36; i++) {
    const a = (PI * i) / 18
    halo.box(
      2.84 * cos(a),
      0.091,
      2.84 * sin(a),
      i % 3 ? 0.13 : 0.36,
      0.034,
      0.064,
      white,
    ).rotation.y = -a
    if (i % 6 === 0) {
      for (const s of sides)
        halo.box(
          2.47 * cos(a) - 0.146 * s * sin(a),
          0.088,
          2.47 * sin(a) + s * 0.146 * cos(a),
          0.09,
          0.042,
          0.334,
          ion,
        ).rotation.y = -a + s * 0.58
    }
  }
  const rotor = new T.Group()
  halo.lights(rotor)
  group.add(rotor)
  const active = new T.Color('#af62ff'),
    safe = new T.Color('#46ffc2')
  const field = new T.ShaderMaterial({
    uniforms: { tint: { value: active }, clock: { value: 0 }, secure: { value: 0 } },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform float clock,secure;
      uniform vec3 tint;
      void main(){
        float y=coord.y;
        float scan=pow(.5+.5*cos(y*12.566-clock*3.1),25.);
        float fin=pow(.5+.5*cos(coord.x*75.398-clock*1.35),35.);
        float alpha=(.4+fin*.23+scan*.51)*pow(1.-y,2.8);
        vec3 col=mix(tint,vec3(.69,1.,1.),scan*.32+fin*.43);
        gl_FragColor=vec4(col,alpha*(1.-secure*.27));
        #include <colorspace_fragment>
      }
    `,
  })
  const cylinder = new T.Mesh(new T.CylinderGeometry(3.16, 3.16, 4.2, 64, 1, true), field)
  cylinder.position.y = 2.1
  group.add(cylinder)
  const marker = new T.Group()
  group.add(marker)
  const glass = new T.MeshBasicMaterial({ color: active })
  const crystal = new T.Mesh(new T.OctahedronGeometry(0.63), glass)
  crystal.scale.set(0.73, 1.56, 0.73)
  marker.add(crystal)
  const crown = new Shapes()
  for (let i = 0; i < 3; i++) {
    const a = (i * PI * 2) / 3
    for (const s of sides) {
      const vane = crown.piece(
        new T.OctahedronGeometry(0.44),
        0.76 * cos(a),
        s * 0.39,
        0.76 * sin(a),
        s === 1 ? ion : white,
      )
      vane.scale.set(0.29, 1.28, 0.29)
      vane.rotation.order = 'YXZ'
      vane.rotation.set(0, -a, s * 0.34)
    }
  }
  crown.lights(marker)
  const sparks = new Shapes()
  for (let i = 0; i < 36; i++) {
    const a = i * 2.4,
      r = 2.6 + 0.3 * sin(6.7 * i)
    const fleck = sparks.piece(
      new T.OctahedronGeometry(0.045),
      r * cos(a),
      0.21 + ((i * 1.74) % 3.7),
      r * sin(a),
      i % 2 ? white : ion,
    )
    fleck.scale.y = i % 3 ? 2.75 : 1
  }
  const dust = new T.Group()
  sparks.lights(dust)
  group.add(dust)
  return {
    group,
    update(t: number, target: Point, cleared: boolean, stage: number) {
      group.position.set(target.x, target.y, target.z)
      const color = cleared ? safe : active
      field.uniforms['clock'].value = t
      field.uniforms['secure'].value = Number(cleared)
      field.uniforms['tint'].value = color
      edge.material.color.copy(cleared ? safe : active).multiplyScalar(1.34 + 0.3 * cos(t * 3))
      glass.color.copy(color).multiplyScalar(1.34 + 0.4 * sin(t * 4.4))
      rotor.rotation.y = t * (cleared ? -0.43 : 0.21)
      marker.position.y = 4.46 + 0.33 * sin(t * 2.68 + stage)
      marker.rotation.y = t * 1.09
      crystal.rotation.y = -t * 2.26
      dust.position.y = 0.18 * sin(t * 2)
      dust.rotation.y = -t * 0.39
    },
  }
}

export function invasion(scene: T.Scene, map: number, radius: number, depth: number) {
  const { ship, iris } = mothership()
  const wind = { value: 0 }
  const engine = plume(16.74, 2.12, ion, wind)
  engine.position.y = -4.65
  ship.add(engine)
  for (const k of sides)
    for (const n of [0, 1]) {
      const wash = plume(7.84, 0.98, hot, wind)
      wash.position.set(k * (8.4 + n * 10.4), -2.14, n ? 2.55 : -1.62)
      ship.add(wash)
    }
  const patrol = [escort(wind), escort(wind), escort(wind)]
  const beacon = objective()
  scene.add(ship, ...patrol, beacon.group)
  if (map === coast) ship.traverse((part) => part.layers.enable(1))
  const scale = depth / 51
  ship.scale.setScalar(scale)
  const side = map === basin ? 1 : -1
  let start: number | undefined
  return {
    update(time: number, target: Point, cleared: boolean, stage: number) {
      start ??= time
      const t = time - start
      wind.value = t
      // Keep the eye above the route without occupying the reticle.
      ship.position.set(
        side * depth * 0.11 + sin(t * 0.102) * radius * 0.16,
        Math.max(17, depth * 0.348) + 0.55 * sin(t * 0.71),
        depth * (-0.52 + 0.08 * sin(0.124 * t)),
      )
      ship.rotation.set(
        0.019 * sin(t * 0.37),
        -0.24 * side + 0.19 * sin(t * 0.156),
        0.045 * cos(t * 0.304),
      )
      iris.rotation.z = 0.318 * t
      engine.scale.y = 0.94 + 0.06 * sin(t * 3.71)
      const phase = t * 0.258
      patrol.forEach((craft, i) => {
        const a = phase - i * 0.175 + (i === 2 ? PI + 0.74 : -0.65)
        const floor = map === basin ? 21 : 15.9
        const x = radius * 0.79 * sin(a),
          z = depth * 0.51 * cos(a)
        const y = floor + i * 1.12 + 2.25 * sin(2 * a + 0.41)
        const dx = radius * 0.79 * cos(a),
          dz = -depth * 0.51 * sin(a)
        craft.position.set(x, y, z)
        craft.rotation.order = 'YXZ'
        craft.rotation.set(
          -Math.atan2(4.5 * cos(2 * a + 0.41), Math.hypot(dx, dz)),
          Math.atan2(dx, dz),
          -0.32 + 0.2 * sin(a + 0.86),
        )
      })
      beacon.update(t, target, cleared, stage)
    },
  }
}
