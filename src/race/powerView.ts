import * as T from 'three'
import { Shapes } from '../shapes'
import { plume } from '../aircraft'
import type { Course } from './tracks/compiler'
import { cards, type Power } from './powerDeck'
import { charges, maxOrbs, orbKinds } from './racePowers'
import type { Driver, Race } from './simulation'

// A miniature of the same pickup travels down the road when released.
export function powerModel(name: Power) {
  const s = new Shapes()
  const color = cards[name][1]
  function ring(radius: number, edge: string, z = 0) {
    return s.piece(new T.TorusGeometry(radius, 0.048, 6, 20), 0, 0, z, edge)
  }
  if (name === 'Crown') {
    s.cylinder(0, -0.1, 0, 0.34, 0.32, color, 0.28)
    ring(0.31, '#ffec54').rotation.x = Math.PI / 2
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      s.cylinder(Math.sin(a) * 0.29, 0.14, Math.cos(a) * 0.29, 0.028, 0.41, '#ffe234', 0.15, 5)
    }
  } else if (name === 'Storm' || name === 'Trio' || name === 'Fever') {
    for (const k of [-1, 1]) {
      s.cylinder(k * 0.093, k * 0.177, 0, 0.014, 0.5, color, 0.16, 5).rotation.z =
        k > 0 ? -0.45 : Math.PI - 0.45
    }
    ring(0.39, '#fff8ce')
  } else if (name === 'Ghost' || name === 'Ink') {
    s.ball(0, 0.06, 0, 0.32, 0.36, 0.27, color)
    for (const x of [-1, 0, 1]) s.ball(x * 0.2, -0.2, 0, 0.108, 0.21, 0.137, color, 8)
    for (const x of [-1, 1]) s.ball(x * 0.117, 0.09, 0.25, 0.052, 0.093, 0.03, '#292053', 8)
  } else if (name === 'Comet' || name === 'Vault') {
    s.ball(0, 0, 0, 0.17, 0.47, 0.17, '#e3ffff')
    s.ball(0, 0.14, 0.12, 0.12, 0.14, 0.09, '#0873d7')
    for (const k of [-1, 1])
      s.box(k * 0.18, -0.16, 0, 0.14, 0.41, 0.1, color, 0.04).rotation.z = k * 0.59
    s.cylinder(0, -0.45, 0, 0.13, 0.32, '#ffbc38', 0.01)
  } else if (name === 'Bloom' || name === 'Chomp') {
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7
      s.ball(Math.cos(a) * 0.265, Math.sin(a) * 0.265, 0, 0.15, 0.15, 0.12, color, 8)
    }
    s.ball(0, 0, 0.05, 0.24, 0.24, 0.17, '#fff473')
    if (name === 'Chomp') s.box(0, 0, 0.22, 0.35, 0.13, 0.08, '#271649', 0.035)
  } else if (name === 'Echo' || name === 'Orbit') {
    ring(0.36, color)
    ring(0.21, '#fff').rotation.y = 0.7
    s.ball(0, 0, 0, 0.13, 0.13, 0.13, color)
  } else {
    s.ball(0, 0, 0, 0.31, 0.31, 0.31, '#261e50')
    ring(0.3, color, 0.055).rotation.x = 1.19
    ring(0.3, color, -0.055).rotation.x = -1.19
    for (const k of [-1, 1]) s.ball(0, 0, k * 0.28, 0.16, 0.16, 0.086, color, 10)
    if (name === 'Mine') s.box(0, 0.33, 0, 0.13, 0.16, 0.13, '#fff6b8')
    if (name === 'Volley' || name === 'Swarm') ring(0.425, '#fff')
  }
  return s.lights(new T.Group())
}

export function roadPowers(scene: T.Scene, { gap, pose }: Course) {
  const models = orbKinds.map((kind) => {
    const model = powerModel(kind)
    const mesh = new T.InstancedMesh(model.geometry, model.material, maxOrbs)
    mesh.frustumCulled = false
    scene.add(mesh)
    return { kind, mesh }
  })
  const temp = new T.Object3D()
  return (state: Race, p: Driver) => {
    for (const { mesh, kind } of models) {
      mesh.count = 0
      if (p.finish) continue
      for (const o of state.orbs) {
        if (o.kind !== kind || Math.abs(gap(p.d, o.d)) > 165) continue
        const crown = kind === 'Crown'
        const blast = kind === 'Mine' && o.age >= 1.32
        const h = crown
          ? 3.9 + Math.sin(o.age * 13) * 0.45
          : kind === 'Bloom'
            ? 0.55 + Math.abs(Math.sin(o.age * 9))
            : 0.87
        const frame = pose(o.d, o.x, h)
        temp.position.copy(frame.position)
        temp.quaternion.copy(frame.rotation)
        temp.rotateY(o.age * 9)
        if (!crown) temp.rotateZ(o.age * 8)
        temp.scale.setScalar(blast ? 3 + 12 * Math.sin((o.age - 1.32) * 9) : crown ? 3.2 : 2)
        temp.updateMatrix()
        mesh.setMatrixAt(mesh.count++, temp.matrix)
      }
      if (mesh.count) mesh.instanceMatrix.needsUpdate = true
    }
  }
}

function cometPod(root: T.Group, { bendAt }: Course) {
  const pod = new T.Group()
  const s = new Shapes()
  const wind = { value: 0 }
  const jets: T.Mesh[] = []
  s.ball(0, 0, 0, 1.22, 0.92, 2.52, '#2948a2', 24)
  s.ball(0, 0.19, -0.25, 1.16, 0.88, 2.28, '#efffff', 24)
  s.ball(0, 0.65, -0.25, 0.85, 0.78, 1.43, '#103378', 20)
  s.ball(0, 0.82, -0.28, 0.82, 0.67, 1.31, '#24caff', 20)
  for (const k of [-1, 1]) {
    s.box(k * 1.26, 0, 0.6, 2.3, 0.2, 1.27, '#fff', 0.08).rotation.y = -k * 0.59
    s.box(k * 1.38, 0, 1.06, 2.1, 0.22, 0.32, '#ff9b23', 0.08).rotation.y = -k * 0.59
    s.box(k * 1.34, 0.59, 1.5, 0.18, 1.36, 0.87, '#385afe', 0.08).rotation.z = -k * 0.38
    s.box(k * 1.56, 1.2, 1.5, 0.21, 0.16, 0.9, '#89ffff', 0.05)
    s.ball(k * 0.76, 0, 0.71, 0.59, 0.61, 1.52, '#1c2263')
    for (const [z, r, c] of [
      [1.95, 0.49, '#49faff'],
      [2.05, 0.41, '#1365ec'],
      [2.14, 0.33, '#f5ffff'],
    ] as const)
      s.cylinder(k * 0.76, 0, z, r, 0.16, c, r, 20).rotation.x = Math.PI / 2
    const jet = plume(1, 0.57, '#58fcff', wind, true)
    jet.rotation.x = -Math.PI / 2
    jet.position.set(k * 0.76, 0, 2.14)
    pod.add(jet)
    jets.push(jet)
  }
  s.finish(pod, true)
  root.add(pod)
  return (car: Driver, time: number, amount: number) => {
    pod.visible = !!car.comet
    if (!car.comet) return
    wind.value = time * 12
    pod.position.y = car.air + 1.67 + Math.sin(time * 8) * 0.1
    pod.rotation.z = -Math.tanh(bendAt(car.d + 16) * 50) * 0.55
    pod.rotation.x = 0.08 + Math.sin(time * 6) * 0.032
    pod.scale.setScalar(amount * (1 + 0.2 * Math.sin(amount * Math.PI)))
    for (const jet of jets) jet.scale.y = 4.8 + 0.7 * Math.sin(time * 38)
  }
}

export function kartPowers(root: T.Group, group: T.Group, track: Course) {
  let fly: ReturnType<typeof cometPod> | undefined
  let liftOff = 0
  let flower: T.Mesh | undefined
  let gems: T.InstancedMesh | undefined
  const temp = new T.Object3D()
  return (p: Driver, time: number, dt: number) => {
    if (p.comet) fly ??= cometPod(root, track)
    liftOff = p.comet ? Math.min(1, liftOff + dt * 5) : 0
    const amount = Math.min(liftOff, p.comet * 5)
    fly?.(p, time, amount)
    group.visible = amount < 1
    group.scale.setScalar((1 - amount) * (p.shock ? 0.61 + 0.03 * Math.sin(time * 21) : 1))
    if (p.chomp && !flower) {
      flower = powerModel('Chomp')
      group.add(flower)
    }
    if (flower) {
      flower.visible = !!p.chomp
      const bite = Math.max(0, Math.cos(p.chomp * 2.5 * Math.PI))
      flower.position.set(0, 1.8 + bite * 0.32, -2.36 - bite * 2.1)
      flower.rotation.z = time * 3
      flower.scale.setScalar(2.4 + bite)
    }
    const remaining = p.power === 'Trio' ? charges(p) : 0
    if ((p.orbit || remaining) && !gems) {
      gems = new T.InstancedMesh(new T.OctahedronGeometry(0.32), new T.MeshBasicMaterial(), 8)
      for (let i = 0; i < 8; i++) gems.setColorAt(i, new T.Color().setHSL(i / 8, 1, 0.7))
      gems.frustumCulled = false
      group.add(gems)
    }
    if (gems) {
      gems.count = p.orbit ? Math.ceil(p.orbit / 0.7) : remaining
      for (let i = 0; i < gems.count; i++) {
        const a = i * Math.PI * 0.25 + time * 3
        temp.position.set(Math.sin(a) * 2.65, 1.35 + 0.6 * Math.sin(a * 2), Math.cos(a) * 2.65)
        if (!p.orbit) temp.position.set((i - (remaining - 1) / 2) * 0.73, 1.38, 2.1)
        temp.rotation.set(a, a, time * 5)
        temp.updateMatrix()
        gems.setMatrixAt(i, temp.matrix)
      }
      if (gems.count) gems.instanceMatrix.needsUpdate = true
    }
  }
}
