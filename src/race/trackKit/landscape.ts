import * as T from 'three'
import { paint, texture, randomSequence } from '../../surface'
import { Shapes } from '../../shapes'
import type { Course } from '../tracks/compiler'
export function landscape(scene: T.Scene, track: Course) {
  const hot = track.theme === 'forge',
    water = track.theme === 'lake'
  const rng = randomSequence(192)
  const c = paint(16, 512)
  const grad = c.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, hot ? '#230f3a' : '#164bce')
  grad.addColorStop(0.38, hot ? '#93294b' : water ? '#60a6ff' : '#33b9ff')
  grad.addColorStop(0.5, hot ? '#ff924b' : '#fffcdd')
  grad.addColorStop(1, hot ? '#d61705' : '#70ddff')
  c.fillStyle = grad
  c.fillRect(0, 0, 16, 512)
  const sky = new T.Mesh(
    new T.SphereGeometry(2900, 40, 36),
    new T.MeshBasicMaterial({ map: texture(c), side: T.BackSide, depthWrite: false, fog: false }),
  )
  sky.renderOrder = -5
  scene.add(sky)
  scene.fog = new T.Fog(hot ? '#ef6854' : '#c7ebff', 110, 780)
  const terrain = new Shapes()
  const perimeter = Array.from(
    { length: 256 },
    (_, i) => track.pose((track.length * i) / 256).position,
  )
  for (let i = 0; i < 62; i++) {
    const a = i * 2.4,
      r = 470 + rng() * 175
    const x = 75 + Math.cos(a) * r,
      z = Math.sin(a) * r
    const h = 65 + 145 * rng()
    if (perimeter.some((p) => Math.hypot(p.x - x, p.z - z) < 158)) continue
    terrain.cylinder(
      x,
      h * 0.5 - 18,
      z,
      hot ? 20 : 5,
      h,
      hot ? '#47243e' : water ? '#497895' : '#459f74',
      120,
      7,
    )
    if (hot) {
      terrain.cylinder(x, h - 19, z, 21, 6, '#ffb935', 24, 7)
    } else {
      terrain.cylinder(x, h * 0.89 - 18, z, 5, h * 0.22, '#fff8df', 32, 7)
    }
  }
  for (let i = 0; i < 42; i++) {
    const x = rng() * 1024 - 512,
      y = 102 + rng() * 98,
      z = rng() * 1024 - 512
    for (let j = 0; j < 4; j++)
      terrain.ball(
        x + 19 * j,
        y + rng() * 10,
        z,
        30,
        7 + 14 * rng(),
        18,
        hot ? '#70344c' : '#fff4d6',
        8,
      )
  }
  terrain.finish(scene)
  const floor = new T.Mesh(
    new T.PlaneGeometry(2400, 2400),
    new T.MeshBasicMaterial({ color: hot ? '#ff5919' : water ? '#23bfcf' : '#74bd36' }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = hot ? -19 : water ? -5 : -4
  scene.add(floor)
  if (hot || water) {
    const shine = new Shapes()
    for (let i = 0; i < 1300; i++)
      shine.box(
        rng() * 1050 - 500,
        floor.position.y + 0.1,
        rng() * 1024 - 512,
        2 + rng() * 25,
        0.1,
        0.2 + rng(),
        hot ? '#ffcb36' : '#90fff6',
      )
    shine.lights(scene)
  }
  return sky
}
