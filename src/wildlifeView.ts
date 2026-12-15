import type * as T from 'three'
import { type State, clamp } from './arena'
import { valleySites } from './valleySites'
import { pivot } from './sculpt'
import { Shapes, ring } from './shapes'
import { saucer, beam, cyan, ink, cream, gold, orange, both } from './parade'
import { crab, at } from './landmarks'
import { basinHeight } from './basinLayout'
import { near } from './valley'

function gorilla(scene: T.Scene) {
  const ape = pivot(scene),
    s = new Shapes(),
    fur = '#483053',
    face = '#ca8662'
  s.ball(0, 1.94, 0.04, 1.46, 1.64, 0.96, fur)
  s.ball(0, 2.13, -0.41, 1.44, 0.95, 0.8, cream)
  s.box(0, 2.13, -1.16, 0.85, 0.46, 0.21, ink, 0.1)
  s.box(0, 2.13, -1.27, 0.53, 0.12, 0.04, cyan)
  s.ball(0, 3.54, -0.54, 0.99, 1, 0.97, ink)
  s.ball(0, 3.59, -1.18, 0.82, 0.62, 0.48, face)
  s.ball(0, 3.15, -1.36, 0.63, 0.38, 0.42, face)
  s.ball(0, 3.38, -1.7, 0.35, 0.17, 0.15, ink)
  s.box(0, 3.05, -1.76, 0.66, 0.085, 0.065, cream)
  s.box(0, 2.6, 0.89, 2, 1.78, 0.66, orange, 0.13)
  s.cylinder(0, 4.37, -0.45, 1.14, 0.18, orange)
  s.ball(0, 4.45, -0.44, 0.86, 0.54, 0.88, gold)
  for (const k of both) {
    s.box(0.34 * k, 3.65, -1.6, 0.42, 0.14, 0.15, cyan, 0.06)
    s.box(0.35 * k, 3.83, -1.62, 0.66, 0.14, 0.16, ink).rotation.z = k * 0.23
    s.ball(0.7 * k, 0.72, 0.26, 0.54, 0.74, 0.54, fur, 10)
    s.box(0.7 * k, 0.29, -0.06, 0.92, 0.6, 1.5, ink, 0.23)
  }
  s.finish(ape)
  const arms = both.map((k) => {
    const arm = pivot(ape, k * 1.48, 2.75, 0)
    s.ball(0.21 * k, -0.8, 0, 0.62, 1.29, 0.62, fur, 10)
    s.ball(0, 0, 0, 0.76, 0.69, 0.76, orange, 10)
    s.cylinder(0.3 * k, -1.59, 0, 0.65, 0.38, cream)
    s.box(0.32 * k, -2.14, -0.27, 1.08, 1.18, 1.26, ink, 0.31)
    for (let j = 0; j < 3; j++)
      s.box(0.32 * k + (j - 1) * 0.32, -2.3, -0.89, 0.27, 0.54, 0.23, fur, 0.074)
    s.finish(arm)
    return arm
  })
  return { ape, arms }
}

function desertWorm(scene: T.Scene) {
  const root = pivot(scene),
    parts = new Shapes()
  for (let n = 0; n < 6; n++) {
    parts.cylinder(0, n * 1.34, 0, 2.52, 1.34, n % 2 ? '#b64529' : '#de6a32', 2.1, 14)
    parts.cylinder(0, n * 1.34 + 0.42, 0, 2.53, 0.135, gold, 2.53, 14)
  }
  parts.cylinder(0, 7.86, 0, 2.74, 0.64, '#471731', 2.41)
  parts.cylinder(0, 8.2, 0, 1.99, 0.19, '#230f24')
  for (let j = 0; j < 19; j++) {
    const a = (j * 6.283) / 19
    const tooth = parts.cylinder(
      Math.sin(a) * 2.12,
      8.61,
      Math.cos(a) * 2.12,
      0.025,
      1.28,
      cream,
      0.32,
      6,
    )
    tooth.rotation.z = Math.sin(a) * 0.35
    tooth.rotation.x = -Math.cos(a) * 0.35
  }
  for (const k of both) {
    parts.ball(k, 7.2, -2.2, 0.52, 0.52, 0.42, gold, 9)
    parts.ball(k, 7.2, -2.54, 0.12, 0.4, 0.14, ink, 7)
  }
  parts.finish(root)
  const ridge = pivot(scene)
  for (let i = 0; i < 16; i++)
    parts.ball(
      Math.sin(i * 4) * 1,
      0.19,
      i * 0.5,
      1.23,
      0.77,
      0.94,
      i % 2 ? '#cc874a' : '#d99d57',
      6,
    )
  parts.finish(ridge)
  return { root, ridge }
}

export function wildlifeView(scene: T.Scene, r: number) {
  const { lake } = valleySites(r)
  const { ape, arms } = gorilla(scene),
    worm = desertWorm(scene)
  const king = crab(scene, '#ff4328')
  king.scale.setScalar(4.4)
  const s = new Shapes(),
    water = at(scene, lake)
  s.cylinder(0, 0.06, 0, 8, 0.12, '#1c9ea0', 8, 40)
  for (let i = 0; i < 24; i++) {
    const angle = (i * Math.PI) / 12
    s.ball(
      7.96 * Math.sin(angle),
      0,
      7.96 * Math.cos(angle),
      1.25,
      0.25 + 0.54 * Math.sin(i) ** 2,
      1.12,
      '#904c35',
      6,
    )
  }
  s.finish(water, true)
  const ripple = ring(water, 6.6, 0.14, 0.15, cyan)
  s.cylinder(0, 0.37, 0, 0.225, 0.21, gold, 0.17, 8)
  for (let i = 0; i < 6; i++)
    s.cylinder(
      0.19 * Math.sin((i * Math.PI) / 3),
      0.51,
      0.19 * Math.cos((i * Math.PI) / 3),
      0.01,
      0.23,
      gold,
      0.09,
      5,
    )
  s.finish(king)
  const rock = pivot(scene)
  s.ball(0, 0, 0, 1, 0.93, 1.1, '#a25a36', 7)
  s.finish(rock)
  const danger = pivot(scene),
    warning = pivot(scene)
  ring(danger, 4, 0.26, 0.142, '#ff6458')
  ring(warning, 6, 0.22, 0.21, '#ffd44a')
  const tractor = saucer(scene),
    cone = beam(scene),
    spot = pivot(scene)
  ring(spot, 5, 0.25, 0.15, cyan)
  const fleet = Array.from({ length: 6 }, () => {
    const ship = saucer(scene),
      pulse = pivot(scene)
    ring(pulse, 7, 0.22, 0.18, '#ff4181')
    return { ship, pulse }
  })
  return (state: State, id: number) => {
    const { clock: t, wild, wave } = state.valley!,
      { ape: a, king: k, worm: w, tractor: b } = wild
    const me = state.players[id]
    const u = (t - a.throwAt) / 1.55
    ape.position.copy(a.p)
    ape.rotation.y = a.yaw
    ape.visible = near(me.p, a.p, 72)
    arms.forEach(
      (limb, i) =>
        (limb.rotation.x = i && u < 1 ? 2.45 * (1 - u) ** 3 : 0.24 * Math.sin(t * 6 + i * Math.PI)),
    )
    rock.visible = danger.visible = u < 1
    if (rock.visible) {
      rock.position.set(
        a.p.x + (a.mark.x - a.p.x) * u,
        a.p.y * (1 - u) + 3.6 * (1 - u) + a.mark.y * u + 18 * u * (1 - u),
        a.p.z + (a.mark.z - a.p.z) * u,
      )
      rock.rotation.x = t * 6
      danger.position.copy(a.mark)
    }
    const elapsed = t - w.start
    warning.visible = worm.ridge.visible = elapsed < 2.6
    warning.position.copy(w.mark)
    const z = w.mark.z + ((4.8 * state.depth) / 128) * (2.6 - elapsed)
    worm.ridge.position.set(w.mark.x, basinHeight(w.mark.x, z, r), z)
    worm.root.visible = elapsed >= 2.6 && elapsed < 5.5
    worm.root.position.copy(w.mark)
    worm.root.position.y -=
      10 * (1 - Math.sin(Math.PI * clamp((elapsed - 2.6) / 2.9, 0, 1)) ** 0.45)
    worm.root.rotation.x = -0.26 + 0.2 * Math.sin(t * 5)
    const sinceGrab = t - k.grabAt
    const dive = clamp(Math.min(sinceGrab - 2, 10 - sinceGrab), 0, 1)
    king.visible = !k.hidden && near(me.p, k.p, 92)
    king.position.copy(k.p)
    king.rotation.y = k.yaw
    king.position.y += 1.38 + Math.sin(t * 3) * 0.14 - dive * 5.2
    king.rotation.z = k.grip >= 0 ? Math.sin(t * 17) * 0.21 : Math.sin(t * 5) * 0.043
    ripple.scale.setScalar(0.85 + Math.sin(t * 2) * 0.12)
    tractor.visible = cone.visible = spot.visible = b.index >= 0 && !b.wind
    if (tractor.visible) {
      const p = b.caught ? state.vehicles[b.index].p : b.origin
      tractor.position.set(p.x, 17, p.z)
      tractor.rotation.y = t * 4
      tractor.scale.setScalar(2)
      spot.position.copy(b.origin)
      cone.position.set(p.x, 8 + p.y * 0.5, p.z)
      cone.scale.set(1.7, 16 - p.y, 1.7)
    }
    fleet.forEach(({ ship, pulse }, i) => {
      const u = wave[i]
      ship.visible = !!u?.hp
      pulse.visible = ship.visible && u.burst - t < 2
      if (!ship.visible) return
      ship.position.copy(u.p)
      ship.scale.setScalar(1.2)
      ship.rotation.set(Math.sin(t * 2) * 0.12, t * 1.1, Math.cos(t * 2 + i) * 0.16)
      pulse.position.set(u.p.x, basinHeight(u.p.x, u.p.z, r), u.p.z)
    })
  }
}
