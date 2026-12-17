import * as T from 'three'
import { Shapes } from '../../../shapes'
import { mount, section, scatter } from '../../trackKit/props'
import type { Course } from '../compiler'

export function lake(scene: T.Scene, track: Course) {
  const house = new Shapes()
  house.cylinder(0, -14, 0, 13, 28, '#6b5247', 11, 9)
  house.cylinder(0, 0, 0, 13, 2, '#90d852', 13, 9)
  house.box(0, 5, 0, 12, 9, 10, '#fff4c4')
  for (const k of [-1, 1]) {
    house.box(k * 3.1, 11, 0, 9, 1.6, 14, '#de4354').rotation.z = -k * 0.6
    house.box(k * 3.6, 5, 5.1, 2.5, 3, 0.3, '#33618b')
    house.box(k * 3.6, 5, 5.3, 1.7, 2.2, 0.3, '#fff396')
  }
  house.box(0, 3, 5, 2.6, 5, 0.65, '#8f533a')
  house.box(3, 12, -3, 2, 6, 2, '#a04d48')
  const homes: number[][] = [],
    grove: number[][] = [],
    piers: number[][] = []
  for (let d = 80; d < track.length - 80; d += 30) {
    const k = d % 60 === 20 ? 1 : -1
    if (d < track.length * 0.394 || d > track.length * 0.79)
      homes.push([d, 35 * k, -1, 1, -1.23 * k])
    if (d < track.length * 0.4 || d > track.length * 0.57)
      grove.push([d, -k * 26, -2, 0.85 + 0.3 * Math.cos(d), 0])
    piers.push([d, 0, -1, 1, 0])
  }
  const pillar = new Shapes()
  for (const k of [-1, 1]) pillar.cylinder(k * 8, -18, 0, 1.1, 36, '#653942', 1.8, 7)
  scatter(scene, track, pillar, piers)
  scatter(scene, track, house, homes)
  const willow = new Shapes()
  willow.cylinder(0, -11, 0, 7, 23, '#69c051', 6, 9)
  willow.cylinder(0, 6, 0, 1, 13, '#763c38', 1.75, 7)
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9
    willow.ball(
      4 * Math.sin(a),
      11 + 2 * Math.sin(i),
      4 * Math.cos(a),
      3,
      6,
      3,
      i % 2 ? '#3ea45a' : '#69c738',
      8,
    )
  }
  scatter(scene, track, willow, grove)
  const blades = [0.12, 0.33, 0.62, 0.91].map((t) => {
    const mill = mount(scene, track, t * track.length, -55, 0)
    mill.rotateY(1.12)
    const s = new Shapes()
    s.cylinder(0, 0, 0, 6, 44, '#fff5cc', 11)
    s.cylinder(0, 26, 0, 0, 10, '#e5524c', 9)
    s.finish(mill)
    const rotor = new T.Group()
    rotor.position.set(0, 18, 8)
    mill.add(rotor)
    const fan = new Shapes()
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI * 0.5
      fan.box(Math.cos(a) * 8, Math.sin(a) * 8, 0, 16, 1, 1, '#773c37').rotation.z = a
      fan.box(Math.cos(a) * 10, Math.sin(a) * 10, 0.6, 11, 3.2, 0.4, '#fff2d6').rotation.z = a
    }
    fan.ball(0, 0, 1, 2, 2, 1.5, '#ffab21')
    fan.finish(rotor)
    return rotor
  })
  const falls = mount(scene, track, section(track, 'Falls') + 50, 0)
  const rocks = new Shapes()
  for (const k of [-1, 1]) {
    rocks.cylinder(k * 34, -4, 0, 14, 82, '#48717b', 19, 8)
    rocks.ball(k * 34, 38, 0, 16, 6, 15, '#58bc47', 9)
    rocks.box(k * 19, 0, 4, 6, 72, 5, '#3edaf3')
    for (let i = 0; i < 8; i++) rocks.ball(k * (17 + i), -5, 6, 3, 2.5, 4, '#c7ffff', 7)
  }
  rocks.box(0, 31, 0, 48, 5, 11, '#4b8599')
  rocks.box(0, 34, 0, 46, 2, 10, '#52dffb')
  rocks.finish(falls)
  const spray = new T.InstancedMesh(
    new T.BoxGeometry(0.52, 5, 0.65),
    new T.MeshBasicMaterial({ color: '#e4ffff' }),
    84,
  )
  falls.add(spray)
  const matrix = new T.Matrix4()
  return (time: number) => {
    for (const rotor of blades) rotor.rotation.z = time * 0.65
    for (let i = 0; i < 84; i++)
      spray.setMatrixAt(
        i,
        matrix.makeTranslation(
          (i % 2 ? 1 : -1) * (16 + (i % 6)),
          33 - ((time * 24 + i * 7) % 41),
          6.6 + Math.sin(i),
        ),
      )
    spray.instanceMatrix.needsUpdate = true
  }
}
