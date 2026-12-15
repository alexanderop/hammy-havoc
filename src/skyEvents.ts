import { isMesh } from './mesh'
import * as T from 'three'
import { clamp, type State } from './arena'
import { valleySites } from './valleySites'
import { stormCenter } from './valley'
import { ring, Shapes } from './shapes'
import { pivot } from './sculpt'
import { at } from './landmarks'
import { cyan, cream, ink, both, gold, orange } from './parade'

function plume(scene: T.Scene, color: string, strength: number) {
  const group = pivot(scene)
  for (let i = 0; i < 6; i++) {
    const mesh = new T.Mesh(
      new T.SphereGeometry(1, 8, 6),
      new T.MeshBasicMaterial({ color, opacity: strength, transparent: true, depthWrite: false }),
    )
    group.add(mesh)
  }
  return group
}

function whale(scene: T.Scene) {
  const body = pivot(scene),
    s = new Shapes()
  s.ball(0, 0, 0, 7, 6, 16, '#5861af', 20)
  s.ball(0, -2, -1, 6.65, 4.61, 14.95, '#a4efff', 16)
  s.ball(0, 0, 10, 4.22, 3.8, 13, '#5861af', 14)
  s.ball(0, 0, -9, 6.1, 5.22, 9, '#747fda')
  for (const k of both) {
    s.ball(5.41 * k, -0.8, -11, 0.95, 0.94, 1.51, ink)
    s.ball(6.11 * k, -0.58, -11, 0.47, 0.47, 0.6, cyan, 8)
    for (let n = 0; n < 8; n++)
      s.ball(
        k * (6.55 - n * n * 0.051),
        1.9 + Math.sin(n) * 0.32,
        n * 2 - 4,
        0.44,
        0.47,
        0.48,
        cream,
        7,
      )
  }
  s.finish(body)
  const tail = pivot(body, 0, 0, 20)
  const fins = both.map((k) => {
    s.ball(4.5 * k, 0, 2.4, 6.23, 0.7, 2.8, '#6374db', 12).rotation.y = -k * 0.46
    s.finish(tail)
    const f = pivot(body, k * 5, -1, 0)
    s.ball(5 * k, 0, 1.4, 7.66, 0.84, 3.3, '#4858a5', 12).rotation.y = -0.6 * k
    s.finish(f)
    return f
  })
  return { body, tail, fins }
}

export function skyEvents(scene: T.Scene, r: number) {
  const { meteors } = valleySites(r)
  const sun = scene.children.find((o) => o instanceof T.DirectionalLight)
  const fill = scene.children.find((o) => o instanceof T.HemisphereLight)
  const sky = scene.children.find((o) => o.renderOrder === -15)
  const daylight = scene.environmentIntensity
  const lamps = [sun, fill].flatMap((o) =>
    o instanceof T.Light ? [{ light: o, intensity: o.intensity }] : [],
  )
  const s = new Shapes(),
    cloud = plume(scene, '#eba654', 0.31)
  const shower = meteors.map((p) => {
    const base = at(scene, p)
    const warning = ring(base, 5, 0.25, 0.19, orange)
    const scar = ring(base, 3.45, 3.44, 0.07, '#543535')
    const comet = pivot(base)
    s.ball(0, 0, 0, 1.24, 1.26, 1.2, '#aa3825', 7)
    s.cylinder(0, 3.5, 0, 0.03, 7, orange, 1.1, 7)
    s.cylinder(0.43, 2.5, -0.35, 0.04, 5, gold, 0.78, 7)
    s.lights(comet)
    comet.rotation.z = -0.42
    const smoke = plume(scene, '#614646', 0.37)
    base.add(smoke)
    return { base, warning, scar, comet, smoke }
  })
  const tornado = pivot(scene)
  for (let i = 0; i < 12; i++) {
    const m = new T.Mesh(
      new T.CylinderGeometry(2 + i * 0.53, 1.2 + i * 0.51, 2.2, 12, 1, true),
      new T.MeshBasicMaterial({
        color: i % 2 ? '#b97453' : '#f3c891',
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    )
    m.position.y = i * 1.65
    m.rotation.x = 0.14
    tornado.add(m)
  }
  const debris = pivot(tornado)
  for (let n = 0; n < 45; n++) {
    const y = (n * 1.3) % 19,
      rad = 3 + y * 0.46
    s.box(
      Math.cos(n * 4) * rad,
      y,
      Math.sin(n * 4) * rad,
      0.58,
      0.3,
      0.49,
      n % 2 ? ink : gold,
    ).rotation.x = n
  }
  s.finish(debris)
  const whaleRig = whale(scene)
  const shuttle = pivot(scene)
  s.ball(0, 0, 0, 1.84, 1.22, 6, cream)
  s.ball(0, 0.66, -2.31, 1.34, 0.87, 2.12, '#068696')
  for (const k of both) {
    s.box(3.2 * k, 0, 1, 7.8, 0.34, 2, orange).rotation.y = -k * 0.4
    s.cylinder(1.46 * k, 0, 3, 0.72, 3, ink).rotation.x = Math.PI / 2
  }
  s.finish(shuttle)
  for (const k of both) s.cylinder(1.46 * k, 0, 15, 0.02, 22, cyan, 0.52).rotation.x = Math.PI / 2
  s.lights(shuttle)
  const headlights = Array.from({ length: 6 }, () => {
    const group = pivot(scene)
    for (const k of both) {
      const l = new T.Mesh(
        new T.CylinderGeometry(0.13, 1.34, 6, 9, 1, true),
        new T.MeshBasicMaterial({
          color: '#fff8af',
          transparent: true,
          opacity: 0.21,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      )
      l.position.set(k * 0.7, 0.9, -4.41)
      l.rotation.x = Math.PI / 2
      group.add(l)
    }
    return group
  })
  return (state: State) => {
    const v = state.valley!,
      t = v.clock,
      age = t - v.start
    const dark = v.event === 'eclipse' ? clamp(Math.min(age, 15 - age) * 0.8, 0, 1) : 0
    scene.environmentIntensity = daylight * (1 - 0.82 * dark)
    for (const { light, intensity } of lamps) light.intensity = intensity * (1 - 0.82 * dark)
    if (isMesh(sky, T.MeshBasicMaterial))
      sky.material.color.setRGB(1 - dark * 0.9, 1 - dark * 0.84, 1 - dark * 0.61)
    headlights.forEach((g, i) => {
      const car = state.vehicles[i]
      g.visible = !!car && !car.wait && (v.event === 'sand' || dark > 0.1)
      if (g.visible) {
        g.position.copy(car.p)
        g.rotation.y = -car.yaw
      }
    })
    cloud.visible = v.event === 'sand'
    if (cloud.visible) {
      cloud.position.copy(stormCenter(state))
      cloud.children.forEach((c, i) => {
        c.scale.set(10, 6, 9)
        c.position.set(Math.sin(t + i * 4) * 6, 2 + Math.cos(t + i), Math.cos(i * 3 + t * 0.3) * 11)
      })
    }
    shower.forEach(({ base, warning, scar, comet, smoke }, i) => {
      base.visible = v.event === 'meteors'
      if (!base.visible) return
      const elapsed = age - 3 - i * 1.35
      warning.visible = comet.visible = elapsed < 0
      scar.visible = smoke.visible = elapsed >= 0
      comet.position.set(-elapsed * 9, -elapsed * 20, 0)
      smoke.children.forEach((c, j) => {
        const h = (elapsed * 3 + j * 1.7) % 9
        c.position.set(Math.sin(j + t) * 1.12, h, Math.cos(j + t) * 1.12)
        c.scale.setScalar(1.5 - h * 0.14)
      })
    })
    tornado.visible = v.event === 'tornado'
    if (tornado.visible) {
      const b = v.wild.tractor
      const p = b.wind && b.index >= 0 ? state.vehicles[b.index].p : ptOnRoad(r, age)
      tornado.position.set(p.x, 0, p.z)
      tornado.rotation.y = t * 4.3
      for (let i = 0; i < 12; i++)
        tornado.children[i].position.x = 0.18 * i * Math.sin(i * 0.27 + t)
    }
    const { body, tail, fins } = whaleRig
    body.position.set(((t % 94) - 47) * 4.8, 88 + Math.sin(t * 0.25) * 7, -r - 33)
    body.rotation.y = -Math.PI / 2
    body.rotation.x = 0.13 * Math.sin(t * 0.32)
    tail.rotation.x = 0.47 * Math.sin(t * 0.66)
    fins.forEach((f, i) => (f.rotation.z = both[i] * Math.cos(t * 0.56) * 0.36))
    const pass = t % 35
    shuttle.visible = pass < 9
    shuttle.position.set((pass - 4.5) * 49, 78 + Math.sin(pass * 0.5) * 7, Math.sin(t * 0.062) * 45)
    shuttle.rotation.y = -Math.PI / 2
    shuttle.rotation.z = 0.31 * Math.cos(t)
  }
}
function ptOnRoad(r: number, age: number) {
  return { x: r * 0.9, z: (0.48 - age * 0.06) * (r + 32) }
}
