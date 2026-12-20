import * as T from 'three'
import { Shapes } from '../../shapes'
import { coated } from '../../rendering/finishes'
import { both, team, ivory, marine, gold, blue, coral, skyBlue } from './deck'
import { pool } from './definition'
import { paint, texture } from '../../surface'

export function resort(scene: T.Scene, r: number, d: number) {
  const lamps = new Shapes()
  const hotel = new Shapes(),
    rails = new Shapes(),
    glass = new Shapes(),
    fabric = new Shapes(),
    trim = new Shapes()
  for (const sign of both) {
    const z = sign * (d + 6),
      accent = team(sign)
    // Stepped hotel wings frame the sky above the club sign.
    for (const side of both) {
      const x = side * (r * 0.64)
      const levels = sign * side > 0 ? 3 : 2
      hotel.box(x, 6 + levels * 1.76, z, 14, 4 + levels * 3.52, 6, ivory, 0.18)
      for (let i = 0; i < levels; i++) {
        const y = 8.1 + i * 3.52
        hotel.box(x, y, z - sign * 3.4, 14.4, 0.28, 2.4, '#fff9e6')
        hotel.box(x, y + 0.22, z - sign * 4.54, 14.3, 0.16, 0.13, '#ed8656')
        for (let j = -1; j <= 1; j++) {
          const u = x + j * 4.45
          hotel.box(u, y + 1.25, z - sign * 3.05, 3.54, 2.55, 0.18, '#174576')
          hotel.cylinder(u, y + 2.46, z - sign * 3.05, 1.77, 0.18, '#174576', 1.77, 22).rotation.x =
            Math.PI / 2
          hotel.box(u, y + 1.42, z - sign * 3.18, 0.09, 2.7, 0.1, ivory)
          hotel.box(u - 1.08, y + 1.28, z - sign * 3.17, 0.54, 2.52, 0.1, '#4ab6c7')
          for (const k of both)
            hotel.cylinder(u + k * 2.08, y + 1.73, z - sign * 3.86, 0.19, 3.46, ivory)
          hotel.box(u, y + 1.12, z - sign * 4.42, 4.16, 0.11, 0.14, ivory)
          glass.box(u, y + 0.67, z - sign * 4.4, 4, 0.86, 0.06, skyBlue)
          if ((j + i) % 2 === 0)
            for (let k = -3; k <= 3; k++)
              fabric.box(
                u + 0.53 * k,
                y + 2.93,
                z - sign * 3.94,
                0.535,
                0.1,
                1.92,
                k % 2 ? ivory : accent,
              ).rotation.x = -sign * 0.31
        }
      }
      hotel.box(x, 8.1 + levels * 3.52, z, 14.7, 0.54, 6.8, '#ec7852', 0.24)
      hotel.box(x, 8.56 + levels * 3.52, z, 13.8, 0.44, 6.1, '#ffb363', 0.18)
    }
    // Folded towels and shower fittings on the outside of the side lockers.
    for (let i = 0; i < 3; i++) {
      fabric.box(
        sign * (r - 5.8),
        4.21 + i * 0.19,
        -2 * sign,
        1.24,
        0.19,
        1.8,
        [skyBlue, ivory, accent][i],
        0.08,
      )
    }
    const sx = sign * (r - 4.49)
    for (const u of [-2, 1.8]) {
      rails.cylinder(sx, 1.77, u, 0.046, 3.54, '#cee4ed')
      rails.cylinder(sx + sign * 0.31, 3.54, u, 0.05, 0.69, ivory).rotation.z = Math.PI / 2
      rails.cylinder(sx + sign * 0.65, 3.48, u, 0.28, 0.11, '#dae9f3')
      rails.ball(sx, 1.42, u, 0.14, 0.14, 0.14, accent)
    }
    for (let i = 0; i < 4; i++) {
      const x = sign * (pool.x - 1.03)
      rails.cylinder(x, -0.1 - i * 0.245, sign * 2, 0.054, 1.18, ivory).rotation.x = Math.PI / 2
    }
    for (const k of both)
      rails.cylinder(sign * (pool.x - 1.03), -0.42, sign * 2 + k * 0.57, 0.074, 0.85, ivory)
    for (let j = -12; j <= 12; j++) {
      trim.box(sign * (pool.x + 0.25), 0.027, j, 0.46, 0.085, 0.982, ivory, 0.035)
    }
    for (let j = -8; j <= 8; j++)
      trim.box(j, 0.027, sign * (pool.z + 0.24), 0.98, 0.085, 0.42, ivory, 0.035)
    for (const x of [-4, 0, 4]) {
      trim.cylinder(x, -1.03, sign * 7.7, 0.27, 0.03, marine)
      for (let i = -2; i <= 2; i++)
        trim.box(x + i * 0.078, -1.007, sign * 7.7, 0.031, 0.018, 0.38, '#9bdae0')
    }
    for (const z of [-9, -4, 0, 4, 9]) {
      // Recessed floor lamps follow the sloping outer lane.
      const x = sign * 7.04
      trim.cylinder(x, -0.936, z, 0.225, 0.035, marine)
      lamps.cylinder(x, -0.91, z, 0.16, 0.03, '#aaffff')
    }
    // A high rescue chair looks over the deck from behind the end parapet.
    const guard = sign * (d + 1.5)
    for (const k of both) {
      rails.cylinder(k * 0.78, 8.52, guard, 0.085, 3.8, ivory)
      rails.cylinder(k * 0.78, 8.52, guard - sign * 0.95, 0.085, 3.8, ivory)
    }
    for (let step = 0; step < 6; step++)
      rails.box(0, 7.63 + step * 0.38, guard - sign * 0.95, 1.6, 0.09, 0.16, ivory)
    trim.box(0, 9.98, guard - sign * 0.44, 2, 0.19, 1.45, coral, 0.07)
    trim.box(0, 10.64, guard, 2, 1.26, 0.23, coral, 0.09)
    trim.box(0, 10.64, guard - sign * 0.13, 0.85, 0.25, 0.06, ivory)
    trim.box(0, 10.64, guard - sign * 0.14, 0.25, 0.85, 0.06, ivory)
    rails.cylinder(0, 11.43, guard + sign * 0.44, 0.07, 3.2, ivory)
    for (let j = 0; j < 12; j++)
      fabric.piece(
        new T.CylinderGeometry(0.09, 2.38, 0.74, 2, 1, false, (j * Math.PI) / 6, Math.PI / 6),
        0,
        12.76,
        guard,
        j % 2 ? ivory : coral,
      )
    // A striped juice counter on the spectator promenade, outside collision.
    const bar = sign * (r + 2.5)
    hotel.box(bar, 8.72, 0, 4, 2.55, 11, '#ffce83')
    for (let i = -8; i <= 8; i++)
      fabric.box(
        bar - sign * 0.78,
        10.3,
        i * 0.7,
        5,
        0.25,
        0.71,
        i % 2 ? ivory : skyBlue,
      ).rotation.z = sign * 0.14
    const c = paint(512, 128)
    c.fillStyle = marine
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = gold
    c.font = 'italic 900 78px sans-serif'
    c.textAlign = 'center'
    c.fillText('SUN BAR', 256, 94)
    const signboard = new T.Mesh(
      new T.PlaneGeometry(6.7, 1.68),
      new T.MeshBasicMaterial({ map: texture(c) }),
    )
    signboard.position.set(bar - sign * 2.08, 8.72, 0)
    signboard.rotation.y = (-sign * Math.PI) / 2
    scene.add(signboard)
  }
  lamps.lights(scene)
  const exterior = hotel.finish(scene)
  exterior.castShadow = false
  coated(rails, scene, 'steel')
  coated(trim, scene, 'enamel')
  coated(fabric, scene, 'canvas')
  const panes = coated(glass, scene, 'glass')
  const ball = new Shapes()
  for (let j = 0; j < 8; j++)
    ball.piece(
      new T.SphereGeometry(0.37, 8, 14, (j * Math.PI) / 4, Math.PI / 4),
      0,
      0,
      0,
      [coral, ivory, blue, ivory, gold, ivory, skyBlue, ivory][j],
    )
  const toy = coated(ball, scene, 'enamel')
  const tube = new Shapes()
  for (let j = 0; j < 8; j++)
    tube.piece(
      new T.TorusGeometry(0.61, 0.19, 12, 10, Math.PI / 4)
        .rotateZ((j * Math.PI) / 4)
        .rotateX(Math.PI / 2),
      0,
      0,
      0,
      j % 2 ? ivory : coral,
    )
  const ring = coated(tube, scene, 'enamel')
  // One moving flock circling above the stands, outside the playable volume.
  const birds = new Shapes()
  for (let i = 0; i < 5; i++) {
    const y = 19 + Math.sin(i) * 1.5
    for (const sign of both) {
      birds.box(
        i * 2.2 + sign * 0.34,
        y,
        32 + Math.abs(i - 2) * 2.5,
        0.76,
        0.072,
        0.27,
        '#364767',
      ).rotation.z = sign * 0.38
      birds.box(
        i * 2.2 + sign * 0.94,
        y + 0.06,
        32 + Math.abs(i - 2) * 2.5,
        0.53,
        0.06,
        0.16,
        '#364767',
      ).rotation.z = -sign * 0.31
    }
  }
  const flock = birds.finish(scene)
  flock.castShadow = false
  const drips = new T.InstancedMesh(
    new T.SphereGeometry(0.035, 6, 4),
    new T.MeshBasicMaterial({ color: 0xbfffff }),
    24,
  )
  const pose = new T.Object3D()
  drips.frustumCulled = false
  scene.add(drips)
  function ambience(time: number, enabled: boolean) {
    flock.visible = drips.visible = enabled
    if (!enabled) return
    flock.rotation.y = time * 0.095
    flock.position.y = Math.sin(time * 1.3) * 0.51
    for (let j = 0; j < 24; j++) {
      const sign = j % 2 ? 1 : -1
      const phase = (time * 0.74 + j * 0.381) % 1
      const board = j < 6
      const height = board ? 3.07 : 3.4
      pose.position.set(
        board ? sign * 5.04 : sign * (r - 3.84) + 0.17 * Math.sin(j * 3),
        height * (1 - phase * phase),
        board ? sign * 5.6 + 0.7 * Math.sin(j) : (j % 4 < 2 ? -2 : 1.8) + 0.18 * Math.cos(j),
      )
      pose.scale.set(0.74, 1 + phase * 2, 0.74)
      pose.updateMatrix()
      drips.setMatrixAt(j, pose.matrix)
    }
    drips.instanceMatrix.needsUpdate = true
  }
  return {
    toy,
    ring,
    ambience,
    details: (enabled: boolean) => {
      panes.visible = toy.visible = ring.visible = enabled
    },
  }
}
