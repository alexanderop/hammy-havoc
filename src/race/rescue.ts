import * as T from 'three'
import { Shapes } from '../shapes'
import { recoveryTime, type Driver } from './simulation'

// A small tow drone catches the kart with a cone of light. Its animation
// follows the recovery clock, including when a room skips the initial drop.
export function rescueDrone(root: T.Group) {
  const drone = new T.Group()
  const shell = new Shapes()
  const lit = new Shapes()
  shell.ball(0, 0, 0, 0.93, 0.52, 0.69, '#ffb230')
  shell.ball(0, 0.01, 0.31, 0.79, 0.45, 0.46, '#12123c')
  shell.cylinder(0, -0.36, 0, 0.65, 0.22, '#1c1c47', 0.55, 20)
  lit.cylinder(0, -0.51, 0, 0.5, 0.13, '#43ffff', 0.59, 20)
  for (const k of [-1, 1]) {
    shell.ball(k * 0.57, 0.38, 0, 0.26, 0.27, 0.18, '#ffb230')
    shell.ball(k * 0.57, 0.4, 0.08, 0.16, 0.16, 0.14, '#ff6377')
    lit.ball(k * 0.27, 0.04, 0.748, 0.076, 0.137, 0.041, '#88ffff', 10)
    shell.box(k * 1.07, 0, 0, 0.89, 0.14, 0.4, '#ffc946', 0.06)
    shell.cylinder(k * 1.45, 0, 0, 0.36, 0.27, '#494578', 0.28)
    lit.cylinder(k * 1.45, -0.18, 0, 0.28, 0.11, '#54ffff', 0.2)
  }
  shell.finish(drone, true)
  lit.lights(drone)
  const beam = new T.Mesh(
    new T.CylinderGeometry(0.54, 2.1, 3.98, 28, 1, true),
    new T.MeshBasicMaterial({
      color: '#3ce7ff',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  beam.position.y = -2.51
  drone.add(beam)
  const ring = new T.Mesh(
    new T.TorusGeometry(1, 0.025, 5, 32),
    new T.MeshBasicMaterial({ color: '#64ffff' }),
  )
  ring.rotation.x = Math.PI / 2
  drone.add(ring)
  root.add(drone)
  return (p: Driver, time: number) => {
    drone.visible = !!p.fall
    if (!p.fall) return
    const age = recoveryTime - p.fall
    const approach =
      1 - T.MathUtils.smoothstep(age, 0, 0.32) + 1 - T.MathUtils.smoothstep(p.fall, 0, 0.24)
    drone.position.set(0, p.air + 4.54 + 4 * approach, 0)
    drone.rotation.z = 0.052 * Math.sin(time * 11)
    const wave = (age * 3) % 1
    ring.position.y = -0.59 - wave * 3.83
    ring.scale.setScalar(0.53 + wave * 1.55)
    beam.material.opacity = (1 - approach) * 0.16
  }
}
