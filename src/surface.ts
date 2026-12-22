import * as T from 'three'
import { coreRadius, zone, type Block } from './arena'

export function randomSequence(seed: number) {
  return () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647
}
export function paint(width: number, height = width) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c.getContext('2d')!
}
export function texture(c: CanvasRenderingContext2D) {
  const map = new T.CanvasTexture(c.canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}
export function paw(c: CanvasRenderingContext2D, color: string) {
  c.fillStyle = color
  for (const s of [-1, 1]) {
    c.beginPath()
    c.ellipse(s * 0.64, -0.25, 0.17, 0.245, s * 0.46, 0, Math.PI * 2)
    c.fill()
    c.beginPath()
    c.ellipse(s * 0.235, -0.56, 0.185, 0.27, s * 0.19, 0, Math.PI * 2)
    c.fill()
  }
  c.beginPath()
  c.moveTo(-0.52, 0.23)
  c.bezierCurveTo(-0.19, -0.29, 0.19, -0.29, 0.52, 0.23)
  c.bezierCurveTo(0.85, 0.96, 0.17, 0.63, 0, 0.63)
  c.bezierCurveTo(-0.17, 0.63, -0.85, 0.96, -0.52, 0.23)
  c.fill()
}

// Paint in world units so lane edges and contact shadows follow the collision layout.
export function surface(
  scene: T.Scene,
  map: number,
  blocks: Block[],
  radius: number,
  wash?: (c: CanvasRenderingContext2D, size: number) => void,
) {
  const c = paint(2048),
    rand = randomSequence(481)
  const night = map === 2,
    desert = map === 1
  const ink = ['#526c87', '#743e43', '#0b1033'][map],
    stripe = ['#ff9323', '#ffbd44', '#20eaff'][map]
  const size = radius * 2 + 0.6
  c.translate(1024, 1024)
  c.scale(2048 / size, 2048 / size)
  c.save()
  c.scale(radius / coreRadius, radius / coreRadius)
  function line(path: Path2D, color: string, width: number, dash: number[] = []) {
    c.strokeStyle = color
    c.lineWidth = width
    c.setLineDash(dash)
    c.stroke(path)
  }
  function circle(r: number, color: string, w = 0, dash: number[] = []) {
    const p = new Path2D()
    p.arc(0, 0, r, 0, Math.PI * 2)
    if (w) line(p, color, w, dash)
    else {
      c.fillStyle = color
      // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- CanvasRenderingContext2D.fill draws a Path2D.
      c.fill(p)
    }
  }
  function glow(x: number, z: number, r: number, color: string) {
    const g = c.createRadialGradient(x, z, 0, x, z, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - r, z - r, r * 2, r * 2)
  }
  c.fillStyle = ['#7abf4c', '#e98846', '#242952'][map]
  c.fillRect(-25, -25, 50, 50)
  for (let i = 0; i < 470; i++) {
    const t = i % 3
    glow(
      rand() * 50 - 25,
      rand() * 50 - 25,
      1 + rand() * 5,
      (night
        ? ['#4171ad42', '#8044ac35', '#0d153f54']
        : desert
          ? ['#bc463857', '#ffb05386', '#ffd6758a']
          : ['#237c5391', '#b9ed42ae', '#ffed4875'])[t],
    )
  }
  if (!night) {
    // Brushy highlights break up the grass and the windblown sand.
    for (let i = 0; i < 11_500; i++) {
      const x = rand() * 50 - 25,
        z = rand() * 50 - 25
      c.fillStyle = i % 2 ? '#fff8903b' : desert ? '#c4533744' : '#296f472f'
      const r = rand() ** 3 * 0.25 + 0.028
      c.beginPath()
      c.ellipse(x, z, r * (desert ? 2 : 1), r * 0.35, rand() * 0.65 - 0.32, 0, Math.PI * 2)
      c.fill()
    }
  }
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2)
    const lane = new Path2D(
      desert
        ? 'M 0 0 C -2 8 4 14 -1 26'
        : night
          ? 'M0 0 L0 7 L3 10 L3 19 L0 22 L0 26'
          : 'M0 0 L0 10 C0 15 1.6 16 1.6 26',
    )
    const loop = new Path2D('M0 19 Q19 19 19 0')
    if (desert) {
      for (const path of [lane, loop]) {
        for (let w = 9; w >= 3; w -= 0.6) line(path, '#ffcc6a29', w)
        for (const s of [-1, 1]) {
          c.save()
          c.translate(s * 0.84, s * 0.84)
          line(path, '#b0593438', 0.36, [0.085, 0.06])
          c.restore()
        }
      }
    } else {
      line(loop, night ? '#6686cc' : '#9b9559', night ? 3.5 : 2.85)
      line(loop, night ? '#272f5a' : '#d7c296', night ? 3.44 : 2.8)
      line(loop, night ? '#161c3c' : '#ad986f', night ? 3.44 : 2.8, [0.04, 1.12])
      line(lane, ink, 6.6)
      line(lane, night ? '#6ab6ff' : '#eefaff', 6.42)
      line(lane, ink, 6.2)
      line(lane, night ? '#485a99' : '#b0c1c9', 5.85)
      line(lane, night ? '#151d41' : '#fafcff', 5.55)
      line(lane, night ? '#323b6c' : '#dce4e5', 5.38)
      line(lane, night ? '#151d41' : '#869ba9', 5.84, [0.038, 1.87])
      line(lane, stripe, 6.35, [0.7, 3.12])
      line(lane, night ? '#303b6e' : '#dce4e5', 5.92, [0.66, 3.16])
      line(lane, night ? '#495a91' : '#ffffff', 0.07, [0.42, 0.62])
    }
    for (const z of [21.1, 21.8, 22.5]) {
      const x = desert ? 0.45 : night ? 0.8 : 1.55
      line(
        new Path2D(`M${x - 1.08} ${z} l1.08 -.48 l1.08 .48`),
        night ? '#51ffff' : desert ? '#fff0ad9a' : '#f69727',
        0.22,
      )
    }
  }
  if (night) {
    for (let i = -24; i <= 24; i += 3) {
      line(new Path2D(`M${i} -25 v50 M-25 ${i} h50`), '#090f37a6', 0.055)
      line(new Path2D(`M${i + 0.045} -25 v50 M-25 ${i + 0.045} h50`), '#849aed6b', 0.028)
    }
  }
  c.restore()
  circle(zone + 1.12, ink)
  circle(zone + 0.98, night ? '#697fd9' : '#b9cbda')
  circle(zone + 0.72, ink)
  circle(zone + 0.48, stripe, 0.18, [1.36, 0.52])
  circle(zone, night ? '#364c88' : desert ? '#d59063' : '#e5edef')
  circle(zone - 0.45, ink, 0.05)
  circle(zone - 0.8, ink, 0.2, [0.045, 0.2])
  circle(3.35, ink, 0.095)
  circle(3.06, night ? '#192247' : desert ? '#a34731' : '#6697b2')
  circle(2.94, stripe, 0.08, [2.62, 0.46])
  c.save()
  c.scale(2.65, 2.65)
  paw(c, night ? '#73fcff' : '#fff9e2')
  c.restore()
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2)
    c.fillStyle = ink
    c.fillRect(-2, 5.55, 4, 1.2)
    for (let j = -5; j <= 5; j++) {
      c.fillStyle = j % 2 ? stripe : '#fffbdf'
      c.fillRect(j * 0.33 - 0.1, 5.94, 0.2, 0.48)
    }
  }
  for (const { x, z, w, d, kind } of blocks) {
    const spill = x * z > 0 ? '#1ec9ffaf' : '#eb2fbfb5'
    if (kind === 'step') {
      if (night)
        for (const side of [-1, 1])
          glow(x + side * (w / 2 - 0.23), z + Math.sign(z) * d * 0.55, 1.48, spill)
      continue
    }
    if (night) glow(x, z, Math.max(w, d) + 2, spill)
    for (let i = 1; i <= 16; i++) {
      const b = i * i * 0.004
      c.fillStyle = night ? '#07062214' : '#1e163510'
      c.beginPath()
      c.roundRect(x - w / 2 - b, z - d / 2 - b, w + 2 * b, d + 2 * b, b + 0.2)
      c.fill()
    }
  }
  if (wash) {
    c.save()
    c.resetTransform()
    wash(c, 2048)
    c.restore()
  }
  const grain = paint(256)
  for (let i = 0; i < 14_000; i++) {
    grain.fillStyle = i % 2 ? '#05031111' : '#ffffff19'
    grain.fillRect(rand() * 256, rand() * 256, 1.4, 1.25)
  }
  c.resetTransform()
  c.fillStyle = c.createPattern(grain.canvas, 'repeat')!
  c.fillRect(0, 0, 2048, 2048)
  const ground = new T.Mesh(
    new T.PlaneGeometry(size, size),
    new T.MeshLambertMaterial({ map: texture(c) }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)
}
