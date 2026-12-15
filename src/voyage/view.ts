import * as T from 'three'
import { clamp, type Point } from '../arena'
import { Shapes, ring } from '../shapes'
import { pivot, dispose } from '../sculpt'
import { shuttle } from '../shuttle'
import { vehicleModel } from '../motors'
import { baby, saucer } from '../parade'
import { princess } from '../princess'
import { resident } from '../marigold/crew'
import { heading, mix, offset, range } from './routes'
import { sky } from './sky'
import { terrain } from './terrain'
import { scenes } from './scenes'
import type { Journey } from './journey'
import { dialogue } from './dialogue'

const gold = '#ffbd34',
  mint = '#59ffec',
  danger = '#ff4756'
function position(o: T.Object3D, p: Point, y = 0) {
  o.position.set(p.x, p.y + y, p.z)
}
function actor(g: T.Group, m: Journey) {
  const name = m.goal.cast
  if (!name || name === 'Chomp') return
  const place = offset(m.goal, m.route.yaw, -1.7, 1.4)
  const group = pivot(g, 0, place.y, 0)
  const talk = m.goal.voice ? dialogue[m.goal.voice] : undefined
  if (name === 'Nova') {
    const model = princess()
    group.add(model.root)
    model.root.position.set(place.x, 0, place.z)
    return (open: number) => {
      model.root.rotation.y = -heading(place, m.p)
      model.animate(m.clock, { id: 1, open: talk?.speaker === 'Nova' ? open : 0, age: m.age })
    }
  }
  const role = name === 'Keeper' ? 'Market keeper' : name === 'Family' ? 'Archivist' : name
  const residentView = resident(
    group,
    place.x,
    place.z,
    name === 'Pip' ? '#ff7b32' : name === 'Bramble' ? '#465978' : '#00b299',
    role,
  )
  return (open: number) =>
    residentView({ x: m.p.x, z: m.p.z, time: m.clock, stage: 0, dialogue: talk }, open)
}
function section(g: T.Group, m: Journey) {
  const { chapter, stage } = m
  const lights = terrain(g, chapter, stage, m.side)
  if (m.goal.fork && !m.forked) terrain(g, chapter, stage, -1)
  const update = scenes(g, m)
  const cast = actor(g, m)
  const gates = m.route.gates.map((point, i) => {
    const size = m.mode === 'shuttle' ? 8 : 4
    const mesh = new T.Mesh(
      new T.TorusGeometry(size, 0.22, 7, 48),
      new T.MeshBasicMaterial({ color: mint }),
    )
    position(mesh, point)
    mesh.rotation.y = -heading(m.route.points[i], m.route.points[i + 2])
    g.add(mesh)
    return mesh
  })
  const hazards = m.route.danger.map((_, i) => {
    const { radius, sweep, angle } = m.obstacle(i)
    const s = new Shapes(),
      root = pivot(g)
    if (sweep) {
      s.box(0, 0.67, 0, m.route.wide * 2, 0.47, 0.37, danger)
      for (const k of [-1, 1]) s.box(k * m.route.wide, 0.93, 0, 0.84, 2, 1.2, '#ffb349')
      s.lights(root)
      root.rotation.y = -angle
    } else {
      s.ball(0, 0, 0, radius, radius * 0.9, radius, '#643948', 7)
      s.piece(new T.TorusGeometry(radius, 0.14, 6, 16), 0, 0, 0, danger)
      s.finish(root)
    }
    return root
  })
  const crew = m.activeCrew
    ? m.route.crew.map((p, i) => {
        const root = pivot(g, p.x, p.y, p.z)
        if (m.goal.port) {
          for (const k of [-1, 1]) baby(root).root.position.x = k * 0.67
        } else {
          const person = resident(root, 0, 0, ['#f67227', '#259acb', '#ce5591'][i])
          person({ x: 0, z: 1, time: 0, stage: 0, dialogue: undefined }, 0)
        }
        ring(root, 2.1, 0.3, 0.14, mint)
        const light = new Shapes()
        light.box(0, 6, 0, 0.09, 6, 0.09, mint)
        light.box(0, 9, 0, 0.94, 0.94, 0.94, mint).rotation.z = 0.76
        light.lights(root)
        return root
      })
    : []
  return (open: number) => {
    update()
    if (lights && chapter.id === 6 && stage === 8)
      lights.material.color.setScalar(Math.max(0, 1 - m.age / 4))
    cast?.(m.voice === m.goal.voice ? open : 0)
    for (const [i, p] of crew.entries()) {
      p.visible = !m.people.includes(i)
      p.rotation.y = -heading(m.route.crew[i], m.p)
    }
    for (const [i, mesh] of gates.entries()) {
      mesh.visible = i >= m.gate
      mesh.material.color.set(i === m.gate ? gold : mint)
    }
    for (const [i, h] of hazards.entries()) {
      const { p, radius, sweep } = m.obstacle(i)
      position(h, p, sweep ? 0 : radius)
      if (!sweep) h.rotation.set(m.clock * 0.31, m.clock, i)
    }
  }
}
export function voyageView(canvas: HTMLCanvasElement, m: Journey, color: string) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(69, 1, 0.085, 1550)
  const weather = sky(scene, m.chapter.id)
  const keyMarker = ring(scene, 3.55, 0.23, 0.1, gold)
  const guide = ring(scene, 1.15, 0.15, 0.1, mint)
  const card = pivot(scene)
  const paper = new Shapes()
  paper.box(0, 0, 0, 1.54, 1.12, 0.12, gold, 0.06)
  paper.box(0, 0, 0, 1.34, 0.92, 0.15, '#fffce7')
  paper.box(-0.31, 0, 0, 0.52, 0.78, 0.17, '#22c4db')
  for (let j = 0; j < 3; j++) paper.box(0.31, (j - 1) * 0.22, 0, 0.43, 0.08, 0.19, '#9b4e23')
  paper.finish(card)
  ring(card, 1.48, 0.09, 0, gold)
  const buggy = vehicleModel('buggy').group
  const wind = { value: 0 }
  const plane = shuttle(wind)
  const stripe = new Shapes()
  for (const k of [-1, 1]) stripe.box(k * 1.63, 0.22, 0.9, 1.48, 0.071, 0.26, color)
  stripe.lights(plane)
  scene.add(buggy, plane)
  const drones = Array.from({ length: 4 }, () => saucer(scene))
  const shots = Array.from({ length: 6 }, () => {
    const orb = new T.Mesh(
      new T.SphereGeometry(0.47, 10, 7),
      new T.MeshBasicMaterial({ color: danger }),
    )
    scene.add(orb)
    return { orb, zone: ring(scene, 3.4, 0.2, 0.1, danger) }
  })
  const beam = new T.Mesh(
    new T.BoxGeometry(0.09, 0.09, 1),
    new T.MeshBasicMaterial({ color: mint }),
  )
  scene.add(beam)
  const projection = new T.Vector3()
  let area: T.Group | undefined,
    animate: ReturnType<typeof section> | undefined,
    previous = ''
  function resize() {
    camera.aspect = canvas.clientWidth / canvas.clientHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(
      Math.min(
        window.devicePixelRatio,
        Math.sqrt(1_500_000 / (canvas.clientWidth * canvas.clientHeight)),
      ),
    )
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
  }
  resize()
  window.addEventListener('resize', resize)
  function draw(open: number) {
    const key = [m.stage, m.forked, m.side].join('/')
    if (key !== previous) {
      if (area) {
        scene.remove(area)
        dispose(area)
      }
      area = pivot(scene)
      animate = section(area, m)
      previous = key
    }
    animate?.(open)
    const t = m.clock,
      p = m.p,
      yaw = m.yaw,
      fly = m.mode === 'shuttle'
    plane.visible = fly
    buggy.visible = m.mode === 'buggy' || !!m.parked
    const ride = fly ? plane : buggy
    position(ride, p, fly ? 1.1 + Math.sin(t * 3) * 0.14 : 0)
    ride.rotation.set(0, -yaw, fly ? -0.13 * Math.sin(t * 1.4) : 0, 'YXZ')
    if (m.parked) {
      position(buggy, m.parked)
      buggy.rotation.y = -m.route.yaw
    }
    wind.value = t
    const chase = fly ? 11 : m.riding ? 7 : 0
    const eye = offset(p, yaw, 0, -chase)
    position(camera, eye, fly ? 5.1 : m.riding ? 4.7 : 2.08)
    const roll = m.goal.hazard === 'gravity' ? 0.32 * Math.sin(m.age * 0.8) : 0
    camera.rotation.set(m.pitch - (fly ? 0.33 : m.riding ? 0.26 : 0), -yaw, roll, 'YXZ')
    if (m.sequence) {
      if (m.goal.task === 'ending') {
        camera.position.set(
          -23 + Math.sin(m.sceneTime * 0.2) * 2,
          2.67,
          -0.5 + 43 - m.sceneTime * 0.19,
        )
        camera.lookAt(-25, 1.3, 34.2)
      } else {
        camera.position.set(m.goal.x + 4, m.goal.y + 3, m.goal.z + 8)
        camera.lookAt(m.goal.x, m.goal.y + 2, m.goal.z - 3)
      }
    }
    weather(m, camera)
    const target = m.target
    position(keyMarker, m.goal, 0.19)
    keyMarker.visible = !m.sequence
    position(guide, target, 0.23)
    guide.visible = !m.gateTarget && target !== m.goal && m.drones.length === 0
    const ci = m.postcards.findIndex((v, i) => v.stage === m.stage && !(m.bits & (1 << i)))
    card.visible = ci !== -1
    if (ci !== -1) {
      position(card, m.postcards[ci], 2.1 + Math.sin(t * 2) * 0.4)
      card.rotation.y = t * 1.6
    }
    for (const [i, d] of drones.entries()) {
      const drone = m.drones[i]
      d.visible = !!drone
      if (drone) {
        position(d, drone)
        d.rotation.set(0.13 * Math.cos(t), t, 0.16 * Math.sin(t))
      }
    }
    for (const [i, { orb, zone }] of shots.entries()) {
      const shot = m.shots[i]
      orb.visible = zone.visible = !!shot
      if (shot) {
        position(orb, mix(shot, shot.target, shot.age / 1.55), 2 * Math.sin(shot.age * 2))
        position(zone, shot.target, 0.22)
        zone.scale.setScalar(1 + 0.12 * Math.sin(shot.age * 17))
      }
    }
    beam.visible = !!m.beam && m.cooldown > 0.17
    if (beam.visible && m.beam) {
      const start = offset(p, yaw, 0.43, 1.4)
      start.y += 1.51
      position(beam, mix(start, m.beam, 0.5))
      beam.lookAt(m.beam.x, m.beam.y, m.beam.z)
      beam.scale.z = Math.hypot(range(start, m.beam), start.y - m.beam.y)
    }
    renderer.render(scene, camera)
    projection
      .set(target.x, target.y + (m.gateTarget || m.drones.length > 0 ? 0 : 3.64), target.z)
      .project(camera)
    const delta = heading(p, target) - yaw,
      back = Math.cos(delta) < 0
    return {
      x: back ? (Math.sin(delta) > 0 ? 92 : 8) : clamp(50 + projection.x * 50, 8, 92),
      y: back ? 48 : clamp(50 - projection.y * 50, 19, 69),
      arrow: back || Math.abs(projection.x) > 0.88 ? (Math.sin(delta) > 0 ? '▶' : '◀') : '◆',
      metres: Math.ceil(range(p, target)),
    }
  }
  return {
    draw,
    close() {
      window.removeEventListener('resize', resize)
      dispose(scene)
      renderer.dispose()
    },
  }
}
