import * as T from 'three'
import { paint, paw, texture } from './surface'
import type { Pilot } from './arena'

// One small instanced draw per active trail. Positions stay fixed in world space
// when the pilot turns. The locker instead moves the floor under the running rig.
export function footsteps(parent: T.Group, kind: number) {
  if (!kind || typeof document === 'undefined') return
  const c = paint(96)
  c.translate(48, 48)
  if (kind === 4) {
    c.scale(48, 48)
    paw(c, '#ffe9a8')
  } else if (kind === 2 || kind === 7) {
    const cloud = c.createRadialGradient(0, 0, 1, 0, 0, 48)
    cloud.addColorStop(0, kind === 2 ? '#cdffff' : '#9681b6')
    cloud.addColorStop(0.55, kind === 2 ? '#48dfff77' : '#54287977')
    cloud.addColorStop(1, '#00000000')
    c.fillStyle = cloud
    c.fillRect(-48, -48, 96, 96)
  } else if (kind === 1) {
    for (const [color, size] of [
      ['#ff4c1a', 1],
      ['#ffde47', 0.55],
    ] as const) {
      c.fillStyle = color
      c.save()
      c.translate(0, 40)
      c.scale(size, size)
      c.beginPath()
      c.moveTo(0, 0)
      c.bezierCurveTo(-57, -6, 5, -58, -13, -86)
      c.bezierCurveTo(25, -65, 8, -39, 30, -43)
      c.quadraticCurveTo(40, -6, 0, 0)
      c.fill()
      c.restore()
    }
  } else if (kind === 6) {
    c.fillStyle = '#ffec66'
    c.beginPath()
    c.moveTo(8, -45)
    for (const [x, y] of [
      [-33, 6],
      [-6, 6],
      [-17, 45],
      [34, -11],
      [8, -11],
      [28, -45],
    ])
      c.lineTo(x, y)
    c.fill()
  } else {
    for (let i = 0; i < 8; i++) {
      c.rotate(2.4)
      c.fillStyle = kind === 3 ? '#ffc03a' : ['#f24e8e', '#73ffdb', '#ffdd55'][i % 3]
      c.fillRect(-4, 7 + i * 3, kind === 3 ? 5 : 10, 15)
    }
  }
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: texture(c),
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
    8,
  )
  mesh.frustumCulled = false
  mesh.count = 0
  parent.add(mesh)
  const marks = Array.from({ length: 8 }, () => ({ point: new T.Vector3(), age: 2, yaw: 0 }))
  const temp = new T.Object3D(),
    inverse = new T.Quaternion()
  let index = 0,
    wait = 0
  return (p: Pilot, dt: number, preview: boolean) => {
    if (p.dead || p.ride >= 0) {
      mesh.count = 0
      for (const mark of marks) mark.age = 2
      return
    }
    wait -= dt
    const flat = kind === 4
    const moving = Math.hypot(p.v.x, p.v.z) > 1.1 && Math.abs(p.v.y) < 0.8 && !p.jet
    if (moving && wait <= 0) {
      const mark = marks[index]
      mark.age = 0
      mark.yaw = parent.rotation.y
      mark.point
        .set(index % 2 ? 0.21 : -0.21, 0.04, 0.16)
        .applyQuaternion(parent.quaternion)
        .add(parent.position)
      index = (index + 1) % marks.length
      wait = flat ? 0.17 : 0.082
    }
    inverse.copy(parent.quaternion).invert()
    let count = 0
    for (const mark of marks) {
      mark.age += dt
      const age = mark.age / (flat ? 1.22 : 0.64)
      if (age >= 1) continue
      const mist = kind === 2 || kind === 7
      temp.position.copy(mark.point).sub(parent.position).applyQuaternion(inverse)
      if (preview) temp.position.z += age * 1.12
      if (!flat) temp.position.y += 0.12 + age * (mist ? 0.42 : 0.71)
      temp.rotation.set(
        flat ? -Math.PI / 2 : -0.26,
        mark.yaw - parent.rotation.y,
        flat ? 0 : age * 0.4,
        'YXZ',
      )
      temp.scale.setScalar((mist ? 0.55 + 0.68 * age : flat ? 0.36 : 0.445) * (1 - age * age))
      temp.updateMatrix()
      mesh.setMatrixAt(count++, temp.matrix)
    }
    mesh.count = count
    if (count) mesh.instanceMatrix.needsUpdate = true
  }
}
