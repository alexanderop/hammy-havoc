import * as T from 'three'
import { Shapes } from '../../shapes'
import { paint, texture } from '../../surface'
import { blue, both, coral, gold, ivory, marine, skyBlue, team } from './deck'
import { pool } from './definition'

export function clubSign(
  scene: T.Scene,
  x: number,
  y: number,
  z: number,
  yaw: number,
  side: number,
) {
  const c = paint(1024, 256)
  c.fillStyle = marine
  c.fillRect(0, 0, 1024, 256)
  c.fillStyle = team(side)
  c.fillRect(0, 8, 1024, 240)
  c.fillStyle = marine
  c.fillRect(0, 18, 1024, 220)
  c.fillStyle = gold
  c.beginPath()
  c.arc(143, 123, 76, Math.PI, 2 * Math.PI)
  c.fill()
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = i === 1 ? 'white' : skyBlue
    c.lineWidth = 14
    c.beginPath()
    c.moveTo(40, 146 + i * 25)
    for (let j = 0; j < 3; j++)
      c.bezierCurveTo(
        64 + 68 * j,
        116 + i * 25,
        84 + 68 * j,
        176 + i * 25,
        108 + 68 * j,
        146 + i * 25,
      )
    c.stroke()
  }
  c.font = 'italic 1000 126px sans-serif'
  c.fillStyle = 'white'
  c.fillText('SPLASH', 280, 151, 477)
  c.fillStyle = gold
  c.fillText('CLUB', 771, 151, 218)
  c.font = '900 41px sans-serif'
  c.fillStyle = side > 0 ? '#ff9586' : '#72dcff'
  c.fillText(
    side > 0 ? '0 1    /    C O R A L    D E C K' : '0 2    /    A Z U R E    D E C K',
    315,
    208,
    624,
  )
  const panel = new T.Mesh(
    new T.PlaneGeometry(10.4, 2.6),
    new T.MeshBasicMaterial({ map: texture(c) }),
  )
  panel.position.set(x, y, z)
  panel.rotation.y = yaw
  scene.add(panel)
}

function parasol(s: Shapes, x: number, z: number, y: number, color: string) {
  s.cylinder(x, y / 2, z, 0.085, y, ivory)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    const stripe = i % 2 ? ivory : color
    const roof = new T.CylinderGeometry(0.035, 2.65, 0.91, 1, 1, true, a, Math.PI / 6)
    // Show the underside too when looking up from the deck.
    s.piece(roof, x, y, z, stripe)
    s.piece(roof.clone().scale(-1, 1, 1), x, y, z, i % 2 ? color : ivory)
    const mid = a + Math.PI / 12
    s.box(
      x + 2.55 * Math.sin(mid),
      y - 0.57,
      z + 2.55 * Math.cos(mid),
      1.37,
      0.25,
      0.07,
      stripe,
    ).rotation.y = mid
  }
  s.ball(x, y + 0.51, z, 0.15, 0.15, 0.15, ivory, 8)
}

export function lounger(s: Shapes, x: number, z: number, w: number, d: number, h: number) {
  const sign = Math.sign(z)
  for (const k of both) s.box(x + k * (w / 2 - 0.13), h * 0.46, z, 0.18, h * 0.92, d - 0.15, marine)
  for (let i = 0; i < 10; i++) {
    const color = i % 2 ? team(z) : ivory
    const u = x + w * ((i + 0.5) / 10 - 0.5)
    s.box(u, h - 0.12, z - sign * d * 0.13, w / 10, 0.24, d * 0.74, color)
    s.box(u, h + 0.25, z + sign * d * 0.36, w / 10, 0.19, d * 0.31, color).rotation.x = -sign * 0.51
  }
  parasol(s, x, z + sign * (d / 2 - 0.15), 4.8, team(z))
}

export function lifesaver(s: Shapes, x: number, y: number, z: number, yaw: number) {
  for (let i = 0; i < 8; i++) {
    const g = new T.TorusGeometry(0.61, 0.17, 7, 5, Math.PI / 4)
    g.rotateZ(((i - 0.5) * Math.PI) / 4)
    g.rotateY(yaw)
    s.piece(g, x, y, z, i % 2 ? coral : ivory)
  }
}

function palm(s: Shapes, x: number, z: number, h: number) {
  for (let i = 0; i < 12; i++)
    s.cylinder(
      x + 0.65 * (i / 12) ** 2,
      (h * (i + 0.5)) / 12,
      z,
      0.36 - i * 0.012,
      h / 11.9,
      i % 2 ? '#965235' : '#ad7343',
      0.44 - i * 0.014,
      8,
    )
  for (let i = 0; i < 11; i++) {
    const a = 2.4 * i
    const length = i < 6 ? 6.3 : 4.7
    const tilt = i < 6 ? 0.05 : 0.44
    const points = []
    for (let k = 0; k <= 9; k++) {
      const u = k / 9,
        distance = u * length,
        rise = distance * tilt + 1.6 * Math.sin(u * Math.PI) - 1.4 * u * u
      const width = (0.12 + Math.sin(Math.PI * u) ** 0.7) * (k % 2 ? 0.82 : 1)
      for (const edge of [-1, 0, 1])
        points.push(distance, rise - Math.abs(edge) * width * 0.59, width * edge)
    }
    const indices = []
    for (let k = 0; k < 9; k++)
      for (let j = 0; j < 2; j++) {
        const a = k * 3 + j
        indices.push(a, a + 1, a + 3, a + 3, a + 1, a + 4)
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    g.rotateY(a)
    s.piece(g, x + 0.65, h, z, i % 2 ? '#348c4b' : '#6bad3f')
  }
}

export function holiday(scene: T.Scene, s: Shapes, r: number, d: number) {
  const leaves = new Shapes(),
    flags = new Shapes(),
    ropes = new Shapes()
  for (const sign of both) {
    for (const [x, z, height] of [
      [r + 3, 6, 14],
      [r + 4, -13, 12],
      [r + 3, -17, 16],
      [r - 6, d + 2, 14],
      [-r + 8, d + 3, 13],
      [-r + 11, d + 3, 11],
    ])
      palm(leaves, x * sign, z * sign, height)
    // The string sags between the high end posts, well above the swim lanes.
    const z = sign * (pool.z - 0.38)
    const count = Math.ceil(r * 1.35)
    for (let i = 0; i < count; i++) {
      const x = r * ((2 * i) / count - 1),
        next = x + (2 * r) / count
      const y = 8.6 + 2.7 * (x / r) ** 2,
        dy = 2.7 * ((next / r) ** 2 - (x / r) ** 2)
      s.box(
        (x + next) / 2,
        y + dy / 2,
        z,
        Math.hypot(next - x, dy) + 0.01,
        0.04,
        0.04,
        marine,
      ).rotation.z = Math.atan2(dy, next - x)
      const g = new T.CylinderGeometry(0.55, 0.01, 0.99, 3, 1, false, Math.PI / 2)
      g.scale(1, 1, 0.08)
      flags.piece(
        g,
        (x + next) / 2,
        y + dy / 2 - 0.48,
        z,
        [gold, ivory, coral, skyBlue, blue][i % 5],
      )
    }
    for (const x of both) s.cylinder(x * r, 8.5, z, 0.084, 6.1, marine)
    // Two ladders and the paired lane ropes use low-profile deck fittings.
    for (const offset of both) {
      const x = sign * (pool.x - 0.25),
        z = sign * 2 + offset * 0.57
      const arc = new T.TorusGeometry(0.78, 0.073, 7, 14, Math.PI)
      s.piece(arc, x, 0.79, z, '#d7f0ff')
      for (const k of both) s.cylinder(x + k * 0.78, 0.395, z, 0.073, 0.79, '#bed1de')
    }
    for (let i = 0; i < 48; i++) {
      const z = pool.z * (i / 24 - 1) + pool.z / 48
      ropes.cylinder(
        sign * 6,
        0.075,
        z,
        0.118,
        0.52,
        i % 2 ? ivory : Math.abs(z) > 9 ? coral : gold,
        0.118,
        8,
      ).rotation.x = Math.PI / 2
    }
  }
  const palms = leaves.finish(scene)
  palms.material.side = T.DoubleSide
  palms.castShadow = false
  const pennants = flags.finish(scene)
  pennants.material.side = T.DoubleSide
  const breeze = { value: 0 }
  const buoys = ropes.finish(scene, true)
  buoys.material.onBeforeCompile = (shader) => {
    shader.uniforms['poolWind'] = breeze
    shader.vertexShader =
      'uniform float poolWind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
 #include <begin_vertex>
 transformed.y+=.038*sin(position.z*1.5+poolWind*2.7)+.018*cos(position.z*4.-poolWind);
 `,
      )
  }
  for (const mesh of [palms, pennants]) {
    mesh.material.onBeforeCompile = (shader) => {
      shader.uniforms['windTime'] = breeze
      shader.vertexShader =
        'uniform float windTime;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
 #include <begin_vertex>
 transformed.z+=.25*sin(position.x*.54+windTime*1.65+position.z)*smoothstep(6.,11.,position.y);
 `,
        )
    }
  }
  return (time: number) => {
    breeze.value = time
  }
}
