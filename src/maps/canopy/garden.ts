import * as T from 'three'
import { paint, paw, randomSequence, texture } from '../../surface'
import { Shapes } from '../../shapes'
import type { Block } from '../../arena'

export const sides = [-1, 1]
export const team = (z: number) => (z > 0 ? '#fa4835' : '#258bff')
export const gold = '#ffb841',
  bark = '#623829',
  moss = '#77b439',
  ocean = '#17615f'

export function garden(scene: T.Scene, blocks: Block[], r: number, d: number) {
  const c = paint(2048),
    rand = randomSequence(497)
  c.translate(1024, 1024)
  c.scale(1024 / r, 1024 / d)
  c.fillStyle = '#538339'
  c.fillRect(-r, -d, 2 * r, 2 * d)
  for (let i = 0; i < 6500; i++) {
    c.fillStyle = i % 2 ? '#8fbd4042' : '#15493c32'
    c.beginPath()
    c.ellipse(
      (2 * rand() - 1) * r,
      (2 * rand() - 1) * d,
      rand() * 1.5,
      rand() * 0.65,
      rand() * 6.28,
      0,
      Math.PI * 2,
    )
    c.fill()
  }
  // Old stone paths, with moss growing through the chipped corners.
  const stones = ['#acb8a2', '#98ad9d', '#a9b5a2', '#97ab97', '#b2b9a2']
  for (let i = -r; i < r; i += 2)
    for (let j = -d; j < d; j += 2) {
      const x = Math.abs(i + 1),
        z = Math.abs(j + 1)
      if (
        x > 4 &&
        z > 3 &&
        Math.abs(x - 12) > 2.5 &&
        Math.abs(z - 20) > 2.5 &&
        x < r - 4 &&
        z < d - 4 &&
        rand() > 0.08
      )
        continue
      c.fillStyle = '#30594d'
      c.beginPath()
      c.roundRect(i + 0.02, j + 0.02, 1.98, 1.98, 0.12)
      c.fill()
      c.fillStyle = stones[Math.floor(rand() * stones.length)]
      c.beginPath()
      c.roundRect(i + 0.04, j + 0.06, 1.91, 1.9, [rand() * 0.44, 0.1, rand() * 0.36, 0.13])
      c.fill()
      c.fillStyle = '#ffffe248'
      c.fillRect(i + 0.21, j + 0.075, 1.48, 0.04)
    }
  for (let i = 0; i < 24_000; i++) {
    c.fillStyle = i % 2 ? '#3243301a' : '#ffeea12e'
    c.fillRect((2 * rand() - 1) * r, (2 * rand() - 1) * d, rand() * 0.21, 0.045)
  }
  for (const s of sides) {
    c.save()
    if (s < 0) c.rotate(Math.PI)
    for (const [radius, color] of [
      [3.5, ocean],
      [3.3, gold],
      [3.15, team(s)],
      [2.65, '#355257'],
    ] as const) {
      c.fillStyle = color
      c.beginPath()
      c.arc(0, d - 5, radius, 0, Math.PI * 2)
      c.fill()
    }
    c.translate(0, d - 5)
    c.scale(1.95, 1.95)
    paw(c, team(s))
    c.restore()
  }
  for (const [radius, color] of [
    [5.6, '#183f41'],
    [5.4, '#e8c378'],
    [5.25, '#265555'],
    [4.4, '#e8c378'],
    [4.3, '#467579'],
    [2.5, '#294f53'],
  ] as const) {
    c.fillStyle = color
    c.beginPath()
    c.arc(0, 0, radius, 0, 2 * Math.PI)
    c.fill()
  }
  c.save()
  for (let i = 0; i < 32; i++) {
    c.rotate(Math.PI / 16)
    c.fillStyle = i % 4 ? '#a1cfac' : '#f7d072'
    c.fillRect(-0.18, 4.55, 0.36, 0.53)
    if (!(i % 4)) {
      c.beginPath()
      c.moveTo(-0.45, 3.1)
      c.lineTo(0, 4)
      c.lineTo(0.45, 3.1)
      c.fill()
    }
  }
  c.scale(2.2, 2.2)
  paw(c, '#f1cb77')
  c.restore()
  for (const b of blocks) {
    if (b.bottom || b.kind === 'step') continue
    for (let i = 1; i <= 8; i++) {
      const gap = 0.15 * i
      c.fillStyle = 'rgba(15,35,39,' + (0.115 - 0.012 * i) + ')'
      c.beginPath()
      c.roundRect(b.x - b.w / 2 - gap, b.z - b.d / 2 - gap, b.w + gap * 2, b.d + gap * 2, gap)
      c.fill()
    }
  }
  // Bake broken leaf shadows into the paths, leaving a warm opening around each launch pad.
  for (const b of blocks) {
    if (b.kind === 'tower' || b.kind === 'bridge') {
      for (let i = 0; i < 95; i++) {
        const a = rand() * Math.PI * 2
        const reach = rand() ** 0.5
        c.fillStyle = i % 2 ? '#10395225' : '#122e3e1a'
        c.beginPath()
        c.ellipse(
          b.x + 2 + Math.cos(a) * reach * (b.w * 0.5 + 4),
          b.z - 1 + Math.sin(a) * reach * (b.d * 0.5 + 3),
          0.4 + rand() * 1.45,
          0.23 + rand() * 0.45,
          a,
          0,
          Math.PI * 2,
        )
        c.fill()
      }
    }
    if (b.kind === 'board') {
      const sun = c.createRadialGradient(b.x, b.z, 0.2, b.x, b.z, 3.7)
      sun.addColorStop(0, '#ffe97d9c')
      sun.addColorStop(1, '#ffec8400')
      c.fillStyle = sun
      c.fillRect(b.x - 4, b.z - 4, 8, 8)
    }
  }
  const floor = new T.Mesh(
    new T.PlaneGeometry(2 * r, 2 * d),
    new T.MeshPhongMaterial({ map: texture(c), shininess: 3 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)
}

// Folded blades give the leaves a bright sunlit spine and a shaded underside.
export function fern(s: Shapes, x: number, y: number, z: number, size: number, count: number) {
  for (let i = 0; i < count; i++) {
    const length = size * (0.72 + (i % 3) * 0.14),
      w = length * 0.23
    const points = [
      0,
      0,
      0,
      length * 0.4,
      w,
      -w,
      length * 0.43,
      w * 1.35,
      0,
      length * 0.4,
      w,
      w,
      length * 0.78,
      w * 0.76,
      -w * 0.82,
      length * 0.78,
      w,
      0,
      length * 0.78,
      w * 0.76,
      w * 0.82,
      length,
      0,
      0,
    ]
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 4, 5, 2, 2, 5, 6, 2, 6, 3, 4, 7, 5, 5, 7, 6])
    g.computeVertexNormals()
    g.rotateZ(0.18 * (i % 4) - 0.18)
    g.rotateY(i * 2.4 + x + z)
    s.piece(g, x, y, z, ['#279457', '#83be32', '#53a63e', '#b6d945'][i % 4])
  }
}

export function jungle(scene: T.Scene, r: number, d: number) {
  const distant = new Shapes(),
    rand = randomSequence(28_113)
  // Layer the valley below the playable ruins, with breaks for the distant skyline.
  for (let i = 0; i < 58; i++) {
    // Keep even the widest crowns beyond the playable area and camera boom.
    const a = 2.4 * i,
      margin = 21 + rand() * 16
    const dx = Math.cos(a),
      dz = Math.sin(a)
    const t = Math.min((r + margin) / Math.abs(dx), (d + margin) / Math.abs(dz))
    const x = dx * t,
      z = dz * t
    const y = i % 3 ? -13 + rand() * 10 : rand() * 24
    distant.cylinder(x, y - 18, z, 1.3, 36, '#524335', 2.4, 8)
    for (let j = 0; j < 5; j++) {
      const g = new T.IcosahedronGeometry(1, 0)
      g.scale(6 + rand() * 3, 3 + rand() * 2, 6 + rand() * 3)
      distant.piece(
        g,
        x + 5 * Math.sin(j * 2.4),
        y + j,
        z + 5 * Math.cos(j * 2.4),
        ['#135649', '#11705b', '#318e51', '#64ae4c', '#8ec94c'][j],
      )
    }
    fern(distant, x, y + 5, z, 8, 7)
  }
  for (let i = 0; i < 64; i++) {
    const a = 2.399 * i
    distant.ball(
      Math.cos(a) * 42,
      -18 + rand() * 6,
      Math.sin(a) * 45,
      11,
      7,
      12,
      i % 2 ? '#217f60' : '#125e50',
      7,
    )
  }
  const mesh = distant.finish(scene)
  mesh.castShadow = false
  mesh.material.side = T.DoubleSide
}
