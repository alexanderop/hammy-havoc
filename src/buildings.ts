import * as T from 'three'
import { Shapes } from './shapes'
import { paint, paw, texture } from './surface'
import type { Block } from './arena'

// Successive rings in the profile give roofs, cliff bands and podiums angled edges.
export function tier(
  s: Shapes,
  x: number,
  z: number,
  w: number,
  d: number,
  cut: number,
  color: string,
  profile: [height: number, inset: number][],
  irregular = 0,
) {
  const vertices: number[] = []
  const a = w / 2,
    b = d / 2
  for (const [y, inset] of profile) {
    const u = a - inset,
      v = b - inset,
      k = Math.min(cut, u * 0.8, v * 0.8)
    const ring = [
      [-u + k, v],
      [u - k, v],
      [u, v - k],
      [u, -v + k],
      [u - k, -v],
      [-u + k, -v],
      [-u, -v + k],
      [-u, v - k],
    ]
    ring.forEach(([px, pz], i) => vertices.push(px, y + Math.sin(i * 28 + x * z) * irregular, pz))
  }
  const faces: number[] = []
  for (let i = 8; i < vertices.length / 3; i++) {
    const j = i % 8 === 7 ? i - 7 : i + 1
    faces.push(i - 8, j - 8, i, i, j - 8, j)
  }
  const top = vertices.length / 3 - 8
  for (let i = 1; i < 7; i++) faces.push(top, top + i, top + i + 1)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setIndex(faces)
  const flat = g.toNonIndexed()
  flat.computeVertexNormals()
  s.piece(flat, x, 0, z, color)
}

export function panel(
  scene: T.Object3D,
  canvas: CanvasRenderingContext2D | T.CanvasTexture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  angle: number,
) {
  const sign = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: canvas instanceof T.CanvasTexture ? canvas : texture(canvas) }),
  )
  sign.position.set(x, y, z)
  sign.rotation.y = angle
  scene.add(sign)
  return sign
}

function badge(accent: string, id: string) {
  const c = paint(256)
  c.fillStyle = accent
  c.fillRect(0, 0, 256, 256)
  c.fillStyle = '#fffbec'
  c.font = 'italic 1000 135px sans-serif'
  c.textAlign = 'center'
  c.fillText(id, 121, 181, 212)
  for (let j = 0; j < 3; j++) {
    c.fillRect(30 + j * 22, 24, 16, 7)
    c.fillRect(166 + j * 22, 226, 16, 7)
  }
  return c
}

function screen(color: string) {
  const c = paint(512, 256)
  const g = c.createLinearGradient(0, 0, 440, 280)
  g.addColorStop(0, '#1c1d63')
  g.addColorStop(0.52, '#5725b6')
  g.addColorStop(1, color)
  c.fillStyle = g
  c.fillRect(0, 0, 512, 256)
  c.transform(1, 0, -0.4, 1, 0, 0)
  c.fillStyle = '#180a5066'
  for (let i = 0; i < 620; i += 42) c.fillRect(i, 0, 12, 256)
  c.resetTransform()
  c.shadowColor = color
  c.shadowBlur = 14
  c.lineWidth = 12
  c.strokeStyle = '#fffbef'
  for (const x of [70, 130, 380, 440]) {
    const d = x < 256 ? 1 : -1
    c.stroke(new Path2D(`M${x} 80 l${34 * d} 48 l${-34 * d} 48`))
  }
  c.translate(256, 135)
  c.scale(95, 95)
  paw(c, '#fffada')
  return c
}

function roof(night: boolean, desert: boolean, hue: string, id: number) {
  const c = paint(512)
  const base = night ? '#343674' : desert ? '#a95333' : '#ccdbe1'
  const shadow = night ? '#111635' : desert ? '#653239' : '#68879c'
  const white = night ? '#969bd9' : desert ? '#ffcd79' : '#ffffff'
  c.fillStyle = base
  c.fillRect(0, 0, 512, 512)
  c.strokeStyle = shadow
  c.lineWidth = 3
  for (let i = 0; i < 4; i++) {
    c.translate(512, 0)
    c.rotate(Math.PI / 2)
    c.stroke(new Path2D('M0 0 L64 64 H448 L512 0 M256 0 V64'))
    c.fillStyle = hue
    c.fillRect(94, 24, 112, 12)
    c.fillStyle = shadow
    c.fillRect(302, 22, 116, 18)
    c.fillStyle = white
    for (let j = 0; j < 11; j++) c.fillRect(308 + j * 10, 26, 4, 10)
    c.fillRect(84, 84, 64, 7)
    c.fillRect(84, 84, 7, 64)
  }
  c.translate(256, 256)
  c.beginPath()
  c.arc(0, 0, 137, 0, Math.PI * 2)
  c.strokeStyle = white
  c.lineWidth = 8
  c.setLineDash([94, 14])
  c.stroke()
  if (id % 4 < 2) {
    c.fillStyle = white
    c.font = 'italic 1000 126px sans-serif'
    c.textAlign = 'center'
    c.fillText(String(id).padStart(2, '0'), -6, 43, 186)
  } else {
    c.scale(116, 116)
    paw(c, white)
  }
  return c
}

export function buildings(
  scene: T.Scene,
  s: Shapes,
  map: number,
  blocks: Block[],
  roofTint = '#ffffff',
) {
  // Share repeated artwork within this arena, including the outer lanes.
  const signs = new Map<string, T.CanvasTexture>()
  function sign(hue: string, id: number) {
    const key = night ? hue : String(id)
    let map = signs.get(key)
    if (!map) {
      map = texture(night ? screen(hue) : badge(hue, String(id).padStart(2, '0')))
      signs.set(key, map)
    }
    return map
  }
  const neon = new Shapes()
  const night = map === 2,
    desert = map === 1
  const dark = ['#274563', '#512e3d', '#151631'][map],
    steel = ['#6388a2', '#89504c', '#474479'][map]
  for (const [index, b] of blocks.entries()) {
    const { x, z, w, d, h } = b,
      tall = h > 2.2
    const key = x * z > 0,
      hue = night ? (key ? '#16f3ff' : '#ff42bb') : desert ? '#ffbf35' : key ? '#ff8616' : '#159aa9'
    const shell = night ? '#55598e' : desert ? '#dc4e2c' : '#f9fcff'
    const light = night ? hue : desert ? '#ffdc60' : '#8dfdff'
    const layer = (start: number, end: number, color: string, inset = 0, bevel = 0.04) =>
      tier(s, x, z, w, d, tall ? 0.47 : 0.27, color, [
        [start, inset],
        [end - bevel, inset],
        [end, inset + bevel],
      ])
    if (b.kind === 'step') {
      s.box(x, (h - 0.08) * 0.5, z, w, h - 0.08, d, dark)
      s.box(x, h - 0.04, z, w, 0.08, d, night ? '#666dba' : desert ? '#c3784e' : '#d7e8ee')
      for (const side of [-1, 1]) {
        neon.box(
          x + side * (w / 2 - 0.23),
          h - 0.05,
          z + Math.sign(z) * d * 0.38,
          0.27,
          0.11,
          d * 0.27,
          hue,
        )
      }
      continue
    }
    if (b.kind === 'rock') {
      const bands = ['#994132', '#c25330', '#d86a34', '#ac432e', '#d3532b', '#ec853d', '#ffac54']
      const levels = [0, 0.18, 0.38, 0.45, 0.6, 0.77, 0.94, 1]
      bands.forEach((color, i) => {
        const bottom = levels[i] * h,
          top = levels[i + 1] * h
        const base = (i % 3) * 0.06
        tier(
          s,
          x,
          z,
          w,
          d,
          0.5,
          color,
          [
            [bottom - 0.16, base],
            [top, base + 0.04],
            [top + 0.02, base + 0.15],
          ],
          i === 6 ? 0 : 0.146,
        )
      })
      // The short ledges break up long bands of sandstone without extending the cover.
      for (let j = 0; j < 4; j++) {
        const span = j % 2 ? d : w,
          depth = j % 2 ? w : d
        const a = (Math.PI * j) / 2,
          dx = Math.sin(a),
          dz = Math.cos(a)
        for (let l = 0; l < span * 2; l++) {
          const side = (span - 1.6) * Math.sin(l * 8.6 + j + x) * 0.48
          const tall = 0.25 + 0.68 * Math.abs(Math.sin(j + l * 21))
          const t = depth / 2 - 0.055
          const m = s.piece(
            new T.DodecahedronGeometry(1),
            x + dz * side + dx * t,
            (0.2 + ((0.53 * l) % 1) * 0.52) * h,
            z - dx * side + dz * t,
            l % 2 ? '#c55732' : '#ed7835',
          )
          m.scale.set(0.32 + tall * 0.35, tall * 0.24, 0.142)
          m.rotation.set(0, a, 0.13 * Math.sin(l), 'YXZ')
        }
      }
      continue
    }
    layer(-0.04, 0.28, dark, 0, 0.085)
    if (tall) {
      layer(0.26, h - 0.42, shell, 0.09, 0.1)
      layer(0.36, 0.51, steel, 0.045)
      layer(h * 0.43, h * 0.48, dark, 0.015)
      layer(h * 0.48, h - 0.46, night ? '#272354' : desert ? '#472c40' : '#126581', 0.025)
      layer(h - 0.79, h - 0.57, night ? '#673fb7' : desert ? '#a35137' : '#38b6c8', 0.008)
      layer(h - 0.51, h - 0.29, dark, -0.045, 0.07)
      layer(h - 0.34, h - 0.1, shell, -0.055, 0.065)
    } else {
      layer(0.25, h - 0.22, shell, 0.04, 0.055)
      layer(h - 0.49, h - 0.33, hue, 0.005)
      layer(h - 0.24, h - 0.08, dark, -0.016)
    }
    layer(h - 0.11, h, night ? '#7174a9' : desert ? '#c8764c' : '#ebf3ee', 0.04)
    // Frame the landing deck, keeping the top flush with the actual collision plane.
    const inset = tall ? 0.54 : 0.32
    s.box(
      x,
      h + 0.002,
      z,
      w - inset * 2,
      0.008,
      d - inset * 2,
      night ? '#333961' : desert ? '#854442' : '#a2bdc9',
    )
    s.box(
      x,
      h + 0.009,
      z,
      w - inset * 2 - 0.12,
      0.009,
      d - inset * 2 - 0.12,
      night ? '#4b5086' : desert ? '#ae6245' : '#cbdbe2',
    )
    if (tall) {
      const plate = panel(
        scene,
        roof(night, desert, hue, index + 1),
        x,
        h + 0.019,
        z,
        w - inset * 2 - 0.12,
        d - inset * 2 - 0.12,
        0,
      )
      plate.rotation.x = -Math.PI / 2
      plate.material.color.set(roofTint)
    }
    for (let i = 0; i < 4; i++) {
      const angle = (Math.PI * i) / 2,
        dx = Math.sin(angle),
        dz = Math.cos(angle)
      const span = i % 2 ? d : w,
        depth = i % 2 ? w : d
      const u = (p: number, t = 0) => x + dz * p + dx * (depth / 2 + t)
      const v = (p: number, t = 0) => z - dx * p + dz * (depth / 2 + t)
      const part = (
        p: number,
        y: number,
        t: number,
        width: number,
        height: number,
        thick: number,
        col: string,
        batch = s,
      ) => {
        const m = batch.box(u(p, t), y, v(p, t), width, height, thick, col)
        m.rotation.y = angle
        return m
      }
      const edge = span / 2 - (tall ? 0.76 : 0.44)
      part(0, h + 0.012, -0.24, span - 1.32, 0.018, 0.105, hue, night ? neon : s)
      if (!tall) {
        for (const side of [-1, 1]) part(side * edge, h * 0.49, 0, 0.28, h * 0.88, 0.11, dark)
        if (span > 2.6) {
          part(0, h * 0.48, 0.025, 1.52, 0.38, 0.09, dark)
          part(0, h * 0.5, 0.08, 1.08, 0.085, 0.025, light, neon)
        }
        continue
      }
      for (const side of [-1, 1]) {
        part(side * edge, h * 0.46, 0, 0.46, h * 0.88, 0.15, steel)
        part(side * edge, h * 0.53, 0.08, 0.32, h * 0.79, 0.09, night ? dark : shell)
        part(side * edge, h * 0.3, 0.144, 0.17, h * 0.32, 0.05, light, neon)
        part(side * edge, h * 0.77, 0.14, 0.33, 0.15, 0.035, hue)
      }
      for (let j = 1; j < Math.ceil(edge * 1.6); j++) {
        const p = edge * ((2 * j) / Math.ceil(edge * 1.6) - 1)
        part(p, h * 0.73 - 0.21, 0.008, 0.075, h * 0.52 - 0.52, 0.075, dark)
      }
      part(0, h - 0.41, 0.06, 2 * edge - 0.34, 0.075, 0.05, light, neon)
      if (span > 3.7 && (i % 2 === 0 || span >= 6)) {
        const left = -edge + 0.38 + h * 0.15
        const size = Math.min(h * 0.44, span * 0.29)
        if (night) {
          part(0, h * 0.56, 0.18, size * 2 + 0.14, size + 0.14, 0.12, hue, neon)
          panel(
            scene,
            sign(hue, index + 1),
            u(0, 0.248),
            h * 0.56,
            v(0, 0.248),
            size * 2,
            size,
            angle,
          )
        } else {
          part(left, h * 0.51, 0.083, size + 0.11, h * 0.77, 0.15, hue)
          panel(
            scene,
            sign(hue, index + 1),
            u(left, 0.164),
            h * 0.51,
            v(left, 0.164),
            size,
            size,
            angle,
          )
        }
        const vents = Math.min(1.35, span * 0.24)
        for (let j = 0; j < 4; j++)
          part(edge - vents / 2 - 0.4, 0.62 + j * 0.104, 0.018, vents, 0.066, 0.085, dark)
      }
    }
  }
  const strips = neon.lights(scene)
  if (night)
    strips.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      outgoingLight*=mix(1.38,.66,smoothstep(8.,39.,gl_FragCoord.w>.0?1./gl_FragCoord.w:39.));
      #include <opaque_fragment>
    `,
      )
    }
}
