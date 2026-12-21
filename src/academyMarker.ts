import { Group, Vector3 } from 'three'
import { Shapes, ring } from './shapes'
import type { View } from './view'
import { len, sub, type Pilot, type Point } from './arena'

// Anything with a place to go can use the marker. Training and campaign goals both fit.
export type Waypoint = {
  mission: { id: string }
  current?: { target?: () => { at: Point; label: string; ring?: boolean } } | undefined
}

function prize(halo: Group) {
  const shape = new Shapes()
  shape.cylinder(0, 0, 0, 0.65, 0.14, '#ffb229', 0.65, 32).rotation.x = Math.PI / 2
  for (const sign of [-1, 1]) {
    shape.cylinder(0, 0, sign * 0.075, 0.56, 0.025, '#6e391c', 0.56, 32).rotation.x = Math.PI / 2
    shape.ball(0, -0.15, sign * 0.09, 0.29, 0.21, 0.05, '#ffe352')
    for (const side of [-1, 1]) {
      shape.ball(side * 0.31, 0.11, sign * 0.09, 0.078, 0.115, 0.045, '#ffdb3b').rotation.z =
        -side * 0.44
      shape.ball(side * 0.12, 0.255, sign * 0.09, 0.09, 0.13, 0.045, '#fff180')
    }
  }
  return shape.lights(halo)
}

export function academyMarker(view: View) {
  const halo = new Group()
  view.scene.add(halo)
  ring(halo, 2, 0.13, 0.16, '#ffd23c')
  const ripple = ring(halo, 1.8, 0.045, 0.19, '#fffac8')
  const coin = prize(halo)
  const screen = new Vector3()
  return (course: Waypoint, me: Pilot, now: number) => {
    const target = course.current?.target?.()
    halo.visible = !!target?.ring
    if (!target) return
    const { at, label } = target
    coin.visible = course.mission.id === 'splash'
    coin.position.y = 1.15 + 0.1 * Math.sin(now * 0.004)
    coin.rotation.y = now * 0.0019
    halo.position.copy(at)
    ripple.scale.setScalar(0.9 + 0.1 * Math.sin(now * 0.005))
    const distance = len(sub(at, me.p))
    if (distance < 2.1) return
    screen.copy(at)
    screen.y += coin.visible ? 2.15 : target.ring ? 1.35 : 2
    screen.project(view.lens)
    const behind = screen.z > 1 || screen.z < -1
    const edge = behind
      ? screen.x > 0
        ? -1
        : 1
      : Math.abs(screen.x) > 0.8
        ? Math.sign(screen.x)
        : 0
    if (!edge && label === 'Mochi' && Math.abs(screen.x) < 0.3 && Math.abs(screen.y) < 0.4) return
    return {
      label,
      distance: Math.round(distance),
      edge,
      x: edge ? 50 + edge * 33 : Math.max(17, Math.min(83, 50 + screen.x * 50)),
      y: edge ? 44 : Math.max(30, Math.min(69, 50 - screen.y * 50 - (target.ring ? 0 : 10))),
    }
  }
}
