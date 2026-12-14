import * as T from 'three'
import { Shapes } from './shapes'
import { Plating } from './plating'
import { paint, texture } from './surface'

// The offshore tide relay is scenery.
// Its base sits outside the playable shoreline.
export function relay(scene: T.Scene, scale: number) {
  const hull = '#cedad9',
    frame = '#263849',
    steel = '#617a83',
    orange = '#ff6026',
    cyan = '#90fcff'
  const spire = new T.Group(),
    s = new Plating(1),
    glow = new Shapes()
  spire.position.set(14 * scale, -1.7 * scale, -46 * scale)
  spire.scale.setScalar(scale)
  scene.add(spire)
  for (const side of [-1, 1]) {
    const tall = side === 1 ? 25 : 18
    const a = side * 2.35
    s.plate(a, 0, 0, frame, [
      [0, 2.1, 3],
      [8, 1.3, 1.9],
      [tall, 0.28, 0.8],
    ]).rotation.z = -side * 0.084
    s.plate(a, 0, 1.02, hull, [
      [1, 1.69, 2.2],
      [11, 1.28, 1.5],
      [tall - 3, 0.93, 0.76],
      [tall + 0.84, 0.09, 0.6],
    ]).rotation.z = -side * 0.128
    s.plate(a, 0, 1.3, steel, [
      [5, 0.56, 2],
      [13, 0.38, 1.45],
      [tall - 2, 0.04, 0.62],
    ]).rotation.z = -side * 0.134
    glow.box(a + side * 1.1, 11, 3.04, 0.105, 9.12, 0.1, cyan).rotation.z = -side * 0.1
    s.box(a + side * 1.72, 13, 2.48, 1.72, 0.59, 0.22, orange).rotation.z = side * 0.19
    s.box(a + side * 1.75, 13.63, 2.39, 1.65, 0.21, 0.23, orange).rotation.z = side * 0.19
    s.cylinder(a + side * 3.1, tall - 1, 0, 0.079, 6.6, steel)
    glow.ball(a + side * 3.1, tall + 2.32, 0, 0.11, 0.11, 0.11, '#ff9348')
    for (let i = 0; i < 5; i++) {
      s.box(side * (5 + i * 1.2), 2, 0, 1.15, 13 - i * 1.7, 3.7, steel).rotation.z = -side * 0.3
    }
  }
  s.cylinder(0, 6, 0, 0.7, 12, frame, 2.7, 6)
  glow.cylinder(0, 14, 0, 0.072, 15, cyan)
  const mass = s.finish(spire, true)
  mass.castShadow = false
  glow.lights(spire)
  const halo = new T.Group()
  halo.position.set(0, 16.7, 0)
  halo.rotation.z = -0.29
  spire.add(halo)
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2
    if (i % 14 < 2) continue
    for (const [shape, r, h, w, col] of [
      [s, 7, 0.54, 0.79, i % 14 === 2 ? orange : hull],
      [s, 6.64, 0.72, 0.7, frame],
      [glow, 6.22, 0.093, 0.7, cyan],
    ] as const) {
      const segment = shape.box(Math.cos(a) * r, Math.sin(a) * r, 0, h, w, 0.8, col, 0.035)
      segment.rotation.z = a
    }
  }
  s.finish(halo).castShadow = false
  glow.lights(halo)
  const core = paint(128)
  const grad = core.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.1, '#73fffffc')
  grad.addColorStop(0.3, '#27edff73')
  grad.addColorStop(1, '#0ebaff00')
  core.fillStyle = grad
  core.fillRect(0, 0, 128, 128)
  const sun = new T.Mesh(
    new T.PlaneGeometry(8, 8),
    new T.MeshBasicMaterial({
      map: texture(core),
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      fog: false,
    }),
  )
  sun.position.set(0, 16.7, 1)
  spire.add(sun)
  mass.layers.enable(1)

  return (time: number) => {
    halo.rotation.z = time * 0.076 - 0.29
    sun.scale.setScalar(0.91 + 0.1 * Math.sin(time * 2.3))
  }
}
