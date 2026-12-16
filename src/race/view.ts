import * as T from 'three'
import { roomLight } from '../lighting'
import { dispose } from '../sculpt'
import { gap, pose } from './course'
import { raceCar } from './garage'
import { particles } from './particles'
import { skyline } from './skyline'
import { orbit } from './orbit'
import { raceItems } from './itemView'
import { buildRoad } from './road'
import { targetFor, type Race } from './simulation'

export type Marker = { id: number; x: number; y: number; lock: boolean }
const localUp = new T.Vector3(0, 1, 0)

export function createView(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(61, 1, 0.15, 3700)
  const sky = orbit(scene)
  const flyBy = skyline(scene)
  const effects = particles(scene, camera)
  const probe = roomLight(renderer, scene, 0.65)
  const key = new T.DirectionalLight('#fff0d6', 2.15),
    rim = new T.DirectionalLight('#68caff', 2.2)
  key.position.set(-5, 9, 3)
  rim.position.set(1, 2, -5)
  scene.add(key, rim, new T.HemisphereLight('#fff5fe', '#d877ff', 1.23))
  const road = buildRoad(scene)
  const items = raceItems(scene)
  const fleet = new Array<ReturnType<typeof raceCar>>()
  const bolts = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial(), 128)
  const glow = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.42,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    128,
  )
  bolts.frustumCulled = glow.frustumCulled = false
  scene.add(bolts, glow)
  function resize() {
    camera.aspect = canvas.clientWidth / canvas.clientHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(
      Math.min(
        window.devicePixelRatio,
        1.5,
        Math.sqrt(2_350_000 / (canvas.clientWidth * canvas.clientHeight)),
      ),
    )
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  let time = 0,
    surge = 0,
    pan = 0,
    swing = 0,
    lastRaceTime = 0
  const projectile = new T.Object3D()
  function draw(state: Race, id: number, dt: number, garage: boolean, reverse: boolean) {
    time += dt
    const p = state.drivers[id]
    if (state.time < lastRaceTime || garage) {
      pan = surge = swing = 0
    }
    lastRaceTime = state.time
    road(time)
    items(time, state, p)
    flyBy(time, p, garage)
    for (const q of state.drivers) {
      let rig = fleet[q.id]
      if (garage && q.id !== id) {
        if (rig) rig.root.visible = false
        continue
      }
      if (!rig || rig.car !== q.car || rig.skin !== q.skin) {
        if (rig) {
          scene.remove(rig.root)
          dispose(rig.root)
        }
        rig = raceCar(q)
        fleet[q.id] = rig
        scene.add(rig.root)
      }
      const root = rig.root
      // Cull a trailing car before its roof can sit between the lens and driver.
      const distance = gap(p.d, q.d) * (reverse ? -1 : 1)
      root.visible =
        q.id === id ||
        (!q.finish &&
          !p.finish &&
          distance < 180 &&
          distance > -7 &&
          (distance > -3 || Math.abs(p.x - q.x) > 3.2))
      if (!root.visible) continue
      const frame = pose(q.d, q.x)
      root.position.copy(frame.position)
      root.quaternion.copy(frame.rotation)
      rig.update(q, time, dt)
    }
    let count = 0
    for (const b of state.bolts) {
      if (Math.abs(gap(p.d, b.d)) > 120 || count === bolts.instanceMatrix.count) continue
      const frame = pose(b.d, b.x, b.h)
      projectile.position.copy(frame.position)
      projectile.quaternion.copy(frame.rotation)
      projectile.rotateY(-b.vx / 145)
      const own = b.owner === id
      for (const mesh of [glow, bolts]) {
        const r = mesh === glow ? 0.45 : 0.155
        projectile.scale.set(r, r, mesh === glow ? 2.64 : 1.94)
        projectile.updateMatrix()
        mesh.setMatrixAt(count, projectile.matrix)
        mesh.setColorAt(
          count,
          new T.Color(mesh === glow ? (own ? '#00fbff' : '#ff004c') : own ? '#deffff' : '#ff9137'),
        )
      }
      count++
    }
    for (const mesh of [bolts, glow]) {
      mesh.count = count
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    const here = pose(p.d, p.x)
    const relative = (x: number, y: number, z: number) =>
      new T.Vector3(x, y, z).applyQuaternion(here.rotation).add(here.position)
    const easing = 1 - Math.exp(-7 * dt)
    surge += ((p.comet ? 1.65 : p.boost ? 1 : 0) - surge) * easing
    pan += (p.side - pan) * easing
    swing += (p.drift - swing) * (1 - Math.exp(-5 * dt))
    if (garage || p.finish) {
      const angle = garage
        ? 2.36 + 0.39 * Math.sin(time * 0.49)
        : 1.4 + 0.94 * Math.sin(time * 0.48)
      const narrow = camera.aspect < 1.17
      const radius = garage ? (narrow ? Math.max(10, 6.65 / camera.aspect) : 8.15) : 9.6
      camera.fov = garage ? (narrow ? 57 : 43) : 51
      camera.position.copy(
        relative(
          Math.sin(angle) * radius,
          3.05 + Math.sin(time * 0.67) * 0.32,
          Math.cos(angle) * radius,
        ),
      )
      camera.up.copy(localUp)
      const shift = narrow ? 0 : radius * camera.aspect * (garage ? 0.15 : 0.18)
      camera.lookAt(
        relative(
          Math.cos(angle) * shift,
          garage ? (narrow ? 1.25 - radius * 0.18 : 1.67) : 1.18,
          -Math.sin(angle) * shift,
        ),
      )
    } else {
      const k = reverse ? -1 : 1
      const height = p.air * 0.84
      const ahead = pose(p.d + k * 21, p.x * 0.67)
      const shake = p.hit > 0.9 ? 0.063 * Math.sin(time * 160) : 0
      const back = (camera.aspect < 1 ? 13.55 : 10.6) + surge * 0.69
      camera.fov = 55 + Math.min(1, p.speed / 50) * 6 + surge * 6
      camera.position.copy(relative(-pan * 0.055 - swing * 0.82, 4.93 + height + shake, back * k))
      camera.up.copy(localUp).applyQuaternion(here.rotation).lerp(localUp, 0.29).normalize()
      const aim = relative(pan * 0.075 + swing * 1.1, height - 0.85, -k * 17)
      aim.lerp(ahead.position, 0.38)
      camera.lookAt(aim)
      camera.rotateZ(-0.017 * p.steer - 0.024 * swing)
    }
    camera.updateProjectionMatrix()
    effects(time, garage ? 0 : surge, !!p.finish)
    sky.position.copy(camera.position)
    renderer.render(scene, camera)
    const labels: Marker[] = []
    if (state.time < 0.72) return labels
    const target = targetFor(p, state)
    for (const q of state.drivers) {
      const ahead = gap(p.d, q.d) * (reverse ? -1 : 1)
      if (p === q || q.finish || q.fall || garage || ahead < 1 || ahead > 65) continue
      const point = pose(q.d, q.x, q.air + 3.3).position.project(camera)
      if (point.z > 1 || point.z < 0 || Math.abs(point.x) > 0.95 || Math.abs(point.y) > 0.9)
        continue
      labels.push({
        id: q.id,
        x: (point.x + 1) * 50,
        y: (1 - point.y) * 50,
        lock: target === q && !reverse,
      })
    }
    labels.sort((a, b) => Number(b.lock) - Number(a.lock) || b.y - a.y)
    const visible: Marker[] = []
    for (const m of labels) {
      if (!visible.some((other) => Math.abs(other.x - m.x) < 8 && Math.abs(other.y - m.y) < 5))
        visible.push(m)
    }
    return visible
  }
  function destroy() {
    observer.disconnect()
    dispose(scene)
    probe?.dispose()
    renderer.dispose()
  }
  return { draw, destroy }
}
