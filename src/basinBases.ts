import { alloy, cladBase } from './alloy'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Block } from './arena'
import { Plating } from './plating'
import { Shapes } from './shapes'
import { paint, paw, texture } from './surface'

const frame = '#222938',
  gasket = '#111c27',
  titanium = '#859298',
  ceramic = '#d7dfdc',
  deck = '#505967',
  gold = '#ffb733'

const south = { paint: '#c02231', trim: '#ff493b', beacon: '#ff684e', number: '01' }
const north = { paint: '#1551bf', trim: '#2088ff', beacon: '#5fdfff', number: '02' }
type Team = typeof south

// One stencil sheet per team. The numbers are high enough to read over parked vehicles.
function numberSheet(team: Team) {
  const c = paint(512)
  c.fillStyle = '#fff8dd'
  c.font = 'italic 900 364px sans-serif'
  c.textAlign = 'center'
  c.fillText(team.number, 242, 363, 451)
  c.fillRect(22, 400, 304, 13)
  for (let i = 0; i < 5; i++) c.fillRect(348 + i * 24, 400, 15, 13)
  return texture(c)
}

function pennants(scene: T.Scene, flags: T.PlaneGeometry[], team: Team) {
  const c = paint(512, 320)
  c.fillStyle = team.paint
  c.fillRect(0, 0, 512, 320)
  c.fillStyle = team.trim
  c.beginPath()
  c.moveTo(290, 0)
  c.lineTo(512, 0)
  c.lineTo(512, 320)
  c.lineTo(114, 320)
  c.fill()
  c.fillStyle = '#fcf2d8'
  c.fillRect(0, 14, 512, 7)
  c.fillRect(0, 299, 512, 7)
  c.save()
  c.translate(227, 151)
  c.scale(115, 115)
  paw(c, '#fff8dd')
  c.restore()
  const material = new T.MeshPhongMaterial({
    map: texture(c),
    side: T.DoubleSide,
    shininess: 5,
  })
  // Wave amplitude vanishes along the stitched edge. Both pennants at each end
  // share a single cloth mesh and sample a slightly different phase of the gust.
  material.onBeforeCompile = (shader) => {
    shader.uniforms['wind'] = {
      get value() {
        return performance.now() * 0.0045
      },
    }
    shader.vertexShader =
      'uniform float wind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float gust = wind - uv.x*7.5 + position.x*.35 + position.z*.07;
      transformed.z += uv.x*(.24*sin(gust)+.13*sin(1.7*gust+uv.y*.64));
      transformed.y += uv.x*(.09*cos(gust)+.05*sin(gust*2.7));
      `,
      )
  }
  scene.add(new T.Mesh(mergeGeometries(flags), material))
}

function stair(s: Plating, light: Shapes, b: Block, team: Team) {
  const side = Math.sign(b.z)
  s.box(b.x, b.h * 0.5 - 0.035, b.z, b.w, b.h + 0.07, b.d, frame)
  s.box(b.x, b.h - 0.037, b.z, b.w - 0.05, 0.074, b.d - 0.018, deck)
  s.box(b.x, b.h - 0.032, b.z + side * (b.d * 0.5 - 0.031), b.w - 0.12, 0.063, 0.06, titanium)
  for (const k of [-1, 1]) {
    s.box(b.x + k * (b.w * 0.5 - 0.19), b.h - 0.014, b.z, 0.27, 0.034, b.d - 0.022, team.paint)
    light.box(
      b.x + k * (b.w * 0.5 - 0.19),
      b.h - 0.062,
      b.z + side * (b.d * 0.5 + 0.003),
      0.2,
      0.056,
      0.01,
      team.beacon,
    )
  }
}

function wing(
  s: Plating,
  light: Shapes,
  stencil: T.PlaneGeometry[],
  flags: T.PlaneGeometry[],
  b: Block,
  team: Team,
) {
  const { x, z, h } = b
  const side = Math.sign(z),
    inward = -Math.sign(x)
  const w = b.w * 0.5,
    d = b.d * 0.5
  const inner = x + inward * w,
    front = z + side * d
  // Recesses in the facade leave room for cladding, air intakes and folded
  // corner gussets inside the collision volume.
  s.plate(
    x,
    0,
    z,
    frame,
    [
      [-0.3, w - 0.08, d - 0.08],
      [0.43, w - 0.02, d - 0.02],
      [1.04, w - 0.29, d - 0.29],
      [h - 1.11, w - 0.29, d - 0.29],
      [h - 0.72, w - 0.06, d - 0.06],
    ],
    0.095,
  )
  s.plate(
    x,
    0,
    z,
    team.paint,
    [
      [0.94, w - 0.23, d - 0.23],
      [1.23, w - 0.17, d - 0.17],
      [h - 1.16, w - 0.17, d - 0.17],
      [h - 0.84, w - 0.22, d - 0.22],
    ],
    0.094,
  )
  s.plate(
    x,
    0,
    z,
    ceramic,
    [
      [h - 0.89, w - 0.16, d - 0.16],
      [h - 0.63, w, d],
      [h - 0.24, w, d],
      [h - 0.14, w - 0.1, d - 0.1],
    ],
    0.072,
  )
  s.plate(
    x,
    0,
    z,
    gasket,
    [
      [h - 0.15, w - 0.1, d - 0.1],
      [h - 0.05, w - 0.06, d - 0.06],
    ],
    0.072,
  )
  s.plate(
    x,
    0,
    z,
    titanium,
    [
      [h - 0.06, w - 0.09, d - 0.09],
      [h, w - 0.09, d - 0.09],
    ],
    0.072,
  )

  for (const end of [-1, 1]) {
    const face = z + end * d
    // Structural feet and the contrasting edge lights under the parapet.
    s.box(x, h - 0.63, face - end * 0.042, b.w - 0.92, 0.21, 0.091, frame)
    light.box(x, h - 0.612, face - end * 0.006, b.w - 1.2, 0.067, 0.028, team.beacon)
    for (const k of [-1, 1]) {
      const pillar = x + k * (w - 0.92)
      s.plate(
        pillar,
        0,
        face - end * 0.47,
        team.trim,
        [
          [0.04, 0.81, 0.42],
          [0.79, 0.746, 0.48],
          [1.25, 0.515, 0.41],
          [h - 1.29, 0.515, 0.41],
          [h - 0.8, 0.75, 0.45],
        ],
        0.17,
      )
      if (end === side && k === inward) {
        // The large valley-facing numbers are invisible from the spawn point.
        // Repeat them on the cheek beside each stair to mark the home end.
        const cheek = pillar - k * 0.26
        s.box(cheek, 2.31, face - end * 0.068, 1.69, 2.7, 0.185, team.paint, 0.068)
        stencil.push(
          new T.PlaneGeometry(1.48, 1.59)
            .rotateY(end > 0 ? 0 : Math.PI)
            .translate(cheek, 2.46, face + end * 0.041),
        )
        for (const y of [1.31, 3.43]) {
          s.box(cheek, y, face + end * 0.03, 1.57, 0.21, 0.036, frame)
          light.box(cheek, y, face + end * 0.054, 1.39, 0.083, 0.016, team.beacon)
        }
      } else {
        s.box(pillar, 2.29, face - end * 0.071, 0.83, 2.69, 0.13, team.paint, 0.039)
        s.box(pillar, 2.29, face - end * 0.019, 0.14, 2.1, 0.048, frame)
        light.box(pillar, 2.41, face + end * 0.015, 0.056, 1.58, 0.015, team.beacon)
      }
      s.box(pillar, 0.56, face - end * 0.062, 1.37, 0.35, 0.17, frame, 0.06)
      for (const pin of [-1, 1])
        s.cylinder(
          pillar + pin * 0.48,
          0.56,
          face + end * 0.023,
          0.068,
          0.025,
          titanium,
          0.068,
          6,
        ).rotation.x = Math.PI / 2
    }
    // Leave the rear stair head flush, with no lip or guardrail.
    if (end === side) continue
    for (const k of [-1, 1]) {
      s.box(x + k * 2.16, 2.36, face - end * 0.15, 1.12, 2.33, 0.16, gasket, 0.069)
      for (let j = 0; j < 8; j++)
        s.box(
          x + k * 2.16,
          1.49 + j * 0.25,
          face - end * 0.096,
          0.913,
          0.106,
          0.109,
          deck,
        ).rotation.x = 0.31 * end
    }
    s.box(x, 2.39, face - end * 0.156, 2.89, 2.58, 0.105, team.trim, 0.046)
    stencil.push(
      new T.PlaneGeometry(2.44, 2.44)
        .rotateY(end > 0 ? 0 : Math.PI)
        .translate(x, 2.39, face - end * 0.09),
    )
  }

  for (const k of [-1, 1]) {
    const wall = x + k * w
    s.box(wall - k * 0.065, h - 0.48, z, 0.114, 0.34, b.d - 1, team.paint)
    light.box(wall - k * 0.004, h - 0.47, z, 0.026, 0.076, b.d - 1.35, team.beacon)
    for (const end of [-1, 1]) {
      const pos = z + end * (d - 1.02)
      s.box(wall - k * 0.133, 2.31, pos, 0.263, 3.15, 1.22, team.trim, 0.06)
      s.box(wall - k * 0.064, 2.35, pos, 0.154, 2.73, 0.694, team.paint)
      for (let j = 0; j < 3; j++)
        s.box(wall + k * 0.024, 1.55 + j * 0.22, pos, 0.033, 0.098, 0.58, ceramic).rotation.x =
          0.25 * k
      s.box(wall - k * 0.088, 1.97, z + end * 2.98, 0.166, 2.52, 1.77, frame, 0.048)
      for (let j = 0; j < 7; j++)
        s.box(
          wall - k * 0.037,
          1.16 + j * 0.254,
          z + end * 2.98,
          0.136,
          0.105,
          1.5,
          deck,
        ).rotation.z = 0.39 * k
    }
    s.box(wall - k * 0.127, 2.23, z, 0.162, 2.87, 3.61, team.paint)
    stencil.push(
      new T.PlaneGeometry(2.69, 2.69)
        .rotateY((k * Math.PI) / 2)
        .translate(wall - k * 0.038, 2.24, z),
    )
    for (let i = 0; i < 9; i++)
      s.box(
        wall - k * 0.146,
        0.596,
        z - 3.85 + i * 0.96,
        0.157,
        0.407,
        0.896,
        i === 0 || i === 8 ? gold : deck,
      )
  }

  // Stagger the plate grooves away from the floor height to avoid shimmer
  // when looking across a rooftop from the far ridge.
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 6; j++) {
      const width = (b.w - 1.02) / 4,
        depth = (b.d - 1.02) / 6
      s.box(
        x + (i - 1.5) * width,
        h - 0.012,
        z + (j - 2.5) * depth,
        width - 0.029,
        0.038,
        depth - 0.029,
        (i + j) % 3 ? deck : '#545f6a',
      )
    }
  for (const k of [-1, 1]) {
    s.box(x + k * (w - 0.35), h - 0.004, z, 0.225, 0.031, b.d - 1.51, team.trim)
    s.box(x + k * 1.73, h - 0.006, z, 0.091, 0.04, b.d - 0.91, ceramic)
    for (let j = 0; j < 12; j++)
      s.box(
        x + k * (w - 0.82),
        h - 0.01,
        z - 4.9 + j * 0.898,
        0.34,
        0.047,
        0.107,
        gold,
      ).rotation.y = -0.48 * k
  }
  // Slim pennant masts at the inside corners, clear of the stair entrance.
  const mastX = inner - inward * 0.42,
    mastZ = front - side * 0.72
  s.cylinder(mastX, h + 0.13, mastZ, 0.178, 0.26, frame, 0.24, 8)
  s.cylinder(mastX, h + 2.65, mastZ, 0.051, 5.3, frame, 0.077, 10)
  s.cylinder(mastX, h + 5.33, mastZ, 0.081, 0.19, team.trim, 0.105, 8)
  light.ball(mastX, h + 5.46, mastZ, 0.084, 0.085, 0.084, team.beacon, 8)
  const flag = new T.PlaneGeometry(3.43, 2.07, 24, 6)
  const points = flag.attributes['position']
  for (let i = 0; i < points.count; i++) {
    const u = flag.attributes['uv'].getX(i)
    points.setXYZ(i, points.getX(i) + 1.772, points.getY(i) - 0.51 * u * u, Math.sin(7 * u) * 0.221)
  }
  flag.computeVertexNormals()
  flag.rotateY(inward < 0 ? 0 : Math.PI)
  flag.translate(mastX, h + 4.16, mastZ)
  flags.push(flag)
}

export function basinBases(scene: T.Scene, blocks: Block[], radius: number): void {
  const metal = alloy()
  for (const side of [-1, 1]) {
    const s = new Plating(1, {
        [frame]: 'graphite',
        [gasket]: 'rubber',
        [titanium]: 'brushed',
        [deck]: 'brushed',
      }),
      lights = new Shapes()
    const team = side > 0 ? south : north
    const numbers: T.PlaneGeometry[] = [],
      flags: T.PlaneGeometry[] = []
    for (const block of blocks) {
      if (Math.sign(block.z) !== side) continue
      if (block.kind === 'step') stair(s, lights, block, team)
      if (block.kind === 'base') wing(s, lights, numbers, flags, block, team)
    }
    if (flags.length === 0) continue
    const center = side * (radius - 18)
    for (const k of [-1, 1]) {
      s.box(k * 3.86, 0.014, center, 0.114, 0.022, 10.65, ceramic)
      for (const end of [-1, 1])
        for (let n = 0; n < 3; n++) {
          const along = side * (end * 4.05 + n * 0.66)
          s.box(k * 2.55, 0.016, center + along, 0.152, 0.025, 1.18, team.trim).rotation.y =
            -side * k * 0.92
        }
    }
    cladBase(s.armor(scene), metal)
    lights.lights(scene)
    const marks = new T.Mesh(
      mergeGeometries(numbers),
      new T.MeshPhongMaterial({ map: numberSheet(team), alphaTest: 0.45, shininess: 8 }),
    )
    marks.receiveShadow = true
    scene.add(marks)
    pennants(scene, flags, team)
  }
}
