import * as T from 'three'
import { Shapes } from '../../shapes'
import { paint, texture } from '../../surface'

const sides = [-1, 1]
const rubber = '#121927',
  frame = '#192c42',
  enamel = '#fff6dc',
  amber = '#ffa311',
  trim = '#cf5310',
  steel = '#8197a9',
  dark = '#091524',
  teal = '#047272'
const finishes = {
  [rubber]: 'rubber',
  [frame]: 'graphite',
  [steel]: 'brushed',
  [dark]: 'rubber',
} as const

// Closed, bevelled profiles let the panels wrap around the wheel wells.
function panel(
  s: Shapes,
  outline: [number, number][],
  depth: number,
  color: string,
  bevel = 0.025,
) {
  const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)))
  const shell = new T.ExtrudeGeometry(shape, {
    depth,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  })
  shell.translate(0, 0, -depth / 2)
  return s.piece(shell, 0, 0, 0, color)
}

const wheelRadius = 0.565
function rollingStock(parent: T.Group) {
  const s = new Shapes()
  // Local +Z points out of the hub. Share the baked assembly across all four corners.
  const axle = (r: number, depth: number, z: number, c: string) =>
    s.cylinder(0, 0, z, r, depth, c, r, 28).rotateX(Math.PI / 2)
  axle(0.54, 0.44, 0, rubber)
  for (const z of [-0.16, 0.16]) s.piece(new T.TorusGeometry(0.44, 0.1, 8, 32), 0, 0, z, rubber)
  for (let j = 0; j < 24; j++) {
    const a = (j * Math.PI) / 12
    for (const dir of sides) {
      const tread = s.box(
        Math.sin(a) * 0.535,
        Math.cos(a) * 0.535,
        dir * 0.105,
        0.107,
        0.06,
        0.21,
        rubber,
      )
      tread.rotation.z = -a
      tread.rotateY(dir * 0.21)
    }
  }
  axle(0.383, 0.05, 0.226, steel)
  axle(0.338, 0.055, 0.236, dark)
  s.piece(new T.TorusGeometry(0.36, 0.022, 6, 32), 0, 0, 0.26, amber)
  for (let n = 0; n < 6; n++) {
    const a = (n * Math.PI) / 3
    s.box(0.225 * Math.cos(a), 0.225 * Math.sin(a), 0.266, 0.22, 0.085, 0.055, frame).rotation.z =
      a + 0.29
    s.cylinder(
      0.153 * Math.cos(a),
      0.153 * Math.sin(a),
      0.299,
      0.023,
      0.034,
      steel,
      0.023,
      6,
    ).rotation.x = Math.PI / 2
  }
  axle(0.192, 0.055, 0.268, frame)
  axle(0.129, 0.05, 0.296, amber)
  axle(0.078, 0.055, 0.301, dark)
  const hub = s.pbr(parent, finishes)
  const wheels: { wheel: typeof hub; x: number }[] = []
  for (const x of sides)
    for (const z of sides) {
      const wheel = wheels.length > 0 ? hub.clone() : hub
      wheel.position.set(x * 1.17, wheelRadius, z * 1.15)
      wheel.rotation.y = (x * Math.PI) / 2
      parent.add(wheel)
      wheels.push({ wheel, x })
    }
  return (distance: number) => {
    for (const { wheel, x } of wheels) wheel.rotation.z = (-x * distance) / wheelRadius
  }
}

function chassis(parent: T.Group) {
  const s = new Shapes(),
    running = new Shapes(),
    status = new Shapes()
  s.box(0, 0.58, 0, 1.84, 0.65, 3.54, frame, 0.14)
  s.box(0, 0.86, 0, 1.94, 0.5, 3.53, amber, 0.12)
  s.box(0, 1.035, 0, 1.68, 0.18, 3.35, trim, 0.08)
  s.box(0, 1.12, 0, 1.62, 0.11, 3.12, amber, 0.05)
  for (const x of sides) {
    // Bridge between the two wheel arches with a recessed illuminated step.
    s.box(x * 1.06, 0.72, 0, 0.37, 0.74, 1.05, teal, 0.09)
    s.box(x * 1.246, 0.72, 0, 0.06, 0.37, 0.87, frame, 0.028)
    s.box(x * 1.21, 0.38, 0, 0.31, 0.12, 1, steel, 0.042)
    for (let n = -2; n <= 2; n++)
      status.box(x * 1.286, 0.72, n * 0.15, 0.02, 0.18, 0.073, '#ffffff').rotation.x = -0.35
    for (const z of sides) {
      const arch = panel(
        s,
        [
          [-0.74, 0.64],
          [-0.54, 1.03],
          [-0.29, 1.22],
          [0.35, 1.22],
          [0.64, 1.01],
          [0.68, 0.7],
          [0.58, 0.81],
          [0.41, 1.02],
          [0.22, 1.13],
          [-0.25, 1.13],
          [-0.49, 0.95],
          [-0.67, 0.59],
        ],
        0.68,
        enamel,
        0.024,
      )
      arch.rotation.y = (-z * Math.PI) / 2
      arch.position.set(x * 1.115, 0, z * 1.15)
      s.box(x * 1.07, 1.248, z * 1.21, 0.24, 0.021, 0.625, amber)
      s.box(x * 1.27, 1.248, z * 1.21, 0.047, 0.021, 0.625, frame)
      s.box(x * 0.865, 1.073, z * 1.2, 0.2, 0.2, 0.682, frame, 0.05)
      s.box(x * 1.02, 0.83, z * 1.75, 0.59, 0.47, 0.22, frame, 0.073)
      s.box(x * 1.02, 0.822, z * 1.863, 0.51, 0.34, 0.1, dark, 0.045)
      // The white running lights lead toward the next gate, red faces the escort.
      const color = z < 0 ? '#abffff' : '#ff343c'
      for (let n = 0; n < 2; n++)
        running.box(
          x * 1.026,
          0.77 + n * 0.119,
          z * 1.921,
          0.405,
          0.058,
          0.02,
          color,
          0.009,
        ).rotation.z = x * 0.12
      s.box(x * 1.024, 0.54, z * 1.806, 0.68, 0.15, 0.21, enamel, 0.046)
      s.box(x * 0.54, 0.355, z * 1.84, 0.225, 0.18, 0.167, trim, 0.038)
      s.box(x * 0.54, 0.354, z * 1.935, 0.13, 0.065, 0.021, dark)
      for (let j = 0; j < 3; j++)
        s.box(
          x * (0.32 + j * 0.12),
          1.168,
          z * 1.406,
          0.064,
          0.028,
          0.291,
          frame,
          0.01,
        ).rotation.y = x * z * 0.33
    }
  }
  for (const z of sides) {
    const nose = panel(
      s,
      [
        [-0.81, 0.95],
        [-0.67, 1.12],
        [0.67, 1.12],
        [0.81, 0.95],
        [0.65, 0.54],
        [-0.65, 0.54],
      ],
      0.24,
      amber,
      0.045,
    )
    nose.position.z = z * 1.74
    const grille = panel(
      s,
      [
        [-0.62, 0.85],
        [-0.5, 0.65],
        [0.5, 0.65],
        [0.62, 0.85],
        [0.57, 0.91],
        [-0.57, 0.91],
      ],
      0.055,
      dark,
      0.017,
    )
    grille.position.z = z * 1.909
    for (const x of sides) {
      for (let n = 0; n < 2; n++)
        s.box(0.38 * x, 0.74 + n * 0.083, z * 1.961, 0.3 + n * 0.069, 0.022, 0.028, steel)
      s.box(x * 0.638, 0.767, z * 1.92, 0.051, 0.248, 0.032, enamel).rotation.z = -x * 0.44
    }
    s.box(0, 0.507, z * 1.8, 1.75, 0.156, 0.239, steel, 0.042)
    s.box(0, 0.423, z * 1.826, 0.73, 0.21, 0.19, frame, 0.04)
    for (let n = -2; n <= 2; n++) s.box(n * 0.13, 0.421, z * 1.925, 0.048, 0.1, 0.02, dark)
    // Hexagonal sun seal, repeated at both ends.
    for (const [r, offset, c] of [
      [0.232, 1.956, enamel],
      [0.196, 1.987, teal],
      [0.112, 2.012, amber],
    ] as const)
      s.cylinder(0, 0.799, z * offset, r, 0.048, c, r, 6).rotation.x = Math.PI / 2
    running.cylinder(0, 0.799, z * 2.045, 0.069, 0.02, '#fff6a4', 0.069, 12).rotation.x =
      Math.PI / 2
  }
  s.pbr(parent, finishes)
  running.lights(parent)
  return status.lights(parent)
}

// A reflective edge keeps the clear chamber readable against the busy market.
function canopy() {
  const material = new T.MeshPhongMaterial({
    transparent: true,
    depthWrite: false,
    shininess: 80,
    specular: 0x9fffff,
  })
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 viewDir = normalize(vViewPosition);
      vec3 sky = reflect(-viewDir, normal);
      float rim = pow(1.0 - clamp(dot(viewDir,normal), 0.0, 1.0), 2.4);
      float stripe = smoothstep(.3,.34,sky.y) * (1.-smoothstep(.65,.69,sky.y));
      float sheen = stripe * smoothstep(.25,.95,sky.x);
      outgoingLight = mix(vec3(.015,.22,.33),vec3(.29,.98,1.),rim)
                    + vec3(.52,.77,.85)*sheen + reflectedLight.directSpecular;
      diffuseColor.a = .21 + .64 * rim + .4 * sheen;
      #include <opaque_fragment>
    `,
    )
  }
  const dome = new T.Mesh(new T.SphereGeometry(1.05, 48, 32), material)
  dome.position.y = 2.04
  return dome
}

function chamber(parent: T.Group) {
  const s = new Shapes(),
    status = new Shapes()
  for (const [y, r, h, c] of [
    [1.126, 1.103, 0.154, frame],
    [1.217, 1.044, 0.055, steel],
    [1.317, 1.02, 0.138, frame],
    [1.408, 0.938, 0.05, teal],
    [2.978, 0.559, 0.086, frame],
    [3.047, 0.505, 0.064, steel],
    [3.123, 0.429, 0.094, amber],
    [3.177, 0.289, 0.05, dark],
  ] as const)
    s.cylinder(0, y, 0, r, h, c, r, 32)
  status.cylinder(0, 1.322, 0, 1.026, 0.065, '#fff', 1.026, 40)
  status.cylinder(0, 3.206, 0, 0.234, 0.038, '#fff', 0.234, 24)
  // Split yokes carry the lid while keeping both approaches clear.
  for (const side of sides) {
    const rail = s.piece(new T.TorusGeometry(1.071, 0.05, 8, 48, Math.PI + 0.98), 0, 2.04, 0, frame)
    rail.rotation.y = side * 0.37
    rail.rotateZ(-0.49)
    for (const dir of sides) {
      const mount = panel(
        s,
        [
          [-0.124, -0.23],
          [-0.11, 0.18],
          [-0.044, 0.3],
          [0.051, 0.28],
          [0.146, -0.2],
        ],
        0.172,
        enamel,
      )
      mount.position.set(side * 0.946, 1.56, dir * 0.389)
      mount.rotation.z = -side * 0.21
      s.cylinder(side * 1.04, 1.665, dir * 0.392, 0.076, 0.126, steel, 0.076, 8).rotation.z =
        Math.PI / 2
      s.cylinder(side * 1.105, 1.665, dir * 0.392, 0.047, 0.025, dark, 0.047, 6).rotation.z =
        Math.PI / 2
    }
    s.box(side * 1.049, 1.181, 0, 0.302, 0.48, 1.097, amber, 0.084)
    s.box(side * 1.201, 1.214, 0, 0.027, 0.228, 0.698, trim, 0.014)
    for (let i = -1; i <= 1; i++)
      s.box(side * 1.225, 1.212, 0.177 * i, 0.04, 0.183, 0.075, enamel).rotation.x = -0.38
  }
  s.cylinder(0, 1.444, 0, 0.732, 0.052, dark, 0.759, 32)
  status.piece(new T.TorusGeometry(0.581, 0.028, 6, 40), 0, 1.478, 0, '#fff').rotation.x =
    Math.PI / 2
  s.pbr(parent, finishes)
  parent.add(canopy())
  return status.lights(parent)
}

export function sunseed(parent: T.Group) {
  const seed = new T.Group(),
    s = new Shapes(),
    light = new Shapes()
  // Floating amber kernel with a faceted shell and luminous seams.
  s.cylinder(0, -0.23, 0, 0.5, 0.42, '#f97507', 0.24, 10)
  s.cylinder(0, 0.156, 0, 0.26, 0.352, '#ffc125', 0.5, 10)
  s.cylinder(0, 0.37, 0, 0.072, 0.118, '#ffce38', 0.26, 10)
  light.cylinder(0, -0.019, 0, 0.505, 0.046, '#fff3ac', 0.505, 10)
  light.cylinder(0, -0.47, 0, 0.249, 0.085, '#ffce51', 0.062, 10)
  for (let n = 0; n < 10; n++) {
    const a = (n * Math.PI) / 5
    for (const [y, r, h, tilt] of [
      [-0.23, 0.37, 0.5, 0.55],
      [0.156, 0.38, 0.425, -0.592],
    ] as const) {
      const rib = light.box(
        Math.sin(a) * r,
        y,
        Math.cos(a) * r,
        0.036,
        h,
        0.034,
        n % 2 ? '#ffcf33' : '#fff7b2',
      )
      rib.rotation.y = a
      rib.rotateX(tilt)
    }
  }
  const kernel = s.finish(seed, true)
  kernel.material.emissive.set('#ff8100')
  for (const x of sides) {
    const leaf = s.ball(x * 0.265, 0.528, 0, 0.343, 0.14, 0.187, '#71de28', 12)
    leaf.rotation.z = x * 0.46
    s.ball(x * 0.265, 0.607, 0, 0.283, 0.052, 0.141, '#c7ff49', 10).rotation.z = x * 0.46
  }
  const sprout = s.finish(seed, true)
  sprout.material.emissive.set('#50a405')
  for (let j = 0; j < 13; j++) {
    const a = 2.4 * j,
      r = 0.638 + (j % 3) * 0.073
    light.ball(
      Math.sin(a) * r,
      0.34 * Math.sin(1.83 * j),
      Math.cos(a) * r,
      0.016,
      0.034,
      0.016,
      '#fff5b0',
      6,
    )
  }
  light.lights(seed)
  parent.add(seed)
  return seed
}

function shadow(parent: T.Group) {
  const c = paint(128)
  const fade = c.createRadialGradient(64, 64, 16, 64, 64, 64)
  fade.addColorStop(0, '#0a1429de')
  fade.addColorStop(0.65, '#09162d92')
  fade.addColorStop(1, '#0b132800')
  c.fillStyle = fade
  c.fillRect(0, 0, 128, 128)
  const shade = new T.Mesh(
    new T.PlaneGeometry(4.5, 5.55),
    new T.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false }),
  )
  shade.rotation.x = -Math.PI / 2
  shade.position.y = 0.07
  parent.add(shade)
}

export function hauler(tram: T.Group) {
  shadow(tram)
  const body = new T.Group()
  tram.add(body)
  const roll = rollingStock(tram),
    steps = chassis(body),
    bezel = chamber(body),
    seed = sunseed(body)
  return (time: number, distance: number, signal: string) => {
    roll(distance)
    body.position.y = 0.012 * Math.sin(5.1 * distance)
    seed.position.y = 2.088 + 0.052 * Math.sin(2.4 * time)
    seed.rotation.y = 0.72 * Math.sin(time * 1.16)
    steps.material.color.set(signal)
    bezel.material.color.set(signal)
  }
}
