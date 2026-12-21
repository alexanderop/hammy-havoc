import * as T from 'three'
import { grenadeModel } from './grenadeModel'
import { ring, Shapes } from './shapes'
import type { State } from './arena'
import { sound } from './audio'

const mint = '#58ffe1',
  gold = '#ffd050',
  ink = '#193245'
function orb(parent: T.Object3D, color: string) {
  const group = new T.Group()
  parent.add(group)
  const core = new Shapes(),
    cage = new Shapes()
  core.ball(0, 0, 0, 0.46, 0.46, 0.46, color, 20)
  core.lights(group)
  for (let n = 0; n < 12; n++) {
    const a = (n * Math.PI) / 6
    cage.box(
      0.47 * Math.sin(a),
      0,
      0.47 * Math.cos(a),
      0.22,
      0.22,
      0.08,
      n % 3 ? ink : '#f8fbff',
      0.025,
    ).rotation.y = a
  }
  for (const side of [-1, 1]) {
    cage.cylinder(0, side * 0.426, 0, 0.26, 0.1, ink, 0.26, 10)
    cage.cylinder(0, side * 0.483, 0, 0.13, 0.026, '#e1eaf2', 0.13, 8)
  }
  cage.finish(group, true)
  const hoop = ring(group, 0.65, 0.04, 0, color)
  hoop.rotation.x = 0.36
  return group
}

function screen(scene: T.Scene) {
  const group = new T.Group()
  scene.add(group)
  const body = new Shapes(),
    lights = new Shapes()
  body.box(0, 0.28, 0, 1.44, 0.56, 0.5, ink, 0.08)
  for (const side of [-1, 1]) {
    body.box(side * 0.62, 0.19, 0, 0.27, 0.38, 0.86, '#527087', 0.04)
    lights.box(0, 0.33, side * 0.27, 0.86, 0.23, 0.06, '#ff8539', 0.025)
  }
  body.finish(group, true)
  for (let i = -2; i <= 2; i++) {
    for (const height of [0.09, 3.2]) lights.box(i * 1.06, height, 0, 0.99, 0.052, 0.04, mint)
    lights.box(i * 1.06, 2.95, 0, 0.22, 0.045, 0.04, mint)
  }
  for (let i = -2.5; i < 3; i++) lights.box(i * 1.053, 1.64, 0, 0.024, 3.13, 0.026, mint)
  lights.lights(group)
  const panel = new T.Mesh(
    new T.PlaneGeometry(5.3, 3.25),
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      color: '#22b6ee',
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
    }),
  )
  panel.position.y = 1.625
  group.add(panel)
  return { group, panel }
}

export function fieldView(scene: T.Scene, initial: State) {
  const items = initial.supplies?.map((item) => {
    const root = new T.Group()
    scene.add(root)
    root.position.copy(item.p)
    const shield = item.kind === 'shield'
    const color = shield ? mint : '#ff9d37'
    const base = new Shapes()
    base.cylinder(0, -0.75, 0, 0.72, 0.2, ink, 0.89, 8)
    base.finish(root, true)
    const lamp = ring(root, 0.72, 0.085, -0.64, color)
    const model = shield ? orb(root, color) : grenadeModel('pop').group
    if (!shield) {
      model.scale.setScalar(2.6)
      root.add(model)
    }
    return { model, lamp }
  })
  const ball = initial.ball ? orb(scene, gold) : undefined
  const screens: ReturnType<typeof screen>[] = []
  const pulses = initial.players.map(() => {
    const root = new T.Group()
    scene.add(root)
    root.visible = false
    for (let j = 0; j < 3; j++) {
      const hoop = ring(root, 1 - j * 0.12, 0.026, 0, j === 0 ? '#fffbd9' : '#62fff3')
      hoop.rotation.x = 0
      hoop.position.z = j * 0.42
    }
    return root
  })
  const halos = initial.players.map(() => ring(scene, 0.95, 0.067, 0, mint))
  const slugs: T.Mesh[] = []
  return (s: State, id: number, time: number, camera: T.PerspectiveCamera) => {
    items?.forEach(({ model, lamp }, index) => {
      const item = s.supplies?.[index]
      model.visible = lamp.visible = !!item && !item.wait
      model.rotation.y = time * 2
      model.position.y = 0.065 * Math.sin(time * 3 + index)
    })
    if (ball && s.ball) {
      const owner = s.players[s.ball.carrier]
      if (owner?.id === id && owner.first && !owner.dance) {
        const halfHeight = 0.48 * Math.tan((camera.fov * Math.PI) / 360)
        const swing = Math.sin(Math.min(1, owner.meleeTime * 2) * Math.PI)
        ball.position.set(
          halfHeight * Math.min(0.58, camera.aspect * 0.42),
          halfHeight * (-0.82 + swing * 0.3 + Math.sin(time * 3) * 0.024),
          -0.48 - swing * 0.08,
        )
        ball.position.applyMatrix4(camera.matrixWorld)
        ball.scale.setScalar(halfHeight * 0.52)
      } else {
        ball.position.copy(owner?.p ?? s.ball.p)
        if (owner) ball.position.y += owner.crouched ? 2.8 : 3.58
        else ball.position.y += 0.43
        ball.scale.setScalar(1)
      }
      ball.rotation.set(time * 1.4, time * 2, 0.4)
    }
    for (const entry of screens) entry.group.visible = false
    for (const [index, wall] of (s.walls ?? []).entries()) {
      const { group, panel } = (screens[index] ??= screen(scene))
      group.visible = wall.life > 0
      group.position.copy(wall.p)
      group.rotation.y = -wall.yaw
      group.scale.y = Math.min(1, 0.24 + (7 - wall.time) * 10, wall.time * 8)
      panel.material.color.set(wall.life < 55 ? '#ff8e52' : '#19c4fb')
      panel.material.opacity = 0.24 + 0.04 * Math.sin(time * (wall.time < 1.5 ? 31 : 4))
    }
    for (const p of s.players) {
      const halo = halos[p.id]
      halo.visible = !p.dead && !p.kit && !p.alien && p.shield > 90 && p.id !== id
      if (halo.visible) {
        halo.position.copy(p.p)
        halo.position.y += 1.2 + Math.sin(time * 4) * 0.82
      }
      const pulse = pulses[p.id]
      const age = 8 - p.pushTime
      if (!pulse.visible && age < 0.24 && p.id === id) sound('discharge', 0.57, 0, 0.68)
      pulse.visible = age < 0.24
      if (!pulse.visible) continue
      pulse.rotation.set(p.pitch, -p.yaw, 0, 'YXZ')
      pulse.position.copy(p.p)
      pulse.position.y += 1.45
      pulse.translateZ(-1.6 - age * 25)
      pulse.scale.setScalar(0.5 + age * 12)
    }
    for (const slug of slugs) slug.visible = false
    let n = 0
    for (const o of s.orbs) {
      if (o.kind !== 'thorn') continue
      let mesh = slugs[n++]
      if (!mesh) {
        mesh = new T.Mesh(
          new T.OctahedronGeometry(0.115),
          new T.MeshBasicMaterial({ color: '#ffad52' }),
        )
        mesh.scale.z = 3.5
        scene.add(mesh)
        slugs.push(mesh)
      }
      mesh.visible = true
      mesh.position.copy(o.p)
      mesh.lookAt(o.p.x + o.v.x, o.p.y + o.v.y, o.p.z + o.v.z)
    }
  }
}
