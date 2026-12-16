import * as T from 'three'
import { Shapes, ring } from '../../shapes'
import { paint, texture } from '../../surface'
import type { Block, State } from '../../arena'
import { cartSignal } from '../../escortDisplay'
import { radius } from '../../escort'
import { rail, leg, districts } from './definition'
import { fields } from './fields'
import { hauler } from './hauler'

const navy = '#193452',
  gold = '#ffb91f',
  ivory = '#fff4d1',
  jade = '#008b89',
  mint = '#65ffdc'
const sides = [-1, 1]
function sunflower(s: Shapes, x: number, y: number, z: number, r: number) {
  s.cylinder(x, y / 2, z, r * 0.075, y, '#469844')
  for (const sign of sides)
    s.ball(
      x + sign * r * 0.42,
      y * 0.56,
      z,
      r * 0.62,
      r * 0.22,
      r * 0.28,
      '#77c944',
      10,
    ).rotation.z = sign * 0.49
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    s.ball(
      x + Math.cos(a) * r * 0.69,
      y + Math.sin(a) * r * 0.69,
      z,
      0.42 * r,
      0.16 * r,
      0.12 * r,
      i % 2 ? gold : '#ffe33b',
      8,
    ).rotation.z = a
  }
  s.ball(x, y, z, 0.49 * r, 0.49 * r, 0.27 * r, '#803630', 14)
  s.ball(x, y, z, 0.38 * r, 0.38 * r, 0.31 * r, '#572539', 14)
}
function sign(
  scene: T.Scene,
  x: number,
  y: number,
  z: number,
  label: string,
  w: number,
  reverse = false,
) {
  const c = paint(1024, 180)
  c.fillStyle = navy
  c.fillRect(0, 0, 1024, 180)
  c.strokeStyle = gold
  c.lineWidth = 10
  c.strokeRect(6, 6, 1012, 168)
  c.font = 'italic 1000 112px sans-serif'
  c.textAlign = 'center'
  c.fillStyle = ivory
  c.fillText(label.toUpperCase(), 512, 130, 925)
  const plate = new T.Mesh(
    new T.PlaneGeometry(w, w * 0.176),
    new T.MeshBasicMaterial({ map: texture(c) }),
  )
  plate.position.set(x, y, z)
  if (reverse) plate.rotation.y = Math.PI
  scene.add(plate)
}
function wheel(parent: T.Object3D, r: number) {
  const s = new Shapes(),
    rotor = new T.Group()
  for (const side of sides) {
    s.piece(new T.TorusGeometry(r, r * 0.076, 8, 48), 0, 0, side * r * 0.28, gold)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      s.box(
        r * 0.5 * Math.cos(a),
        r * 0.5 * Math.sin(a),
        side * r * 0.28,
        r,
        r * 0.056,
        r * 0.055,
        ivory,
      ).rotation.z = a
    }
  }
  for (let i = 0; i < 26; i++) {
    const a = (i * Math.PI) / 13
    s.box(r * Math.cos(a), r * Math.sin(a), 0, r * 0.075, r * 0.13, r * 0.62, jade).rotation.z = a
  }
  s.cylinder(0, 0, 0, r * 0.17, r * 0.74, navy).rotation.x = Math.PI / 2
  s.finish(rotor, true)
  parent.add(rotor)
  return rotor
}
function glass(geometry: T.BufferGeometry) {
  return new T.Mesh(
    geometry,
    new T.MeshPhongMaterial({
      color: '#69edff',
      transparent: true,
      opacity: 0.2,
      side: T.DoubleSide,
      depthWrite: false,
      shininess: 85,
    }),
  )
}

function payload(scene: T.Scene) {
  const tram = new T.Group(),
    s = new Shapes()
  const drive = hauler(tram)
  const circle = ring(tram, radius, 0.16, 0.098, gold)
  const halo = ring(tram, radius - 0.27, 0.045, 0.099, ivory)
  const band = ring(tram, radius, 0.65, 0.089, gold)
  band.material.transparent = true
  band.material.depthWrite = false
  for (let j = 0; j < 64; j++) {
    const a = (j * Math.PI) / 32
    s.box(
      Math.sin(a) * (radius - 0.42),
      0.098,
      Math.cos(a) * (radius - 0.42),
      j % 4 ? 0.045 : 0.12,
      0.02,
      j % 4 ? 0.14 : 0.29,
      '#ffffff',
    ).rotation.y = a
  }
  const ticks = s.lights(tram)
  scene.add(tram)
  return (time: number, state: State) => {
    const e = state.escort!
    const point = rail(e.distance),
      ahead = rail(Math.min(3 * leg, e.distance + 0.7)),
      behind = rail(Math.max(0, e.distance - 0.7))
    tram.position.copy(point)
    tram.rotation.y = Math.atan2(behind.x - ahead.x, behind.z - ahead.z)
    const signal = cartSignal(e)
    circle.material.color.set(signal)
    drive(time, e.distance, signal)
    band.material.color.set(signal)
    band.material.opacity = 0.26 + 0.1 * Math.sin(time * (e.contested ? 8 : 3))
    ticks.material.color.set(signal)
    ticks.rotation.y = e.distance * 0.14
    halo.scale.setScalar(0.91 + Math.sin(time * 3) * 0.025)
  }
}

export function bloomworksScenery(scene: T.Scene, blocks: Block[], r: number, d: number) {
  const s = new Shapes(),
    lights = new Shapes()
  s.box(0, -0.32, 0, r * 2, 0.6, d * 2, '#ceb494')
  for (const [j, z] of [40, 0, -40].entries()) {
    const color = ['#f9d6a5', '#92aabb', '#a5d6b1'][j]
    s.box(0, -0.045, z, 56, 0.08, 40, color)
    for (let i = -19; i <= 19; i += 2) s.box(0, 0, z + i, 56, 0.009, 0.023, '#817773')
    for (let i = -26; i <= 26; i += 2) s.box(i, 0, z, 0.024, 0.009, 40, '#817773')
    for (const side of sides) {
      for (let n = 0; n < 6; n++) {
        const x = side * (32 + (n % 2) * 4),
          h = 10 + ((n * 11 + j * 7) % 14)
        s.box(
          x,
          h / 2,
          z - 16 + n * 6.5,
          7,
          h,
          6.35,
          [jade, '#ed7747', '#e4bc83', '#5289aa'][(n + j) % 4],
          0.35,
        )
        for (let level = 4; level < h; level += 3)
          s.box(x - side * 3.51, level, z - 16 + n * 6.5, 0.1, 1.4, 4.7, navy)
        s.box(x, h, z - 16 + n * 6.5, 7.36, 0.42, 6.6, ivory)
        if (j !== 1 && n % 2 === 0) sunflower(s, x, h + 3, z - 16 + n * 6.5, 2.4)
      }
    }
  }
  // One continuous paved route with twin rails and directional chevrons.
  for (let i = 0; i < 3 * leg; i += 2) {
    const from = rail(i),
      to = rail(i + 2),
      x = (from.x + to.x) / 2,
      z = (from.z + to.z) / 2
    const a = Math.atan2(from.x - to.x, from.z - to.z)
    s.box(x, 0.018, z, 6.5, 0.023, 2.06, '#537181').rotation.y = a
    s.cylinder(from.x, 0.018, from.z, 3.25, 0.023, '#537181')
    for (const dir of sides) {
      const offset = 1.22 * dir
      lights.box(
        x + offset * Math.cos(a),
        0.045,
        z - offset * Math.sin(a),
        0.102,
        0.024,
        2.18,
        gold,
      ).rotation.y = a
      if (i % 4 === 0)
        lights.box(
          x + dir * 0.32 * Math.cos(a),
          0.049,
          z - dir * 0.32 * Math.sin(a),
          0.81,
          0.024,
          0.19,
          ivory,
        ).rotation.y = a - dir * 0.57
    }
  }
  for (const b of blocks) {
    const { x, z, w, d: depth, h, kind } = b,
      base = b.bottom ?? 0
    const accent = z > 20 ? '#f75b39' : z < -20 ? jade : '#4475ae'
    const shop = kind === 'tower' || kind === 'station' || kind === 'island'
    s.box(
      x,
      (h + base) / 2,
      z,
      w,
      h - base,
      depth,
      kind === 'step' ? ivory : shop ? accent : navy,
      kind === 'step' ? 0 : 0.12,
    )
    if (kind === 'step' && !b.launch) {
      s.box(x, h, z + depth / 2 - 0.039, w, 0.018, 0.074, navy)
      for (const side of sides)
        s.box(x + side * (w / 2 - 0.11), h + 0.009, z, 0.2, 0.04, depth, gold)
      continue
    }
    s.box(x, h - 0.12, z, w + 0.055, 0.23, depth + 0.055, b.launch ? mint : gold)
    if (kind === 'rim') continue
    if (kind === 'pod') {
      s.cylinder(x, h * 0.5, z, w * 0.55, h, '#ca653c', w * 0.43)
      s.cylinder(x, h - 0.16, z, w * 0.57, 0.32, ivory)
      s.cylinder(x, h, z, w * 0.5, 0.1, '#763c42')
    }
    if (b.launch) {
      for (const sign of sides)
        lights.box(x + 0.45 * sign, 0.23, z, 1.25, 0.04, 0.29, navy).rotation.y =
          -sign * Math.sign(b.launch.z) * -0.6
    } else if (shop) {
      for (const side of sides) {
        for (const y of [1.73, 5.8]) {
          if (y + 1.18 > h) continue
          s.box(x, y, z + (side * depth) / 2, w - 0.95, 2.11, 0.07, navy)
          s.box(x + (side * w) / 2, y, z, 0.07, 2.11, depth - 0.95, navy)
          for (let n = -1; n <= 1; n++) {
            s.box(
              x + (n * (w - 0.92)) / 3,
              y,
              z + side * (depth / 2 + 0.065),
              (w - 1.6) / 3,
              1.76,
              0.08,
              '#469bb2',
            )
            s.box(
              x + side * (w / 2 + 0.065),
              y,
              z + (n * (depth - 0.92)) / 3,
              0.08,
              1.76,
              (depth - 1.6) / 3,
              '#469bb2',
            )
          }
        }
        if (z > 20)
          for (let n = 0; n < 9; n++) {
            s.box(
              x + ((n - 4) * w) / 9,
              3.22,
              z + side * (depth / 2 + 0.36),
              w / 9,
              0.22,
              0.88,
              n % 2 ? ivory : '#ff7139',
            ).rotation.x = side * 0.32
          }
      }
      if (kind === 'tower' && Math.abs(x) > 14 && Math.abs(z) > 20) sunflower(s, x, h + 3, z, 2.24)
    } else if (kind === 'arch') {
      if (Math.abs(z) > 60) {
        for (const signSide of sides)
          sign(
            scene,
            x,
            h - 0.77,
            z + signSide * 0.94,
            z > 0 ? 'Sunseed Station' : 'Grand Greenhouse',
            8,
            signSide < 0,
          )
        continue
      }
      sign(scene, x, h - 1, z + 1.57, z > 0 ? 'A  /  Wheelworks' : 'B  /  Greenhouse', 11)
      sign(scene, x, h - 1, z - 1.57, z > 0 ? 'A  /  Market' : 'B  /  Wheelworks', 11, true)
    } else if (kind === 'bulk' || kind === 'bench') {
      s.box(x, 0.25, z, w + 0.04, 0.3, depth + 0.04, jade, 0.06)
      for (const face of sides) {
        for (let j = -1; j <= 1; j++) {
          s.box(
            x + j * w * 0.29,
            h * 0.52,
            z + face * depth * 0.5,
            w * 0.26,
            h * 0.53,
            0.05,
            '#285274',
            0.04,
          )
          s.box(
            x + j * w * 0.29,
            h * 0.52,
            z + face * (depth * 0.5 + 0.03),
            w * 0.22,
            h * 0.46,
            0.05,
            '#193958',
            0.04,
          )
        }
        for (let j = -4; j <= 4; j++) {
          const px = x + j * 0.395,
            pz = z + face * (depth / 2 - 0.22)
          const py = h + 0.17 + 0.085 * Math.cos(j * 2.7)
          s.ball(px, py, pz, 0.43, 0.3, 0.43, j % 2 ? '#4baf52' : '#76c747', 8)
          s.ball(px, py + 0.12, pz + face * 0.33, 0.145, 0.145, 0.13, j % 3 ? gold : '#ff7754', 7)
        }
      }
      for (let n = -1; n <= 1; n++)
        s.ball(x + n * 1.1, h + 0.14, z, 1.06, 0.54, 1.14, n ? '#449354' : '#74bc47', 10)
    }
  }
  for (const side of sides) {
    sunflower(s, side * 10, 8, 61, 2.53)
    sunflower(s, side * 10, 10, -61, 3.5)
    for (let j = 0; j < 7; j++) sunflower(s, side * 27, 4 + (j % 3), -29 - j * 5, 1.56)
  }
  for (const side of sides) {
    for (let i = 0; i < 5; i++) {
      const z = 4 * i - 8
      s.cylinder(side * 26, 4, z, 0.94, 8, navy)
      for (let j = 1; j <= 4; j++) s.cylinder(side * 26, 2 * j, z, 1.04, 0.24, gold)
      s.cylinder(side * 26, 9, z, 0.72, 2, '#357591')
      s.cylinder(side * 26, 10, z, 0.85, 0.23, ivory)
    }
    for (let i = 0; i < 3; i++) {
      const z = -55 + i * 12

      for (let j = 0; j < 7; j++) {
        const a = (j * Math.PI * 2) / 7
        const b = s.ball(
          side * 25 + Math.cos(a),
          2.6,
          z + Math.sin(a),
          0.77,
          2.2,
          0.39,
          j % 2 ? '#84c942' : '#299945',
          9,
        )
        b.rotation.z = -Math.cos(a) * 0.59
        b.rotation.x = Math.sin(a) * 0.59
      }
    }
  }
  for (const row of [33, 52, 59]) {
    for (let i = 0; i < 27; i++) {
      const x = i - 13,
        y = 8.6 + 0.014 * x * x
      s.box(x, y, row, 1.1, 0.055, 0.05, navy).rotation.z = x * 0.028
      const color = [gold, '#ff6162', jade, ivory][(i + row) % 4]
      s.cylinder(x, y - 0.47, row, 0.43, 0.89, color, 0.015, 3).rotation.y = Math.PI / 2
    }
  }
  for (const b of blocks) {
    if (b.kind !== 'island' && b.kind !== 'station') continue
    for (const dir of sides) {
      const z = b.z + dir * (b.d / 2 + 0.11)
      const tint = b.z > 20 ? '#f89941' : b.z < -20 ? '#8ae697' : gold
      for (let i = -1; i <= 1; i++) {
        const x = b.x + (i * (b.w - 0.92)) / 3
        s.box(x - 0.28, 1.8, z, 0.055, 1.47, 0.05, '#7ecce2').rotation.z = -0.42
        s.box(x + 0.68, 1.76, z, 0.06, 1.73, 0.05, navy)
        if (b.z > 20) {
          s.box(x, 0.83, z, (b.w - 0.9) / 3, 0.32, 0.38, '#9b462e')
          for (let j = -1; j < 2; j++)
            s.ball(x + j * 0.38, 1.1, z, 0.23, 0.22, 0.21, j ? tint : '#7ad52b', 8)
        }
      }
      s.box(b.x, 0.24, z, b.w, 0.4, 0.19, ivory)
    }
  }
  sign(scene, 9, 5.11, 42.15, districts[0], 8)
  const wheels = sides.map((side) => {
    const rotor = wheel(scene, 5)
    rotor.position.set(side * 17, 13, 0)
    s.box(17 * side, 6, -2.5, 1, 13, 1.2, navy)
    return rotor
  })
  const tube = glass(new T.CylinderGeometry(2.6, 2.6, 19, 32, 1, true))
  tube.position.set(-10, 7.27, 0)
  tube.rotation.z = Math.PI / 2
  scene.add(tube)
  for (let x = -19; x < 0; x += 3)
    s.piece(new T.TorusGeometry(2.63, 0.085, 6, 32), x, 7.27, 0, ivory).rotation.y = Math.PI / 2
  const roof = glass(new T.CylinderGeometry(28, 28, 50, 48, 1, true, 0, Math.PI))
  roof.rotation.set(0, 0, Math.PI / 2)
  roof.rotateX(Math.PI / 2)
  roof.position.set(0, 2, -48)
  scene.add(roof)
  for (let z = -72; z <= -24; z += 6)
    s.piece(new T.TorusGeometry(28, 0.24, 6, 48, Math.PI), 0, 2, z, ivory)
  for (let i = 0; i <= 12; i++)
    s.box(
      28 * Math.cos((i * Math.PI) / 12),
      2 + 28 * Math.sin((i * Math.PI) / 12),
      -48,
      0.18,
      0.18,
      49,
      jade,
    )
  s.finish(scene)
  lights.lights(scene)
  sunflower(s, 0, 12, 0, 6)
  const flower = s.finish(scene)
  const update = payload(scene),
    effects = fields(scene)
  return (time: number, state?: State) => {
    for (const rotor of wheels) rotor.rotation.z = time * 0.38
    if (!state?.escort) return
    update(time, state)
    effects(time, state)
    flower.visible = state.escort.delivered
    if (flower.visible) {
      flower.position.copy(rail(state.escort.distance))
      flower.scale.setScalar(Math.min(1, 0.15 + state.escort.notice * 0.55))
      flower.rotation.y = time * 1.8
    }
  }
}
