import * as T from 'three'
import { type Sculpt, finishMaterial, pivot, ink, type XYZ } from './sculpt'

// Paint directly in the curved cheek surface's coordinates. The unused corner
// holds the eye artwork so blinking never stretches the fur or cheek markings.
type Expression = 'smile' | 'talk' | 'lashes'
function paintFace(detail: number, expression: Expression) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = Math.round(768 * detail)
  const ctx = canvas.getContext('2d')!
  ctx.scale(canvas.width / 1000, canvas.height / 1000)
  function fill(path: string, color: string) {
    ctx.fillStyle = color
    // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- CanvasRenderingContext2D.fill draws a Path2D.
    ctx.fill(new Path2D(path))
  }
  function oval(x: number, y: number, rx: number, ry: number, color: string | CanvasGradient) {
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI)
    ctx.fillStyle = color
    ctx.fill()
  }
  ctx.save()
  ctx.transform(0.68, 0, 0, 0.704, 160, 272)
  const fur = ctx.createLinearGradient(0, 0, 0, 1000)
  fur.addColorStop(0, '#ffd582')
  fur.addColorStop(0.55, '#ee9d4e')
  fur.addColorStop(1, '#d67539')
  ctx.fillStyle = fur
  ctx.fillRect(0, 0, 1000, 1000)
  fill(
    'M355 -10 Q432 158 410 330 Q393 492 313 514 C209 550 92 460 -6 611 L-6 1010 L1010 1010 L1010 611 C908 460 791 550 687 514 Q607 492 590 330 Q568 158 645 -10Z',
    '#fff2d6',
  )
  for (const k of [-1, 1]) {
    const x = 500 + 290 * k
    const blush = ctx.createRadialGradient(x, 590, 0, x, 590, 112)
    blush.addColorStop(0, '#ff8480')
    blush.addColorStop(1, '#ff867500')
    ctx.save()
    ctx.translate(x, 590)
    ctx.scale(1, 0.62)
    ctx.translate(-x, -590)
    oval(x, 590, 112, 112, blush)
    ctx.restore()
    oval(x, 588, 63, 26, '#ff9688')
    for (let i = -1; i < 2; i++) oval(x + i * 21, 584, 4, 10, '#ffc1b2')
  }
  if (expression === 'smile') {
    fill('M417 644 Q463 661 500 626 Q536 661 583 644 C563 810 451 810 417 644', ink)
    fill('M448 701 Q503 668 554 701 C533 781 467 781 448 701', '#ff858e')
  }
  ctx.strokeStyle = ink
  ctx.lineWidth = 11
  ctx.lineCap = 'round'
  ctx.stroke(
    new Path2D('M500 567 L500 621 C465 668 418 651 400 626 M500 621 C535 668 582 651 600 626'),
  )
  // Copy the eye tile into the top quarter, outside the face mesh.
  ctx.restore()
  ctx.clearRect(0, 0, 250, 250)
  oval(125, 125, 108, 116, '#fff0c2')
  oval(125, 122, 103, 114, '#36182a')
  const iris = ctx.createLinearGradient(0, 45, 0, 235)
  iris.addColorStop(0, '#241625')
  iris.addColorStop(0.6, '#492531')
  iris.addColorStop(1, '#c6752d')
  oval(125, 124, 94, 105, iris)
  oval(126, 110, 78, 89, '#271827')
  oval(88, 77, 34, 32, '#fff')
  oval(169, 146, 15, 14, '#fffbe8')
  oval(119, 204, 27, 9, '#ffce67')
  if (expression === 'lashes') {
    // Leave room for sweeping lashes at the outer edge of the mirrored eye tile.
    fill(
      'M22 104 Q38 9 142 6 Q185 5 206 30 L244 9 Q244 45 221 52 L249 48 Q239 76 220 79 Q198 13 114 20 Q47 23 22 104',
      '#30172d',
    )
    oval(80, 82, 26, 26, '#ffffff')
    oval(158, 171, 9, 9, '#ffecff')
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

const edge = (width: number, depth: number): XYZ[] =>
  Array.from({ length: 44 }, (_, i) => {
    const t = (i * Math.PI) / 22,
      y = Math.sin(t)
    return [Math.cos(t) * width * (1 - 0.2 * y), 0.495 * y - 0.063, depth]
  })

export function face(
  head: T.Group,
  s: Sculpt,
  color: string,
  lining: string,
  expression: Expression = 'smile',
) {
  const paint = paintFace(s.detail, expression)
  const surface = new T.SphereGeometry(
    1,
    Math.ceil(64 * s.detail),
    Math.ceil(40 * s.detail),
    0,
    Math.PI,
  )
  const pos = surface.attributes['position']
  // The round cap projects forward from the hood, with a wider lower cheek.
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    surface.attributes['uv'].setXY(i, 0.5 + x * 0.34, 0.376 + y * 0.352)
    pos.setXYZ(i, x * 0.646 * (1 - y * 0.2), y * 0.495 - 0.063, -0.493 - 0.326 * z)
  }
  // Reflection in Z flips winding.
  const idx = surface.index!
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i)
    idx.setX(i, idx.getX(i + 1))
    idx.setX(i + 1, a)
  }
  surface.computeVertexNormals()
  const mesh = new T.Mesh(surface, finishMaterial(0, paint))
  head.add(mesh)
  s.stroke(edge(0.651, -0.475), 0.076, color, 0.076, true)
  s.stroke(edge(0.638, -0.478), 0.023, lining, 0.023, true)
  s.oval(0, -0.116, -0.826, 0.052, 0.034, 0.025, '#ed765e', -0.43, 16)
  s.ball(0.013, -0.106, -0.85, 0.012, 0.007, 0.004, '#fff3d4')
  for (const k of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const h = -0.107 - 0.051 * i
      s.stroke(
        [
          [k * 0.48, h, -0.726],
          [k * 0.679, h + 0.032 - i * 0.058, -0.79],
          [k * (0.89 - i * 0.062), h - i * 0.114, -0.764],
        ],
        0.008,
        '#66352a',
        0.001,
      )
    }
  }
  return mesh
}

export function talkingMouth(head: T.Group, s: Sculpt) {
  // The jaw pivots below the painted muzzle. Keep the top edge fixed when closing.
  const jaw = pivot(head, 0, -0.191, -0.808)
  s.oval(0, -0.056, 0, 0.105, 0.093, 0.017, ink, -0.22)
  s.oval(0, -0.098, -0.012, 0.077, 0.044, 0.009, '#ff778e')
  s.ball(0, -0.004, -0.016, 0.053, 0.019, 0.008, '#fff6df')
  s.bake(jaw, 0)
  return (open: number, t: number) => {
    jaw.visible = open > 0.045
    jaw.scale.set(0.81 + 0.19 * Math.cos(t * 14) + 0.13 * open, 0.075 + 0.95 * open, 1)
  }
}
