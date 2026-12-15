import * as T from 'three'
import { type State, pt } from './arena'
import { basinDepth, basinHeight, airstrips } from './basinLayout'
import { near } from './valley'
import { Shapes } from './shapes'
import { pivot } from './sculpt'
import { robot, board } from './landmarks'
import { both, ink, cyan, orange, cream, gold } from './parade'

function penguin(scene: T.Scene) {
  const p = pivot(scene),
    s = new Shapes()
  s.ball(0, 0.61, 0, 0.42, 0.55, 0.41, ink, 9)
  s.ball(0, 0.61, -0.16, 0.35, 0.47, 0.35, cream, 9)
  s.ball(0, 1.14, 0, 0.45, 0.44, 0.44, ink, 9)
  s.box(0, 1.17, -0.37, 0.68, 0.26, 0.23, cyan, 0.09)
  s.box(0, 0.95, -0.47, 0.24, 0.14, 0.27, orange, 0.045)
  s.box(0, 0.74, 0.39, 0.45, 0.61, 0.26, orange, 0.06)
  for (const k of both) {
    s.ball(0.21 * k, 0.09, -0.14, 0.18, 0.09, 0.26, gold, 7)
    s.ball(0.46 * k, 0.72, 0, 0.12, 0.33, 0.15, ink, 8).rotation.z = 0.34 * k
    s.ball(0.38 * k, 1.12, 0, 0.1, 0.21, 0.17, cream, 7)
  }
  s.finish(p)
  return p
}
function tracks(scene: T.Scene) {
  const capacity = 72
  const marks = new T.InstancedMesh(
    new T.BoxGeometry(1, 0.018, 1),
    new T.MeshBasicMaterial({
      color: '#492718',
      transparent: true,
      opacity: 0.43,
      depthWrite: false,
    }),
    capacity,
  )
  marks.frustumCulled = false
  marks.count = 0
  scene.add(marks)
  const dummy = new T.Object3D()
  let cursor = 0,
    last = pt(),
    when = 0
  return (s: State, id: number) => {
    const t = s.valley!.clock,
      player = s.players[id],
      ride = s.vehicles[player.ride]
    const p = ride?.p ?? player.p
    if (t - when > 4) marks.count = cursor = 0
    if (
      player.dead ||
      (ride && ride.kind !== 'buggy') ||
      near(p, last, ride ? 0.69 : 0.58) ||
      Math.abs(p.y - basinHeight(p.x, p.z, s.radius)) > 0.15
    )
      return
    when = t
    last = { ...p }
    const angle = ride?.yaw ?? player.yaw
    for (const side of ride ? both : [cursor % 2 ? -1 : 1]) {
      const x = p.x + Math.cos(angle) * side * (ride ? 1.18 : 0.16)
      const z = p.z + Math.sin(angle) * side * (ride ? 1.18 : 0.16)
      dummy.position.set(x, basinHeight(x, z, s.radius) + 0.056, z)
      dummy.rotation.y = -angle
      dummy.scale.set(ride ? 0.39 : 0.18, 1, ride ? 0.74 : 0.33)
      dummy.updateMatrix()
      marks.setMatrixAt(cursor, dummy.matrix)
      cursor = (cursor + 1) % capacity
      marks.count = Math.min(capacity, marks.count + 1)
    }
    marks.instanceMatrix.needsUpdate = true
  }
}
export function details(scene: T.Scene, r: number) {
  const depth = basinDepth(r),
    pads = airstrips(depth)
  const s = new Shapes(),
    lights = new Shapes()
  const flags = both.map((k) => {
    const z = k * (depth - 16),
      x = 3 * k
    s.cylinder(x, 4.55, z, 0.088, 9.1, ink)
    lights.ball(x, 9.22, z, 0.23, 0.23, 0.23, cyan)
    const flag = pivot(scene, x, 8.12, z)
    const pieces = Array.from({ length: 5 }, (_, i) => {
      const part = new Shapes()
      part.box(0.39 * i, 0, 0, 0.43, 1.07, 0.064, i === 1 ? cream : k > 0 ? '#fb453b' : '#388aff')
      return part.finish(flag)
    })
    const cable = pivot(scene, x, 7.15, z)
    const wire = new Shapes()
    for (let j = 0; j < 20; j++) {
      const u = j / 20
      wire.box(
        (u * 5 + 0.1) * k,
        -Math.sin(Math.PI * u) * 0.8,
        0,
        0.31,
        0.06,
        0.062,
        ink,
      ).rotation.z = -Math.cos(Math.PI * u) * k * 0.5
    }
    wire.finish(cable)
    const adverts = ['CHOMP INSURANCE', 'EGGS EXCLUDED', 'MOON MILK • 2 FOR 1'].map((text, j) => {
      const ad = board(scene, text, j === 2 ? gold : cyan, 7)
      ad.position.set(k * -9, 7.8, k * (depth - 18))
      ad.rotation.y = k > 0 ? 0 : Math.PI
      return ad
    })
    const beacon = board(scene, '✦ LAB 07', cyan, 4)
    beacon.position.set(k * 0.827 * r, 4, -k * 0.278 * depth)
    beacon.rotation.y = k > 0 ? 1.57 : -1.57
    if (k < 0) beacon.visible = false
    for (const end of both)
      for (let i = 0; i < 11; i++) {
        const x = k * (0.817 * r + i * 0.47),
          z = -k * (0.195 * r + end * 6.4)
        const y = basinHeight(x, z, r),
          size = 0.42 + 0.17 * Math.sin(i * 12)
        s.cylinder(x, y + size * 0.5, z, 0.067, size, cream, 0.1, 6)
        lights.ball(
          x,
          y + size,
          z,
          size * 0.6,
          size * 0.42,
          size * 0.6,
          i % 2 ? cyan : '#dc7aff',
          7,
        )
      }
    return { pieces, adverts, cable }
  })
  const pulse = lights.lights(scene)
  s.finish(scene)
  const flock = Array.from({ length: 8 }, (_, i) => {
    const bird = pivot(scene)
    const wings = both.map((k) => {
      s.ball(k * 0.61, 0, 0, 0.72, 0.084, 0.31, i % 2 ? ink : '#d56043', 6)
      return s.finish(bird)
    })
    return { bird, wings }
  })
  const colonies = pads.map((pad, j) => ({
    pad: { ...pad, y: 0 },
    side: both[j],
    pets: Array.from({ length: 4 }, () => penguin(scene)),
  }))
  const mechanics = Array.from({ length: 4 }, () => robot(scene, gold))
  const whirl = [1, -1, 1].map((k, i) => {
    const node = pivot(scene, k * r * 0.86, 0, (i - 1) * depth * 0.4)
    for (let n = 0; n < 27; n++) {
      const d = 0.33 + n * 0.039
      s.box(
        Math.sin(n * 1.76) * d,
        n * 0.155,
        Math.cos(n * 1.76) * d,
        0.31,
        0.09,
        0.14,
        n % 2 ? '#ca7e42' : '#edc16c',
      )
    }
    s.finish(node)
    return node
  })
  const tracksUpdate = tracks(scene)
  return (state: State, id: number) => {
    const t = state.valley!.clock,
      p = state.players[id].p
    flags.forEach(({ pieces, adverts, cable }) => {
      pieces.forEach((f, i) => (f.position.z = i * 0.097 * Math.sin(t * 4 - i * 0.64)))
      cable.rotation.x = 0.16 * Math.sin(t * 2)
      adverts.forEach((a, i) => (a.visible = Math.floor(t / 6) % 3 === i))
    })
    pulse.material.color.setScalar(0.91 + 0.15 * Math.cos(4 * t))
    flock.forEach(({ bird, wings }, i) => {
      const phase = t * 0.17 + i * 0.043
      const x = Math.cos(phase) * r * 0.71,
        z = Math.sin(phase) * depth * 0.74
      const center = pt(x, 31, z)
      bird.visible = near(p, center, 96)
      if (!bird.visible) return
      const scatter = state.vehicles.some((v) => v.kind === 'plane' && near(v.p, center, 18))
      bird.position.set(x + (i % 2) * 4, 31 + Math.sin(t + i) * 1.3 + (scatter ? 6 : 0), z)
      bird.rotation.y = phase
      wings.forEach(
        (m, j) => (m.rotation.z = both[j] * Math.sin(t * (scatter ? 18 : 7) + i) * 0.59),
      )
    })
    colonies.forEach(({ pad, side, pets }) => {
      const visible = near(p, pad, 44)
      const alarm =
        visible &&
        (state.vehicles.some(
          (v) => !v.wait && near(v.p, pad, 12) && Math.hypot(v.v.x, v.v.y, v.v.z) > 2,
        ) ||
          state.players.some((q) => !q.dead && near(q.p, pad, 10)))
      pets.forEach((pet, i) => {
        const x = pad.x + side * (6.8 + i * 1.33 + Math.sin(t + i) + (alarm ? 5 : 0)),
          z = pad.z + side * ((i % 2) * 1.5 + Math.cos(t + i))
        pet.visible = visible
        if (!visible) return
        const beat = t * (alarm ? 17 : 6) + i
        pet.position.lerp(
          new T.Vector3(x, 0.13 * Math.abs(Math.sin(beat)), z),
          pet.position.y === 0 ? 1 : 0.13,
        )
        pet.rotation.set(
          0,
          side * (alarm ? -1.57 : Math.sin(t * 0.86 + i) * 1.5),
          Math.sin(beat) * 0.18,
        )
      })
    })
    mechanics.forEach((bot, i) => {
      const v = state.vehicles[i]
      if (!v) return
      const retreat = state.players.some((q) => q.ride === i)
      bot.visible = near(p, v.home, 35) && !v.wait
      bot.position.set(
        v.home.x + Math.sign(v.home.x) * (retreat ? 4.6 : 2.08),
        0.06 * Math.sin(t * 4),
        v.home.z + Math.sin(t) * 0.77,
      )
      bot.scale.setScalar(0.53)
      bot.rotation.y = Math.sign(v.home.x) * (retreat ? -1.57 : 1.57)
      bot.rotation.z = 0.14 * Math.sin(t * 6)
    })
    whirl.forEach((node, i) => {
      node.position.z = (i - 1) * depth * 0.41 + Math.sin(t * 0.36 + i) * 6
      node.visible = near(p, node.position, 60)
      node.position.y = basinHeight(node.position.x, node.position.z, r)
      node.rotation.y = t * 4 + i
    })
    tracksUpdate(state, id)
  }
}
