import type * as T from 'three'
import { baby } from '../parade'
import { spaceRex } from '../chompView'
import { face, talkingMouth } from '../face'
import { pivot, Sculpt } from '../sculpt'
import { vehicleModel } from '../motors'
import { garage, nest, parking, locals, type Morning } from './mission'

export function resident(scene: T.Object3D, x: number, z: number, coat: string, name?: string) {
  const root = pivot(scene, x, 0, z)
  const head = pivot(root, 0, 1.96, 0)
  const s = new Sculpt(0.75)
  const dark = '#1e3547',
    cream = '#fff0c8'
  s.oval(0, 0, 0, 0.78, 0.68, 0.67, coat)
  const mask = face(head, s, cream, dark, name ? 'talk' : 'smile')
  for (const k of [-1, 1]) {
    s.ball(k * 0.54, 0.47, 0, 0.24, 0.24, 0.15, '#ed924b')
    s.ball(k * 0.54, 0.47, -0.1, 0.16, 0.17, 0.08, '#ffae9b')
    s.cylinder(k * 0.725, -0.04, 0, 0.23, 0.16, dark).rotation.z = Math.PI / 2
    s.ball(k * 0.285, 0.48, -0.47, 0.26, 0.18, 0.13, dark)
    s.ball(k * 0.285, 0.49, -0.53, 0.21, 0.14, 0.12, '#26c8e6')
  }
  s.bake(head)
  const speak = name ? talkingMouth(head, s) : undefined
  s.oval(0, 0.86, 0, 0.52, 0.62, 0.44, coat)
  s.cylinder(0, 1.31, 0, 0.48, 0.21, cream)
  s.box(0, 0.88, -0.43, 0.045, 0.67, 0.06, dark)
  s.box(0.23, 0.98, -0.438, 0.22, 0.11, 0.08, cream, 0.03)
  s.box(0, 0.91, 0.39, 0.82, 0.83, 0.44, dark, 0.13)
  for (const k of [-1, 1]) {
    s.oval(0.26 * k, 0.22, -0.07, 0.24, 0.23, 0.34, dark)
    s.ball(0.27 * k, 0.29, -0.16, 0.19, 0.09, 0.19, cream)
  }
  s.bake(root)
  const arms = [-1, 1].map((k) => {
    const arm = pivot(root, k * 0.48, 1.15, 0)
    s.oval(0, -0.22, 0, 0.17, 0.32, 0.17, coat)
    s.ball(0, -0.52, 0, 0.17, 0.17, 0.18, cream)
    s.bake(arm)
    return arm
  })
  return (
    m: {
      x: number
      z: number
      time: number
      stage: number
      dialogue: { speaker: string } | undefined
    },
    level: number,
  ) => {
    root.rotation.y = Math.atan2(x - m.x, z - m.z)
    const t = m.time + x
    mask.material.uniforms['blink'].value = Math.max(
      0.05,
      Math.min(1, Math.abs(((t + 100) % 4) - 2) * 14),
    )
    const open = m.dialogue?.speaker === name ? level : 0
    speak?.(open, t)
    head.rotation.x = open * 0.06
    head.rotation.z = 0.065 * Math.sin(t * 2)
    head.position.y = 1.96 + 0.03 * Math.sin(t * 3)
    arms[0].rotation.z = m.stage === 0 && name === 'Pip' ? -2.35 + 0.32 * Math.sin(6 * t) : -0.31
    arms[1].rotation.z = 0.34 + 0.12 * Math.sin(t * 2)
  }
}
export function crew(scene: T.Scene) {
  const pilots = locals.map(({ x, z }, i) =>
    resident(scene, x, z, ['#f66b21', '#13a893', '#4966c9'][i], ['Pip', 'Market keeper'][i]),
  )
  const buggy = vehicleModel('buggy').group
  scene.add(buggy)
  const rexRoot = pivot(scene, 37, 0, -25)
  rexRoot.rotation.y = 1.28
  const rex = spaceRex(rexRoot)
  const herd = Array.from({ length: 6 }, () => baby(scene))
  return (m: Morning, level: number) => {
    for (const pilot of pilots) pilot(m, level)
    const car = m.driving ? m : m.stage < 2 ? garage : parking
    buggy.position.set(car.x, 0, car.z)
    buggy.rotation.y = m.driving ? -m.yaw : 0
    rex.head.rotation.x = 0.1 * Math.sin(m.time * 1.8)
    rex.jaw.rotation.x = -0.14 - 0.09 * Math.sin(m.time * 4)
    rex.tail.rotation.y = 0.32 * Math.sin(m.time)
    for (const [i, { root, feet }] of herd.entries()) {
      const moving = i === 5 && m.stage === 4
      const t = m.time * 4 + i
      const target =
        i === 5 && m.stage <= 4
          ? m.follower
          : { x: nest.x - 3 + (i % 3) * 1.69, z: nest.z + 1 + Math.floor(i / 3) * 1.55 }
      root.position.set(target.x, 0.075 * Math.abs(Math.sin(t)), target.z)
      root.rotation.y = Math.atan2(target.x - m.x, target.z - m.z)
      root.rotation.z = 0.05 * Math.cos(t)
      for (const [j, foot] of feet.entries())
        foot.rotation.x = moving ? Math.sin(t * 3 + j * Math.PI) * 0.52 : 0
    }
  }
}
