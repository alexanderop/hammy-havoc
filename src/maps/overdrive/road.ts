import * as T from 'three'
import { paint, paw, randomSequence, texture } from '../../surface'
import type { Shapes } from '../../shapes'
import type { Block } from '../../arena'
import {
  bend,
  circuit,
  deckHeight,
  jumpHeight,
  jumpLip,
  jumpRun,
  jumpX,
  runway,
  span,
} from './definition'

export const navy = '#182045',
  cyan = '#3dfff9',
  pink = '#ff417d',
  yellow = '#ffe150'
export const side = (z: number) => (z > 0 ? pink : cyan)
export const signs = [-1, 1]

function stripe(
  c: CanvasRenderingContext2D,
  p: Path2D,
  width: number,
  color: string,
  dash: number[] = [],
) {
  c.strokeStyle = color
  c.lineWidth = width
  c.setLineDash(dash)
  c.stroke(p)
}

function asphalt(r: number, d: number, blocks: Block[]) {
  const c = paint(2048),
    rand = randomSequence(8249)
  c.translate(1024, 1024)
  c.scale(1024 / r, 1024 / d)
  c.fillStyle = '#353f69'
  c.fillRect(-r, -d, 2 * r, 2 * d)
  const grid = new Path2D()
  for (let i = -d; i < d; i += 4) {
    grid.moveTo(i, -d)
    grid.lineTo(i, d)
    grid.moveTo(-r, i)
    grid.lineTo(r, i)
  }
  stripe(c, grid, 0.07, '#20274c')
  c.translate(0.08, 0.08)
  stripe(c, grid, 0.06, '#465684')
  c.translate(-0.08, -0.08)
  const { x, z } = circuit(r)
  for (const s of signs) {
    c.save()
    c.scale(s, s)
    const color = side(s)
    const path = new Path2D()
    path.moveTo(span, 0)
    path.lineTo(x - bend, 0)
    path.arcTo(x, 0, x, z, bend)
    path.arcTo(x, z, 0, z, bend)
    path.arcTo(0, z, 0, 0, bend)
    path.lineTo(0, 0)
    stripe(c, path, 18, '#191d39')
    stripe(c, path, 16.3, color)
    stripe(c, path, 15.8, '#202343')
    stripe(c, path, 14.4, '#f3ffff')
    stripe(c, path, 14.4, color, [1.7, 1.7])
    stripe(c, path, 13.2, '#262842')
    stripe(c, path, 12.3, '#454e69')
    stripe(c, path, 11.9, '#272d49')
    stripe(c, path, 7, '#303751')
    stripe(c, path, 0.17, '#deeaff', [2.7, 2.1])
    c.fillStyle = '#1d234b'
    c.fillRect(-7, z - 7, 14, d - z + 7)
    for (const k of signs) {
      c.fillStyle = color
      c.fillRect(6.7 * k - 0.18, z - 7, 0.36, d - z + 7)
      c.strokeStyle = '#e3eeff'
      c.lineWidth = 0.15
      c.setLineDash([])
      c.strokeRect(k * 2.38 - 2.1, d - 12, 4.2, 6)
    }
    for (let i = 0; i < 20; i++)
      for (let j = 0; j < 3; j++) {
        c.fillStyle = (i + j) % 2 ? '#fafcff' : '#11132e'
        c.fillRect((i - 10) * 0.64, d - 16 + j * 0.64, 0.65, 0.65)
      }
    c.fillStyle = color
    c.font = 'italic 900 3px sans-serif'
    c.textAlign = 'center'
    c.fillText(s > 0 ? '01' : '02', 0, d - 2.1)
    c.translate(-jumpX, jumpLip + jumpRun)
    c.fillStyle = '#1e2848'
    c.fillRect(-5, 0, 10, 14)
    c.fillStyle = yellow
    c.fillRect(-5, 0, 0.27, 14)
    c.fillRect(4.73, 0, 0.27, 14)
    c.fillText('JUMP', 0, 5, 8)
    c.restore()
  }
  c.save()
  c.scale(4, 4)
  paw(c, '#5764a0')
  c.restore()
  for (const b of blocks) {
    if (b.bottom) continue
    for (const margin of [1, 0.55, 0.2]) {
      c.fillStyle = '#05052633'
      c.fillRect(b.x - b.w / 2 - margin, b.z - b.d / 2 - margin, b.w + margin * 2, b.d + margin * 2)
    }
  }
  c.resetTransform()
  for (let i = 0; i < 50_000; i++) {
    c.fillStyle = i % 2 ? '#090e2436' : '#b8e4ff17'
    c.fillRect(rand() * 2048, rand() * 2048, 2, 2)
  }
  return texture(c)
}

function ribbon(
  s: Shapes,
  x: number,
  y: number,
  z: number,
  length: number,
  thickness: number,
  width: number,
  slope: number,
  paint: string,
) {
  s.box(x, y, z, length, thickness, width, paint).rotation.z = slope
}

export function road(
  scene: T.Scene,
  s: Shapes,
  lit: Shapes,
  blocks: Block[],
  r: number,
  d: number,
) {
  const floor = new T.Mesh(
    new T.PlaneGeometry(2 * r, 2 * d),
    new T.MeshPhongMaterial({ map: asphalt(r, d, blocks), shininess: 30, specular: '#151628' }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)
  // Smooth road surfaces follow the collision steps to within one riser.
  for (const b of blocks) {
    if (b.kind !== 'track') continue
    const base = b.bottom ?? 0
    s.box(b.x, (b.h + base) / 2, b.z, b.w, b.h - base, b.d, navy)
  }
  for (const k of signs) {
    const slope = -k * Math.atan2(deckHeight, runway)
    const length = Math.hypot(runway, deckHeight)
    const x = k * (span + runway / 2)
    const y = deckHeight / 2
    ribbon(s, x, y, 0, length, 0.47, 14.04, slope, '#394265')
    s.box((k * span) / 2, deckHeight + 0.12, 0, span, 0.24, 14.04, '#394265')
    for (let i = 0; i < 7; i++) {
      const along = (i + 0.45) * 4.2
      ribbon(
        lit,
        k * along,
        deckHeight + 0.25 - (Math.max(0, along - span) * deckHeight) / runway,
        0,
        2.3,
        0.04,
        0.18,
        along > span ? slope : 0,
        '#e0eaff',
      )
    }
    for (const a of signs) {
      ribbon(lit, x, y + 0.21, 6.6 * a, length, 0.16, 0.47, slope, side(k))
      ribbon(lit, x, y - 0.37, 7 * a, length, 0.19, 0.09, slope, side(k))
      s.box((k * span) / 2, deckHeight + 0.21, 6.6 * a, span, 0.16, 0.47, side(k))
      lit.box((k * span) / 2, deckHeight - 0.25, 7.05 * a, span, 0.29, 0.1, side(k))
      if (a > 0) lit.box(0, 4.69, 5.1 * k, 15, 0.06, 0.22, '#cdffff')
      if (k > 0)
        for (let j = 0; j < 5; j++)
          lit.box(a * (span - 0.02), 2.1, -4 + j * 2, 0.08, 3.8, 0.15, side(a))
    }

    const tilt = k * Math.atan2(jumpHeight, jumpRun)
    const distance = Math.hypot(jumpRun, jumpHeight)
    const z = k * (jumpLip + jumpRun / 2)
    s.box(-k * jumpX, jumpHeight / 2, z, 10.06, 0.47, distance, '#db710d').rotation.x = tilt
    for (const a of signs) {
      lit.box(
        -k * jumpX + 4.74 * a,
        jumpHeight / 2 + 0.2,
        z,
        0.45,
        0.15,
        distance,
        yellow,
      ).rotation.x = tilt
      for (let j = 0; j < 4; j++) {
        const u = (j + 0.5) / 4
        const stripe = lit.box(
          -k * jumpX + a * 1.78,
          jumpHeight * (1 - u) + 0.29,
          k * (jumpLip + jumpRun * u),
          4.1,
          0.05,
          0.73,
          '#fff7b2',
        )
        stripe.rotation.x = tilt
        stripe.rotation.y = -a * k * 0.5
      }
    }
  }
}
