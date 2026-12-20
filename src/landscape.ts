import { around } from './spatial.ts'
import * as T from 'three'
import { Shapes } from './shapes'
import { randomSequence, paint, texture } from './surface'
import { panel, tier } from './buildings'
import { coreRadius, type Block } from './arena'
import { curbPosts } from './ambient'
import { sway, type Breeze } from './ambientView'

export function landscape(
  scene: T.Scene,
  s: Shapes,
  map: number,
  blocks: Block[],
  radius: number,
  wind?: Breeze,
) {
  const outskirts = new T.Group()
  outskirts.scale.setScalar(radius / coreRadius)
  scene.add(outskirts)
  const far = new Shapes(),
    rand = randomSequence(713)
  const night = map === 2,
    desert = map === 1
  const steel = ['#365779', '#74353b', '#25254d'][map]
  const trim = ['#ffa01a', '#ffc850', '#38eeff'][map]
  const moving: ((time: number) => void)[] = []
  s.box(0, -1.34, 0, 2 * radius + 0.6, 2.6, 2 * radius + 0.6, steel)
  const { segments, step } = curbPosts(radius)
  for (const sign of [-1, 1]) {
    for (let i = -segments; i <= segments; i++) {
      const p = i * step
      for (const a of [true, false]) {
        const edge = (y: number, h: number, w: number, d: number, col: string) =>
          s.box(a ? p : radius * sign, y, a ? radius * sign : p, a ? w : d, h, a ? d : w, col)
        edge(0.07, 0.18, step - 0.05, 0.49, steel)
        edge(0.17, 0.04, step - 0.3, 0.19, night && i % 2 ? '#ff43b3' : trim)
        edge(0.29, 0.54, 0.22, 0.52, steel)
      }
    }
  }

  function branch(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    width: number,
    color: string,
  ) {
    const dir = new T.Vector3(dx, dy, dz)
    const m = far.cylinder(
      x + dx / 2,
      y + dy / 2,
      z + dz / 2,
      width * 0.64,
      dir.length(),
      color,
      width,
      7,
    )
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize())
  }
  function tree(x: number, y: number, z: number, r: number) {
    const palette = night
      ? ['#853b90', '#d34c9b', '#ff77c6', '#ffc1df']
      : ['#167359', '#409c40', '#79c739', '#c2e94d']
    const trunk = night ? '#562e63' : '#73443a'
    branch(x, y, z, -0.38 * r, r * 3.1, 0.2 * r, 0.46 * r, trunk)
    for (let i = 0; i < 5; i++) {
      const a = i * 2.39
      const dx = Math.cos(a) * r * 1.57,
        dz = Math.sin(a) * r * 1.5
      const up = 3.1 + i * 0.36
      branch(x - 0.26 * r, y + 1.6 * r, z, dx, (up - 1.6) * r, dz, r * 0.22, trunk)
      for (let j = 0; j < 4; j++) {
        const size = r * (1.72 - Math.abs(j - 1) * 0.32)
        far.ball(
          x + dx + rand() * 0.45 * r,
          y + (up + j * 0.46) * r,
          z + dz,
          size,
          size * 0.71,
          size,
          palette[j],
          7,
        )
      }
    }
    for (let j = 0; j < 9; j++) {
      const a = j * 2.39
      far.ball(
        x + Math.sin(a) * r * 2.43,
        y + (3.48 + rand() * 2.2) * r,
        z + Math.cos(a) * r * 2.43,
        r * 0.89,
        r * 0.71,
        r * 0.82,
        palette[1 + (j % 3)],
        6,
      )
    }
  }

  function rock(x: number, y: number, z: number, r: number, h: number) {
    // Offset strata and buttresses keep each mesa silhouette different.
    const colors = ['#853950', '#aa4141', '#cb5332', '#f3823c', '#c15431', '#e36536', '#ffa650']
    let top = y - h
    for (const [j, t] of [0.32, 0.51, 0.68, 0.72, 0.84, 0.945, 1].entries()) {
      const end = y - h + t * h,
        rad = r * (1 + (1 - t) * 0.5 + rand() * 0.16)
      far.cylinder(
        x,
        (top + end) / 2,
        z,
        rad,
        end - top + 0.1,
        colors[j],
        rad * (j === 6 ? 0.92 : 1.04),
        9,
      )
      for (let n = 0; n < 6; n++) {
        const a = n * 2.39 + x,
          extent = rad * (0.1 + rand() * 0.27)
        const m = far.piece(
          new T.DodecahedronGeometry(1),
          x + Math.sin(a) * rad * 0.94,
          end - (end - top) * 0.48,
          z + Math.cos(a) * rad * 0.94,
          colors[j],
        )
        m.scale.set(extent, (end - top) * 0.75, extent)
        m.rotation.y = a
      }
      top = end
    }
  }
  function cactus(x: number, y: number, z: number, r: number) {
    const cactus = '#2a8969'
    branch(x, y, z, 0, r * 3.9, 0, r * 0.39, cactus)
    for (const j of [-1, 1]) {
      const a = 1.6 + j * 0.37
      branch(x, y + a * r, z, j * r * 0.86, 0.31 * r, 0, r * 0.27, cactus)
      branch(x + j * r * 0.83, y + (a + 0.18) * r, z, 0, 1.14 * r, 0, r * 0.24, '#4ca46b')
      far.ball(x + j * r * 0.83, y + (a + 1.34) * r, z, r * 0.23, r * 0.24, r * 0.23, '#bed459', 6)
    }
    far.ball(x, y + 3.9 * r, z, r * 0.26, r * 0.23, r * 0.26, '#d7e252', 6)
    far.ball(x, y + 4.18 * r, z, r * 0.2, r * 0.18, r * 0.2, '#ff4960', 6)
  }
  function island(x: number, y: number, z: number, r: number) {
    far.cylinder(x, y - r * 0.88, z, r, 1.6 * r, '#5e7099', 0.28 * r, 9)
    for (let j = 0; j < 10; j++) {
      const a = j * Math.PI * 0.2
      const u = x + Math.sin(a) * r * 0.78,
        v = z + Math.cos(a) * r * 0.78
      const drop = r * (0.5 + rand())
      far.cylinder(
        u,
        y - drop * 0.52,
        v,
        r * 0.3,
        drop,
        j % 3 ? '#8f88a0' : '#b2988a',
        0.087 * r,
        6,
      )
      far.ball(u, y - 0.25, v, r * 0.34, r * 0.16, r * 0.33, j % 2 ? '#59b63e' : '#8ad238', 7)
    }
    far.cylinder(x, y - 0.66, z, r * 1.04, 1.25, '#4d9447', r, 12)
    far.cylinder(x, y - 0.07, z, r * 0.98, 0.21, '#96d63d', r * 1.05, 12)
  }
  function waterfall(x: number, y: number, z: number, r: number) {
    const flow = new Shapes()
    for (let i = 0; i < 10; i++) {
      const h = 14 + rand() * 9
      far.box(
        (i - 4.5) * r * 0.26 + x,
        y - h * 0.5,
        z,
        r * 0.32,
        h,
        0.65,
        ['#73edf5', '#4cc8f4', '#a8f4f9'][i % 3],
      )
      flow.box((i - 4.5) * r * 0.26, y - 3 - rand() * 12, 0, 0.07, rand() * 3 + 1, 0.04, '#f3ffff')
      far.ball((i - 4.5) * r * 0.26 + x, y + 0.01, z, r * 0.27, 0.21, 0.56, '#daffff', 6)
    }
    const lines = flow.finish(outskirts)
    lines.castShadow = false
    lines.position.set(x, 0, z + 0.36)
    moving.push((time) => (lines.position.y = -((time * 4) % 4)))
  }
  function turbine(x: number, y: number, z: number, r: number, angle: number) {
    far.cylinder(x, y + r * 0.54, z, r * 0.054, r * 1.14, '#f7faf6', r * 0.119, 12)
    far.cylinder(x, y + 0.27 * r, z, r * 0.134, r * 0.22, '#ff8b18', r * 0.14, 12)
    const rotor = new T.Group()
    rotor.position.set(x, y + 1.11 * r, z)
    rotor.rotation.y = angle
    outskirts.add(rotor)
    const blades = new Shapes()
    blades.ball(0, 0, 1, r * 0.117, r * 0.117, r * 0.14, '#ff9416', 10)
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3
      for (const [offset, width, length, color] of [
        [0.46, 0.079, 0.76, '#ffffff'],
        [0.86, 0.049, 0.12, '#ff9212'],
      ] as const) {
        blades.cylinder(
          Math.sin(a) * offset * r,
          Math.cos(a) * offset * r,
          1,
          width * r * 0.5,
          length * r,
          color,
          width * r,
          5,
        ).rotation.z = -a
      }
    }
    const spin = blades.finish(rotor)
    spin.castShadow = false
    moving.push((t) => (spin.rotation.z = 0.6 * t + x))
  }
  if (!map) {
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4,
        x = 67 * Math.cos(a),
        z = 69 * Math.sin(a),
        y = rand() * 20 - 7
      island(x, y, z, 6 + rand() * 6)
      tree(x - 2, y, z, 1.4)
      if (j % 2) turbine(x + 3, y, z, 8, -a - 1)
    }
    for (const [x, z, r, y] of [
      [-21, -34, 10, 3],
      [15, -37, 12, 6],
      [-37, 9, 10, 1],
      [37, 1, 9, 0],
      [12, 37, 9, 3],
      [-32, 34, 10, 4],
    ]) {
      island(x, y, z, r)
      tree(x - 4, y, z, 1.24)
      turbine(x + 2, y, z, r * 1.02, Math.atan2(-x, -z))
      if (z < 0) waterfall(x, y, z + r * 1.04, 1.6)
    }
    // Suspended transit gate at the north end.
    const gate = new T.Group()
    outskirts.add(gate)
    gate.position.set(-5, 9, -45)
    gate.rotation.y = 0.28
    const hoops = new Shapes()
    for (const [r, t, c] of [
      [13, 1.13, '#ecf9ff'],
      [11.93, 0.36, '#31658b'],
      [11.52, 0.17, '#74fcff'],
    ] as const)
      hoops.piece(new T.TorusGeometry(r, t, 8, 72), 0, 0, 0, c)
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6
      hoops.piece(
        new T.TorusGeometry(13, 1.23, 8, 5, 0.24),
        0,
        0,
        0,
        j % 3 ? '#557599' : '#ff9220',
      ).rotation.z = a - 0.12
      hoops.box(Math.sin(a) * 13, Math.cos(a) * 13, 1.22, 1.6, 0.38, 0.28, '#90faff').rotation.z =
        -a
    }
    hoops.finish(gate).castShadow = false
  }
  if (desert) {
    for (let j = 0; j < 29; j++) {
      const a = j * 2.4,
        r = 57 + rand() * 24
      const x = Math.sin(a) * r,
        z = Math.cos(a) * r,
        y = rand() * 24 + 1
      rock(x, y, z, 4 + rand() * 6, 34)
      rock(x + 6, y - 6, z + 3, 3, 33)
    }
    for (const [x, z, r, y] of [
      [23, -41, 10, 8],
      [-36, 7, 6, 6],
      [41, 4, 11, 13],
      [-9, 40, 9, 9],
      [-30, 32, 7, 14],
    ]) {
      rock(x, y, z, r, 33)
      cactus(x - 2, y, z, 1.68)
      cactus(x + 2, y, z + 1, 0.95)
    }
    for (const [x, z, angle] of [
      [-12, -42, 0],
      [46, 27, 1.2],
    ]) {
      for (const sign of [-1, 1])
        rock(x + sign * 14 * Math.cos(angle), 6, z - sign * 14 * Math.sin(angle), 4.6, 31)
      for (let j = 0; j <= 16; j++) {
        const a = (j * Math.PI) / 16,
          u = Math.cos(a) * 14,
          y = 4 + Math.sin(a) * 14
        const part = far.box(
          x + u * Math.cos(angle),
          y,
          z - u * Math.sin(angle),
          4.4 + rand() * 1.7,
          3.8,
          5 + rand() * 1.5,
          j % 3 ? '#cf5731' : '#ec7536',
          0.52,
        )
        part.rotation.order = 'YXZ'
        part.rotation.set(0, angle, a + 0.08 * rand())
      }
    }
    for (const sign of [-1, 1]) {
      const z = sign * 31
      for (let j = -2; j <= 2; j++) {
        const x = j * 14
        far.cylinder(x, -6, z, 0.74, 28, steel, 1.18, 7)
        far.cylinder(x, 7.86, z, 0.94, 1.05, trim, 0.94, 7)
        if (j === 2) continue
        for (let i = 0; i < 12; i++) {
          const a = (Math.PI * i) / 12,
            b = (Math.PI * (i + 1)) / 12
          const u = x + (14 * i) / 12,
            y = 7.6 - 2 * Math.sin(a)
          branch(u, y, z, 14 / 12, 2 * (Math.sin(a) - Math.sin(b)), 0, 0.059, steel)
          far.cylinder(u, y - 0.58, z, 0.42, 1.22, ['#fff3b1', '#ff5530', '#22bbc1'][i % 3], 0, 3)
        }
      }
    }
  }
  if (night) {
    const glow = new Shapes()
    for (let i = 0; i < 38; i++) {
      const a = i * 2.4,
        r = 44 + rand() * 39
      const x = Math.sin(a) * r,
        z = Math.cos(a) * r,
        h = rand() * 39 + 1
      const w = 4 + rand() * 6,
        color = ['#fd3aaf', '#51faff', '#a879ff'][i % 3]
      tier(far, x, z, w, w, 0.51, i % 2 ? '#1f2155' : '#303171', [
        [-30, 0],
        [h, 0],
        [h + 1, 0.8],
      ])
      far.box(x, h + 1, z, w * 0.6, 2, w * 0.6, '#1c1a47')
      if (i % 3) glow.cylinder(x, h + 4, z, 0.06, 6, color, 0.19, 6)
      glow.box(x, h - 0.63, z, w + 0.14, 0.29, w + 0.14, color)
      glow.box(x + w * 0.28, h / 2 - 9, z, 0.32, h + 17, w + 0.09, color)
      glow.box(x, h / 2 - 9, z + w * 0.33, w + 0.09, h + 17, 0.17, color)
      for (let j = 0; j < 20; j++) {
        const y = h - 2 - j * 1.72
        const hue = ['#3466bd', '#8386ff', '#51c6ff', '#6240b2'][Math.floor(rand() * 4)]
        glow.box(x, y, z, w + 0.055, 0.12 + rand() * 0.26, w + 0.055, hue)
        const offset = (rand() - 0.5) * w * 0.67
        glow.box(x + offset, y + 0.6, z, w * 0.23, 0.45, w + 0.08, j % 4 === 0 ? '#99ffff' : hue)
        glow.box(x, y + 0.6, z + offset, w + 0.08, 0.45, w * 0.19, j % 4 === 1 ? '#ec89fc' : hue)
      }
    }
    for (const z of [-35, 37]) {
      for (const y of [-3, 4]) {
        far.box(0, y, z, 82, 1.1, 3.8, steel)
        glow.box(0, y, z, 82, 0.24, 4, y < 0 ? '#b252ff' : '#33fbff')
      }
      for (const x of [-32, -12, 12, 32]) {
        far.box(x, -11, z, 1.7, 30, 4.2, steel)
        glow.box(x, -11, z, 0.41, 28, 4.26, '#ef64ff')
      }
    }
    for (const [x, z] of [
      [-21, -34],
      [34, -10],
      [5, 38],
      [-38, 8],
    ]) {
      const a = Math.atan2(-x, -z),
        r = 6
      const board = new T.Group()
      board.position.set(x, 14, z)
      board.rotation.y = a
      outskirts.add(board)
      const frame = new Shapes()
      frame.box(0, 0, 0, 14, 9, 0.72, '#e649ca', 0.22)
      frame.box(0, -10, 0, 2.1, 12, 0.45, '#302351')
      frame.finish(board).castShadow = false
      const ad = paint(768, 480)
      const g = ad.createLinearGradient(0, 0, 720, 420)
      g.addColorStop(0, '#1acbfc')
      g.addColorStop(0.52, '#6337e9')
      g.addColorStop(1, '#ff347e')
      ad.fillStyle = g
      ad.fillRect(0, 0, 768, 480)
      ad.fillStyle = '#fffbcc'
      ad.font = 'italic 1000 112px sans-serif'
      ad.shadowColor = '#570669'
      ad.shadowOffsetY = 12
      ad.fillText('HAM', 34, 207, 298)
      ad.fillText('POP!', 34, 314, 298)
      for (let k = 0; k < 8; k++) ad.fillRect(44 + 34 * k, 356, 26, 10)
      const haze = paint(128)
      const glowColor = haze.createRadialGradient(64, 64, 0, 64, 64, 64)
      glowColor.addColorStop(0, '#ffb9ee94')
      glowColor.addColorStop(1, '#dd03ff00')
      haze.fillStyle = glowColor
      haze.fillRect(0, 0, 128, 128)
      const aura = new T.Mesh(
        new T.PlaneGeometry(29, 19),
        new T.MeshBasicMaterial({
          map: texture(haze),
          blending: T.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        }),
      )
      aura.position.z = 0.41
      board.add(aura)
      const sign = panel(board, ad, 0, 0, 0.37, 13.4, 8.52, 0)
      const image = new Image()
      image.addEventListener(
        'load',
        () => {
          ad.drawImage(image, 315, 6, 472, 472)
          sign.material.map!.needsUpdate = true
        },
        { once: true },
      )
      image.src = 'art/' + (x < 0 ? (z < 0 ? 3 : 1) : z < 0 ? 2 : 4) + '.webp'
      for (let i = 0; i < 2; i++)
        glow.piece(
          new T.TorusGeometry(r + 1.6 * i, 0.13, 5, 64),
          x,
          20 + i * 2,
          z,
          i ? '#ff40d0' : '#63ffff',
        ).rotation.x = 1.48
    }
    glow.lights(outskirts)
  }
  // Frame the playable edge with scenery outside the orbit camera's travel.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    for (const u of [-21, -13, 8, 19]) {
      const r = 31 + rand() * 2
      const x = Math.sin(a) * r + Math.cos(a) * u,
        z = Math.cos(a) * r - Math.sin(a) * u
      if (night) {
        far.box(x, -6, z, 6, 13, 6, steel)
        far.box(x, 0.65, z, 6.12, 0.33, 6.12, '#ff57db')
        if (u !== 8) tree(x, 0.8, z, 1.24)
      } else if (desert) {
        rock(x, -0.34, z, 6, 20)
        cactus(x, -0.3, z, 0.9 + rand())
        cactus(x + 2, -0.3, z + 1, 0.69)
      } else {
        island(x, -0.6, z, 6.3)
        if (u !== -13) tree(x, -0.62, z, 1.18 + rand() * 0.54)
      }
    }
  }
  far.finish(outskirts).castShadow = false
  if (!night) {
    const plants = new Shapes()
    for (let i = 0; i < 720; i++) {
      const x = (rand() * 2 - 1) * (radius - 0.4),
        z = (rand() * 2 - 1) * (radius - 0.4)
      const r = Math.hypot(x, z)
      if (
        r < 7 ||
        Math.min(Math.abs(x), Math.abs(z)) < 4.2 ||
        around(blocks, { x, z }, 0).some(
          (b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2,
        )
      )
        continue
      if (!desert) {
        const edge =
          Math.sqrt(Math.max(19 - (Math.abs(x) * coreRadius) / radius, 0)) +
          Math.sqrt(Math.max(19 - (Math.abs(z) * coreRadius) / radius, 0))
        if ((edge > 3.74 && edge < 4.96) || Math.min(Math.abs(x), Math.abs(z)) < 5) continue
      }
      if (desert && i % 4) continue
      const scale = rand() * 0.28 + 0.18
      for (let j = 0; j < 5; j++) {
        const a = j * 2.4,
          r = scale * (0.46 + rand() * 0.48)
        const leaf = plants.cylinder(
          x + Math.sin(a) * r * 0.58,
          r * 0.33,
          z + Math.cos(a) * r * 0.58,
          0,
          r,
          desert
            ? ['#a7ac43', '#57824e', '#ef992e'][j % 3]
            : ['#74b827', '#4da635', '#c0e43f'][j % 3],
          r * 0.23,
          4,
        )
        leaf.rotation.order = 'YXZ'
        leaf.rotation.set(0.64 + rand() * 0.5, a, 0)
      }
      if (!desert && i % 3 === 0) {
        const color = i % 2 ? '#fffdf1' : '#ffce17'
        for (let l = 0; l < 3; l++)
          plants.ball(x, scale * 0.76, z, 0.043, 0.039, 0.127, color, 5).rotation.y = l * 1.05
        plants.ball(x, scale * 0.82, z, 0.061, 0.061, 0.061, '#ff9b0a', 5)
      } else if (desert) {
        plants.piece(
          new T.DodecahedronGeometry(scale * 0.82),
          x + 0.32,
          0.012,
          z,
          i % 3 ? '#c06234' : '#ee994d',
        ).scale.y = 0.67
      }
    }
    const bed = plants.finish(scene)
    bed.castShadow = false
    // Leaf tips sway with the shared gusts. Desert beds also hold rocks, so they stay still.
    if (wind && !desert) sway(bed.material, wind, 'clamp(mvPosition.y*2.4,0.,1.)', 0.09)
  }
  // One batch of windblown leaves, sparks or petals drifts across the distant lanes.
  const flakes = new Shapes()
  const count = 220
  for (let i = 0; i < count; i++) {
    flakes
      .piece(
        new T.OctahedronGeometry(0.075 + rand() * 0.064),
        (rand() * 2 - 1) * radius,
        rand() * 13,
        (rand() * 2 - 1) * radius,
        night
          ? i % 2
            ? '#ff8ade'
            : '#ffcefc'
          : desert
            ? '#ffe9a4'
            : i % 2
              ? '#d1ea54'
              : '#f6ffe8',
      )
      .scale.set(0.54, 0.18, 1)
  }
  const drift = flakes.finish(scene)
  drift.castShadow = false
  const p = drift.geometry.getAttribute('position')
  const original = p.array.slice()
  return (time: number) => {
    for (const update of moving) update(time)
    const verticesPerFlake = p.count / count
    for (let n = 0; n < count; n++) {
      const t = time + n * 15
      const x = Math.sin(t * 0.53) * 1.45,
        y = Math.sin(t * 0.87) * 0.87,
        z = Math.cos(t * 0.43) * 1.25
      for (let j = 0; j < verticesPerFlake; j++) {
        const i = n * verticesPerFlake + j
        p.setXYZ(i, original[i * 3] + x, original[i * 3 + 1] + y, original[i * 3 + 2] + z)
      }
    }
    p.needsUpdate = true
  }
}
