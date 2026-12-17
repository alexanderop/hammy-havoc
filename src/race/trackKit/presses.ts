import * as T from 'three'
import { Shapes } from '../../shapes'
import type { Course } from '../tracks/compiler'
import { pressHeight } from '../tracks/definition'
import { mount } from './props'
export function buildPresses(scene: T.Scene, track: Course) {
  const presses = track.presses.map(({ d, x, phase }) => {
    const frame = mount(scene, track, d, 0)
    const structure = new Shapes()
    for (const k of [-1, 1]) structure.box(k * 15, 1, 0, 3, 38, 4, '#3f3452')
    structure.box(0, 19, 0, 34, 4, 5, '#3f3452')
    structure.box(x, 0.06, 0, 9, 0.05, 6, '#fd463b')
    structure.finish(frame)
    const press = new T.Group()
    frame.add(press)
    const s = new Shapes()
    s.cylinder(x, 12, 0, 1.9, 18, '#b1bdd4')
    s.box(x, 3, 0, 8.8, 5.8, 5, '#282339')
    for (let i = -2; i <= 2; i++)
      s.box(x + i * 1.6, 2, 2.55, 0.9, 3, 0.2, '#ffc822').rotation.z = -0.42
    s.box(x, 0.36, 0, 9, 0.6, 5.4, '#ff421c')
    s.finish(press)
    return { press, phase }
  })
  return (clock: number) => {
    for (const { press, phase } of presses) press.position.y = pressHeight(clock, phase)
  }
}
