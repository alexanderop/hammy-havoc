import * as T from 'three'
import { Shapes } from '../shapes'
import { shuttle } from '../shuttle'
import { wingVapor } from '../kestrelView'
import { randomSequence } from '../surface'
import type { Course } from './tracks/compiler'
import type { Driver } from './simulation'

// A rotating orbital port inside the western loop. Keep the hub and outer
// docks in two batches, even though their lights read as individual windows.
function shipyard() {
  const port = new T.Group()
  const hull = new Shapes(),
    lamps = new Shapes()
  const dark = '#171537',
    steel = '#454676',
    silver = '#afaad7',
    gold = '#ffd276',
    ice = '#5ffffc'
  hull.cylinder(0, -29, 0, 9, 106, steel, 4, 12)
  for (const [y, r, h, c] of [
    [-60, 8, 7, dark],
    [-52, 10, 5, silver],
    [-33, 12, 16, steel],
    [-9, 16, 13, dark],
    [0, 20, 7, silver],
    [9, 17, 8, steel],
    [17, 11, 11, dark],
    [24, 9, 6, silver],
    [37, 4, 20, steel],
    [50, 1, 16, dark],
  ] as const)
    hull.cylinder(0, y, 0, r, h, c, r, 12)
  for (const y of [-37, -32, -5, 8, 15, 34, 40, 58])
    lamps.cylinder(
      0,
      y,
      0,
      y === 58 ? 1.2 : y > 26 ? 4.1 : y > 12 ? 11.2 : y > 0 ? 17.2 : y > -10 ? 16.2 : 12.3,
      1.05,
      y % 2 ? gold : ice,
      undefined,
      12,
    )
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18
    const x = Math.sin(a),
      z = Math.cos(a)
    for (const y of [-16, 4]) {
      const r = y === 4 ? 54 : 39
      hull.box(x * r, y, z * r, r * 0.18, 7, 10, i % 3 ? steel : silver).rotation.y = a
      hull.box(x * r, y + 3.4, z * r, r * 0.13, 2.4, 8, dark).rotation.y = a
      lamps.box(
        x * (r + 5.1),
        y,
        z * (r + 5.1),
        r * 0.149,
        0.85,
        0.25,
        i % 3 ? ice : gold,
      ).rotation.y = a
      if (i % 6 === 0) {
        hull.box(x * r * 0.5, y, z * r * 0.5, 5, 4, r, steel).rotation.y = a
        lamps.box(x * r * 0.5, y + 2.1, z * r * 0.5, 0.54, 0.2, r, ice).rotation.y = a
        hull.box(x * r, y + 7, z * r, 7, 14, 9, steel).rotation.y = a
        lamps.box(x * r, y + 14.2, z * r, 7, 0.6, 9, gold).rotation.y = a
      }
    }
  }
  hull.finish(port, true)
  lamps.lights(port)
  port.position.set(-108, 0, 115)
  return port
}

function city(scene: T.Scene) {
  const rng = randomSequence(290)
  const blocks = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 2600)
  const tower = new T.Object3D()
  let n = 0
  for (let i = 0; i < 350; i++) {
    const r = 130 + rng() * 340,
      a = rng() * Math.PI * 2
    const height = 25 + rng() ** 2 * 155
    const x = r * Math.sin(a),
      z = 110 + r * Math.cos(a),
      w = 6 + rng() * 18
    const top = height - 245
    function floor(y: number, width: number, h: number, color: string) {
      tower.position.set(x, y, z)
      tower.scale.set(width, h, width * 0.84)
      tower.rotation.y = a
      tower.updateMatrix()
      blocks.setMatrixAt(n, tower.matrix)
      blocks.setColorAt(n++, new T.Color(color))
    }
    floor(top - height / 2, w, height, i % 2 ? '#24244c' : '#323069')
    floor(top, w + 0.15, 1.35, '#655aad')
    floor(top + 3, w * 0.66, 6, '#413873')
    for (let j = 0; j < 4; j++)
      floor(top - 3 - j * 3, w + 0.26, 0.74, i % 4 ? '#5ea0f4' : '#ff967c')
  }
  blocks.count = n
  scene.add(blocks)
}
export function skyline(scene: T.Scene, { pose, wrap }: Course) {
  const port = shipyard()
  scene.add(port)
  city(scene)
  const clock = { value: 0 }
  const escort = [-1, 1].map((side) => {
    const model = shuttle(clock, [])
    model.scale.setScalar(1.45)
    const wake = new T.Group()
    scene.add(model, wake)
    return { model, side, wake, vapor: [wingVapor(wake, model, -1), wingVapor(wake, model, 1)] }
  })
  return (time: number, p: Driver, garage: boolean) => {
    port.rotation.y = time * 0.093
    clock.value = time
    const d = wrap(p.d)
    // An escort pair peels away over the crest and dives into the city.
    const u = (d - 775) / 420
    for (const { model, side, wake, vapor } of escort) {
      model.visible = wake.visible = !garage && u >= 0 && u <= 1
      if (!model.visible) continue
      const spread = 9 + 125 * (u - 0.48) ** 2
      const frame = pose(d + u * 110 - 33, side * spread, 10 + u * 14 - 130 * Math.max(0, u - 0.62))
      model.position.copy(frame.position)
      model.quaternion.copy(frame.rotation)
      model.rotateZ(side * (u - 0.45) * 2)
      model.rotateY(-side * (u - 0.46) * 0.65)
      for (const trail of vapor) trail(time, 1, 0)
    }
  }
}
