import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { charges, guarded, spillLimit, spillTime } from './racePowers'
import { powerModel, roadPowers } from './powerView'
import { Shapes } from '../shapes'
import { paint, paw, texture } from '../surface'
import type { Course } from './tracks/compiler'
import {
  coinKickTime,
  gridSize,
  maxPeels,
  rollTime,
  type Driver,
  type Power,
  type Race,
} from './simulation'

function mysteryFace() {
  const c = paint(256)
  const gradient = c.createLinearGradient(36, 0, 184, 256)
  gradient.addColorStop(0, '#5affef')
  gradient.addColorStop(0.35, '#1574ff')
  gradient.addColorStop(0.68, '#5c22e7')
  gradient.addColorStop(1, '#ff54cb')
  c.fillStyle = '#181046'
  c.fillRect(0, 0, 256, 256)
  c.beginPath()
  c.roundRect(12, 12, 232, 232, 40)
  c.fillStyle = gradient
  c.fill()
  c.lineWidth = 12
  c.strokeStyle = '#fff9ae'
  c.stroke()
  c.lineWidth = 32
  c.lineCap = 'round'
  c.strokeStyle = '#fff'
  c.shadowColor = '#271357'
  c.shadowOffsetY = 8
  c.beginPath()
  c.moveTo(81, 92)
  c.bezierCurveTo(85, 32, 180, 39, 177, 88)
  c.bezierCurveTo(176, 119, 130, 113, 127, 141)
  c.stroke()
  c.translate(126, 192)
  c.scale(34, 34)
  paw(c, '#ffed58')
  return texture(c)
}

function banana(ground = true) {
  const s = new Shapes()
  if (ground) {
    s.cylinder(0, 0.075, 0, 1.24, 0.06, '#311743', 1.24, 24)
    s.cylinder(0, 0.12, 0, 1.16, 0.04, '#ff5a37', 1.16, 24)
    s.cylinder(0, 0.15, 0, 0.98, 0.04, '#4d1841', 0.98, 24)
  }
  s.cylinder(0, 0.76, 0, 0.17, 1.09, '#ffce12', 0.42)
  s.cylinder(0.06, 1.41, 0, 0.15, 0.41, '#ffe733', 0.17).rotation.z = -0.32
  s.cylinder(0.13, 1.64, 0, 0.14, 0.14, '#6d341d').rotation.z = -0.32
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI * (0.25 + i / 2)
    const x = Math.sin(angle),
      z = Math.cos(angle)
    s.ball(x * 0.46, 0.57, z * 0.46, 0.26, 0.14, 0.6, '#ffec38', 10).rotation.set(
      0.78,
      angle,
      0,
      'YXZ',
    )
    s.ball(x * 0.87, 0.28, z * 0.87, 0.24, 0.11, 0.46, '#ffbf15', 10).rotation.set(
      -0.24,
      angle,
      0,
      'YXZ',
    )
  }
  return s.lights(new T.Group())
}

function pawCoin() {
  const s = new Shapes()
  s.cylinder(0, 0, 0, 0.94, 0.3, '#d77b0b', 0.94, 24).rotation.x = Math.PI / 2
  for (const side of [-1, 1]) {
    const z = 0.16 * side
    s.cylinder(0, 0, z, 0.86, 0.04, '#ffcb13', 0.86, 24).rotation.x = Math.PI / 2
    s.piece(new T.TorusGeometry(0.84, 0.084, 5, 24), 0, 0, z, '#fff68c')
    s.piece(new T.TorusGeometry(0.699, 0.035, 5, 24), 0, 0, z * 1.15, '#f49200')
    s.ball(0, -0.21, z * 1.2, 0.34, 0.24, 0.04, '#b95a06', 8)
    for (const x of [-1, 0, 1])
      s.ball(x * 0.32, x ? 0.15 : 0.32, z * 1.2, 0.13, 0.16, 0.04, '#b95a06', 8).rotation.z =
        -x * 0.4
  }
  return s.lights(new T.Group())
}

export function raceItems(scene: T.Scene, track: Course) {
  const { coins, gap, gates, pose } = track
  const drawPowers = roadPowers(scene, track)
  const boxes = track.boxes.map((box) => ({ ...box, frame: pose(box.d, box.x) }))
  const locations = coins.map(({ d, x }) => pose(d, x))
  const coin = pawCoin()
  const tokens = new T.InstancedMesh(
    coin.geometry,
    coin.material,
    coins.length + gridSize + spillLimit,
  )
  const crates = new T.InstancedMesh(
    new RoundedBoxGeometry(2.62, 2.62, 2.62, 2, 0.22),
    new T.MeshBasicMaterial({ map: mysteryFace() }),
    boxes.length + gates.length,
  )
  const rings = new T.InstancedMesh(
    new T.RingGeometry(1.34, 1.52, 28),
    new T.MeshBasicMaterial({ color: '#fff697', side: T.DoubleSide }),
    boxes.length,
  )
  const model = banana()
  const peels = new T.InstancedMesh(model.geometry, model.material, maxPeels + gridSize * 3)
  const meshes = [crates, rings, peels, tokens]
  scene.add(...meshes)
  for (const mesh of meshes) mesh.frustumCulled = false
  const temp = new T.Object3D()
  return (time: number, state: Race, p: Driver) => {
    drawPowers(state, p)
    for (const mesh of meshes) mesh.visible = !p.finish
    if (p.finish) return
    tokens.count = 0
    for (const [i, frame] of locations.entries()) {
      if (state.coinTimers[i]) continue
      const ahead = gap(p.d, coins[i].d)
      if (Math.abs(ahead) > 180) continue
      temp.position.copy(frame.position)
      temp.quaternion.copy(frame.rotation)
      temp.translateY(1.43 + 0.18 * Math.sin(time * 4 + i))
      temp.rotateY(time * 2.45 + i * 0.65)
      temp.scale.setScalar(ahead < 0 ? Math.min(1, -ahead / 12) : 1)
      temp.updateMatrix()
      tokens.setMatrixAt(tokens.count++, temp.matrix)
    }
    for (const q of state.drivers) {
      if (!q.coinKick || Math.abs(gap(p.d, q.d)) > 95) continue
      const age = 1 - q.coinKick / coinKickTime
      const frame = pose(q.d, q.x, q.air + 3.2 + age * 2.1)
      temp.position.copy(frame.position)
      temp.quaternion.copy(frame.rotation)
      temp.rotateY(age * Math.PI * 2)
      temp.scale.setScalar(0.67 * (1 - age ** 3))
      temp.updateMatrix()
      tokens.setMatrixAt(tokens.count++, temp.matrix)
    }
    for (const coin of state.loose) {
      const age = spillTime - coin.life
      const frame = pose(
        coin.d,
        coin.x,
        1.25 + Math.max(0, 1 - age * 1.5) * Math.abs(Math.sin(age * 10)) * 3,
      )
      temp.position.copy(frame.position)
      temp.quaternion.copy(frame.rotation)
      temp.rotateY(age * 7)
      temp.scale.setScalar(Math.min(1, coin.life * 3))
      temp.updateMatrix()
      tokens.setMatrixAt(tokens.count++, temp.matrix)
    }
    rings.count = crates.count = 0
    for (const [i, { d, x, stacked, aerial, frame }] of boxes.entries()) {
      if (state.boxTimers[i]) continue
      const ahead = gap(p.d, d)
      if (Math.abs(ahead) > 240 || (ahead <= 0 && ahead > -12 && Math.abs(x - p.x) < 2.7)) continue
      temp.position.copy(frame.position)
      temp.quaternion.copy(frame.rotation)
      temp.translateY(0.09)
      temp.rotateX(-Math.PI / 2)
      // Keep the chase camera clear as a box passes the driver.
      temp.scale.setScalar(ahead < 0 ? Math.min(1, Math.abs(ahead) / 11) : 1)
      temp.updateMatrix()
      rings.setMatrixAt(rings.count++, temp.matrix)
      temp.quaternion.copy(frame.rotation)
      if (aerial) temp.translateY(2.85)
      temp.translateY((stacked ? 1.6 : 1.95) + 0.23 * Math.sin(time * 3 + x))
      temp.rotateY(1.5 * time + x)
      if (stacked) temp.scale.multiplyScalar(0.85)
      temp.rotateZ(stacked ? 0.05 : 0.14)
      temp.updateMatrix()
      crates.setMatrixAt(crates.count++, temp.matrix)
      if (stacked) {
        temp.rotateZ(-0.05)
        temp.translateY(2.5)
        temp.rotateZ(-0.05)
        temp.updateMatrix()
        crates.setMatrixAt(crates.count++, temp.matrix)
      }
    }
    peels.count = 0
    for (const peel of state.peels) {
      if (Math.abs(gap(p.d, peel.d)) > 150) continue
      const frame = pose(peel.d, peel.x)
      temp.position.copy(frame.position)
      temp.quaternion.copy(frame.rotation)
      temp.scale.setScalar(Math.min(1, peel.life * 3))
      temp.updateMatrix()
      peels.setMatrixAt(peels.count++, temp.matrix)
    }
    for (const q of state.drivers) {
      if (!guarded(q) || q.fall || q.finish || Math.abs(gap(p.d, q.d)) > 90) continue
      const count = charges(q)
      for (let i = 0; i < count; i++) {
        const frame = pose(
          q.d - 3.5,
          q.x + (i - (count - 1) / 2) * 1.13,
          q.air + 0.42 + 0.12 * Math.sin(time * 6 + i),
        )
        temp.position.copy(frame.position)
        temp.quaternion.copy(frame.rotation)
        temp.scale.setScalar(0.7)
        temp.updateMatrix()
        peels.setMatrixAt(peels.count++, temp.matrix)
      }
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true
  }
}

// A ring of faceted gold stars follows the vehicle even on banked turns and jumps.
function goldStar() {
  const shapes = new Shapes()
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 0.4
    shapes.cylinder(
      -Math.sin(angle) * 0.18,
      Math.cos(angle) * 0.18,
      0,
      0.02,
      0.45,
      '#ffe135',
      0.22,
      5,
    ).rotation.z = angle
  }
  shapes.ball(0, 0, 0.075, 0.2, 0.2, 0.13, '#fff8a0', 8)
  return shapes.lights(new T.Group())
}

export function starOrbit(group: T.Group) {
  const model = goldStar()
  const stars = new T.InstancedMesh(model.geometry, model.material, 6)
  stars.frustumCulled = false
  group.add(stars)
  const temp = new T.Object3D()
  return (time: number, remaining: number) => {
    stars.visible = remaining > 0
    if (!stars.visible) return
    for (let i = 0; i < stars.count; i++) {
      const angle = time * 4 + (i * Math.PI) / 3
      temp.position.set(
        Math.sin(angle) * 2.55,
        1.5 + 0.8 * Math.cos(angle * 2 + time),
        Math.cos(angle) * 2.9,
      )
      temp.rotation.set(-0.3, 0, angle)
      temp.scale.setScalar(Math.min(1, remaining * 3))
      temp.updateMatrix()
      stars.setMatrixAt(i, temp.matrix)
    }
    stars.instanceMatrix.needsUpdate = true
  }
}

// Construct a prop only when its driver draws it. The car owns and disposes its set.
export function itemProp(power: Power) {
  if (power === 'Banana' || power === 'Bunch') {
    const peel = banana(false)
    peel.scale.setScalar(0.36)
    return peel
  }
  if (power === 'Star') return goldStar()
  if (power !== 'Aegis' && power !== 'Nova' && power !== 'Surge') return powerModel(power)
  const s = new Shapes()
  if (power === 'Aegis') {
    s.ball(0, 0, 0, 0.32, 0.32, 0.32, '#1173cd')
    s.piece(new T.TorusGeometry(0.33, 0.041, 6, 20), 0, 0, 0, '#62ffff')
    s.box(0, 0, 0.31, 0.38, 0.103, 0.08, '#fff')
    s.box(0, 0, 0.31, 0.1, 0.38, 0.08, '#fff')
  } else if (power === 'Nova') {
    s.ball(0, 0, 0, 0.236, 0.236, 0.236, '#ff57db')
    for (const k of [-1, 1])
      s.piece(new T.TorusGeometry(0.37, 0.036, 6, 22), 0, 0, 0, '#ffd7fa').rotation.set(
        0.97,
        k * 0.62,
        0,
      )
  } else {
    for (const k of [-1, 1]) {
      s.cylinder(k * 0.093, k * 0.177, 0, 0.014, 0.5, '#57ff99', 0.16, 5).rotation.z =
        k > 0 ? -0.45 : Math.PI - 0.45
    }
    s.box(0, 0, 0, 0.41, 0.13, 0.16, '#daff86', 0.04)
  }
  return s.lights(new T.Group())
}

// Use the authoritative countdown as a clock, including for a missed first room frame.
export function pickupBurst(parent: T.Group) {
  const shards = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    40,
  )
  const ring = new T.Mesh(
    new T.TorusGeometry(1, 0.042, 6, 40),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
  )
  ring.position.y = 1.36
  shards.frustumCulled = false
  parent.add(shards, ring)
  const temp = new T.Object3D()
  const pieces = Array.from({ length: shards.count }, (_, i) => {
    const a = 2.4 * i
    shards.setColorAt(i, new T.Color(['#fff9b8', '#51fffb', '#fff', '#ff78e7', '#8daaff'][i % 5]))
    return {
      x: Math.cos(a),
      y: Math.sin(a),
      z: Math.cos(i * 13.72),
      size: 0.11 + (0.17 * (i % 7)) / 6,
    }
  })
  return (roll: number, air: number) => {
    const age = 1 - roll / rollTime
    ring.visible = roll > 0 && age < 0.44
    shards.visible = roll > 0
    if (!roll) return
    ring.scale.setScalar(1 + age * 7)
    ring.position.y = air + 1.4
    ring.material.opacity = Math.max(0, 1 - age * 2.35)
    shards.material.opacity = Math.min(1, 2.4 * (1 - age))
    for (const [i, piece] of pieces.entries()) {
      const { x, y, z, size } = piece
      const radius = 0.85 + (1 - (1 - age) ** 3) * (2.4 + z * 0.87)
      temp.position.set(
        x * radius,
        air + 1.44 + y * radius * 0.68 + age * (4.2 - 5 * age),
        z + age * 3.4,
      )
      temp.rotation.set(age * 9 + i, age * 14 + z, age * 5 + i)
      temp.scale.set(size * (1 - age), size * 1.6 * (1 - age), 0.07)
      temp.updateMatrix()
      shards.setMatrixAt(i, temp.matrix)
    }
    shards.instanceMatrix.needsUpdate = true
  }
}
