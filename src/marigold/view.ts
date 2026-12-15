import * as T from 'three'
import { clamp } from '../arena'
import { dispose } from '../sculpt'
import { ring, Shapes } from '../shapes'
import { morningCup, port } from './port'
import { crew } from './crew'
import { harbour } from './harbour'
import { distance, finale, flight, gates, postcards, type Morning } from './mission'

export function marigoldView(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(67, 1, 0.075, 540)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const water = harbour(scene)
  const beacon = port(scene)
  const cup = morningCup(scene)
  const cast = crew(scene)
  const marker = ring(scene, 1.65, 0.12, 0.064, '#ffcb36')
  const hoops = gates.map((z) => {
    const mesh = new T.Mesh(
      new T.TorusGeometry(3, 0.13, 8, 56),
      new T.MeshBasicMaterial({ color: '#6ffaff' }),
    )
    mesh.position.set(4, 5.75, z)
    scene.add(mesh)
    return mesh
  })
  const cards = postcards.map((p) => {
    const s = new Shapes()
    s.box(0, 0, 0, 1.1, 0.76, 0.1, '#ffbb15', 0.05)
    s.box(0, 0, 0.06, 0.93, 0.6, 0.04, '#fffad5')
    s.box(-0.25, 0, 0.09, 0.38, 0.48, 0.05, '#33c8cb')
    for (let i = 0; i < 3; i++) s.box(0.21, -0.13 + i * 0.13, 0.09, 0.34, 0.047, 0.05, '#af6632')
    const card = s.finish(scene)
    card.position.set(p.x, 1.5, p.z)
    return card
  })
  const target = new T.Vector3()
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, Math.sqrt(1_500_000 / (w * h))))
    renderer.setSize(w, h, false)
  }
  resize()
  window.addEventListener('resize', resize)
  function draw(m: Morning, level: number) {
    const t = m.time,
      goal = m.goal
    const arriving = m.stage === finale ? m.elapsed : 0
    const chase = m.driving ? 6.6 : 0
    camera.position.set(
      m.x - Math.sin(m.yaw) * chase,
      m.y + (m.driving ? 4.6 : 2.06),
      m.z + Math.cos(m.yaw) * chase,
    )
    camera.rotation.set(m.driving ? -0.34 : m.pitch, -m.yaw, 0, 'YXZ')
    if (m.receiver || m.stage === finale) {
      const pan = m.receiver ? T.MathUtils.smoothstep(m.elapsed, 0, 2.4) : 1
      camera.position.y = T.MathUtils.lerp(2.06, 22, pan)
      const yawDelta = Math.atan2(Math.sin(Math.PI - m.yaw), Math.cos(Math.PI - m.yaw))
      camera.rotation.y = -m.yaw - yawDelta * pan
      camera.rotation.x =
        T.MathUtils.lerp(m.pitch, -0.21, pan) + 0.34 * T.MathUtils.smoothstep(arriving, 0, 4)
    }
    water(t, arriving, camera)
    cup(t)
    cast(m, level)
    beacon.rotation.y = t * 1.1
    marker.visible = !m.receiver && (m.stage < flight || m.stage === finale - 1)
    marker.position.set(goal.x, 0.104, goal.z)
    marker.scale.setScalar((m.driving ? 2 : 1) + 0.07 * Math.sin(t * 4))
    for (const [i, hoop] of hoops.entries()) {
      hoop.visible = m.flying && m.stage <= flight + i
      hoop.material.color.set(m.stage === flight + i ? '#ffcd32' : '#56faff')
    }
    for (const [i, card] of cards.entries()) {
      card.visible = !(m.cards & (1 << i))
      card.position.y = 1.6 + 0.15 * Math.sin(t * 2)
      card.rotation.y = t
    }
    renderer.render(scene, camera)
    target.set(goal.x, m.flying && m.stage < finale - 1 ? 6 : 3.65, goal.z).project(camera)
    const offset = Math.atan2(goal.x - m.x, m.z - goal.z) - m.yaw
    const behind = Math.cos(offset) < 0
    return {
      x: behind ? (Math.sin(offset) < 0 ? 5 : 95) : clamp(50 + target.x * 50, 5, 95),
      y: behind ? 50 : clamp(50 - target.y * 50, 19, 72),
      arrow: behind || Math.abs(target.x) > 0.91 ? (Math.sin(offset) < 0 ? '◀' : '▶') : '◆',
      metres: Math.round(distance(m, goal)),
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
