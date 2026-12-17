import * as T from 'three'
import { roomLight } from '../lighting'
import { dispose } from '../sculpt'
import type { Course } from './tracks/compiler'
import { raceMotion } from './motion'
import { raceCar } from './garage'
import { tyreTrails } from './tyres'
import { particles } from './particles'
import { scenery } from './tracks/scenery'
import { raceItems } from './itemView'
import { buildRoad } from './road'
import { recoveryTime, targetFor, type Race } from './simulation'

export type Marker = { id: number; x: number; y: number; lock: boolean }
const localUp = new T.Vector3(0, 1, 0)

export function createView(
  canvas: HTMLCanvasElement,
  track: Course,
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }),
) {
  const { gap, pose } = track
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(61, 1, 0.15, 3700)
  const { sky, flyBy, update } = scenery(scene, track)
  const effects = particles(scene, camera)
  const probe = roomLight(renderer, scene, 0.65)
  const key = new T.DirectionalLight('#fff0d6', 2.15),
    rim = new T.DirectionalLight('#68caff', 2.2)
  key.position.set(-5, 9, 3)
  rim.position.set(1, 2, -5)
  scene.add(key, rim, new T.HemisphereLight('#fff5fe', '#d877ff', 1.23))
  const trails = tyreTrails(scene)
  const motion = raceMotion()
  const road = buildRoad(scene, track)
  const items = raceItems(scene, track)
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
    lastRaceTime = 0,
    kick = 0,
    previousBoost = 0,
    previousAir = 0,
    touchdown = 0,
    glide = 0,
    coast = 0,
    lineSpeed = 0,
    pace = 0
  const projectile = new T.Object3D()
  function draw(
    truth: Race,
    id: number,
    dt: number,
    preview: boolean | 'room',
    reverse: boolean,
    elapsed: number,
    finishPlace: number,
    inspect?: () => void,
  ) {
    const garage = !!preview
    const state = motion(truth, elapsed)
    time += dt
    const p = state.drivers[id]
    if (state.time < lastRaceTime || garage) {
      trails.reset()
      pan = surge = swing = glide = kick = previousBoost = previousAir = touchdown = pace = 0
    }
    // Continue rolling through the flag while the official distance stays fixed.
    if (p.finish) {
      coast += dt
      p.speed = lineSpeed * Math.exp(-coast * 1.65)
      p.d += (lineSpeed - p.speed) / 1.65
      p.x *= Math.exp(-coast * 2.7)
    } else {
      lineSpeed = p.speed
      coast = 0
    }
    lastRaceTime = state.time
    trails.now.value = time
    road(time, state.time, garage)
    items(time, state, p)
    flyBy?.(time, p, garage)
    update?.(time, state.time)
    for (const q of state.drivers) {
      let rig = fleet[q.id]
      if (garage && q.id !== id) {
        if (rig) rig.root.visible = false
        continue
      }
      if (!rig || rig.car !== q.car || rig.skin !== q.skin || rig.character !== q.character) {
        if (rig) {
          scene.remove(rig.root)
          dispose(rig.root)
        }
        rig = raceCar(q, track)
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
      if (!root.visible) {
        trails.mark(q, root, rig.group, time)
        continue
      }
      const frame = pose(q.d, q.x)
      root.position.copy(frame.position)
      root.quaternion.copy(frame.rotation)
      const rival =
        !garage &&
        state.drivers.find(
          (other) =>
            other !== q &&
            !other.fall &&
            !other.finish &&
            Math.abs(gap(q.d, other.d)) < 3.2 &&
            Math.abs(q.x - other.x) < 6.5,
        )
      rig.update(q, time, dt, {
        rival: rival ? Math.sign(rival.x - q.x) : 0,
        rear: reverse && q.id === id,
        garage,
        place: finishPlace,
        coast,
      })
      trails.mark(q, root, rig.group, time)
    }
    let count = 0
    for (const b of state.bolts) {
      if (p.finish) break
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
    const easing = 1 - Math.exp(-8 * dt)
    if (p.boost > previousBoost && p.speed > 15) kick = 1
    if (!p.air && previousAir && !p.fall) touchdown = 1
    previousBoost = p.boost
    previousAir = p.air
    kick *= Math.exp(-dt * 7)
    touchdown = Math.max(0, touchdown - dt * 3.6)
    pace += (Math.min(1, p.speed / 55) - pace) * easing
    surge += ((p.comet ? 1.65 : p.boost ? 1 : 0) - surge) * easing
    glide +=
      ((p.gliding ? T.MathUtils.smoothstep(p.air, 0, 2.4) : 0) - glide) * (1 - Math.exp(-10 * dt))
    pan += (p.heading - pan) * easing
    swing += (p.drift - swing) * (1 - Math.exp(-5 * dt))
    if (garage || p.finish) {
      const reveal = garage ? 1 : T.MathUtils.smootherstep(coast, 0.12, 1.97)
      const angle = garage
        ? 2.47 + 0.25 * Math.sin(time * 0.49)
        : reveal * (2.37 + 0.37 * Math.sin(coast * 0.72))
      const narrow = camera.aspect < 1.17
      const radius =
        preview === 'room'
          ? Math.max(12, 16 / camera.aspect)
          : narrow
            ? garage
              ? Math.max(15, 7.35 / camera.aspect)
              : Math.max(10, 6.65 / camera.aspect)
            : (garage ? 12.95 : 9.45) - reveal
      camera.fov = garage ? (narrow ? 57 : 43) : (narrow ? 61 : 59) - reveal * (narrow ? 6 : 15)
      camera.position.copy(
        relative(
          Math.sin(angle) * radius,
          (garage ? 5.44 : 4.12) - reveal * (1.07 - Math.sin(time * 0.67) * 0.32),
          Math.cos(angle) * radius,
        ),
      )
      camera.up.copy(localUp)
      const shift =
        narrow || preview === 'room' ? 0 : radius * camera.aspect * (garage ? 0.15 : 0.18) * reveal
      camera.lookAt(
        relative(
          Math.cos(angle) * shift,
          narrow ? 1.26 - radius * (garage ? 0.234 : 0.18) * reveal : garage ? 1.7 : 1.18,
          -Math.sin(angle) * shift - (1 - reveal) * 16,
        ),
      )
    } else {
      const k = reverse ? -1 : 1
      const narrow = camera.aspect < 1
      const intro = reverse || narrow ? 0 : 1 - T.MathUtils.smootherstep(state.time, -3.2, -1.32)
      const sweep = intro * (p.x > 0 ? 1 : -1)
      const height = p.air * (p.fall ? 0.37 : 0.77)
      const ahead = pose(p.d + k * (18 + pace * 9), p.x * 0.68)
      const impact = touchdown * Math.sin(touchdown * Math.PI * 2)
      const shake = p.hit > 0.9 ? 0.042 * Math.sin(time * 160) : 0
      const grid = 1 - T.MathUtils.smoothstep(p.speed, 0, 28)
      const back =
        (narrow ? 12.75 : 9.45) +
        grid * 1.25 +
        glide * (narrow ? 5.55 : 1.2) -
        0.66 * pace +
        surge * 0.47 -
        intro * 2.45 +
        (p.fall ? 1.5 * Math.sin((Math.PI * p.fall) / recoveryTime) : 0)
      const offset = (pan * 3.8 + swing * 0.92) * k
      camera.fov =
        (narrow ? 58 : 53) + pace * 8 + surge * 6 + kick * 3 - intro * 3 + grid * 2.6 + glide * 3.5
      camera.position.copy(
        relative(
          sweep * 5.3 - offset,
          (narrow ? 4.95 : 4.22) -
            0.13 * pace +
            grid * 0.31 +
            glide * 1.45 +
            height +
            shake +
            impact * 0.24 -
            intro * 1.75,
          back * k,
        ),
      )
      camera.up.copy(localUp).applyQuaternion(here.rotation).lerp(localUp, 0.35).normalize()
      const aim = relative(offset * 1.65, height - (narrow ? 3.2 : 0.21), -k * 16)
      aim.lerp(ahead.position, narrow ? 0.35 : 0.46)
      aim.lerp(relative(0, 1.26, 0), intro)
      camera.lookAt(aim)
      camera.rotateZ(-0.02 * p.steer - 0.047 * swing)
    }
    inspect?.()
    camera.updateProjectionMatrix()
    effects(time, garage ? 0 : surge, !!p.finish)
    sky.position.copy(camera.position)
    renderer.render(scene, camera)
    const labels: Marker[] = []
    if (state.time < 0.72) return labels
    const target = targetFor(truth.drivers[id], truth)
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
        lock: target?.id === q.id && !reverse,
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
  function destroy(keepRenderer = false) {
    observer.disconnect()
    dispose(scene)
    probe?.dispose()
    if (!keepRenderer) renderer.dispose()
  }
  return { draw, destroy, renderer, track, scene, camera, key }
}
