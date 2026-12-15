import * as T from 'three'
import { Shapes } from './shapes'
import type { Block } from './arena'
import { paint, texture, randomSequence } from './surface'
import { breach, dropTime, relays, relayHealth, heights, widths } from './shipLayout'
import type { CampaignState } from './campaign'
import { hullDamage, impactTime } from './hullDamage'
import { starfallView } from './starfallView'
import { sound, tone } from './audio'
const dark = '#0a1120',
  steel = '#3e5070',
  rim = '#8297a9',
  gold = '#ec962e',
  ice = '#89faff',
  sides = [-1, 1]
const colors = ['#ff7134', '#39ffcf', '#ff813e', '#56eaff', '#cf82ff', '#7ecfff']

function decal(
  room: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  text: string,
  color: string,
) {
  const c = paint(768, 192)
  c.fillStyle = color
  c.font = 'italic 900 142px sans-serif'
  c.textAlign = 'center'
  c.fillText(text, 384, 146, 740)
  const screen = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false }),
  )
  screen.position.set(x, y, z)
  room.add(screen)
}
export function equipment(s: Shapes, l: Shapes, b: Block, n: number) {
  const { x, z, w, d, h } = b,
    hue = colors[n]
  if (b.kind === 'bulk') {
    s.box(x, h / 2, z, w, h, d, dark, 0.15)
    for (const k of sides) {
      s.box(x, h / 2, z + k * d * 0.5, w * 0.9, h * 0.83, 0.14, steel, 0.07)
      for (const y of [0.35, h - 0.35]) {
        l.box(x, y, z + k * (d * 0.5 + 0.09), w * 0.74, 0.08, 0.08, hue)
        s.box(x + k * w * 0.5, y, z, 0.1, 0.4, d, steel)
      }
      for (let i = 0; i < 5; i++) {
        const at = z + d * (i / 5 - 0.4)
        s.box(x + k * w * 0.5, h * 0.5, at, 0.16, h * 0.74, d * 0.15, steel, 0.03)
        l.box(x + k * (w * 0.5 + 0.1), h * 0.6, at, 0.07, h * 0.4, 0.07, hue)
      }
    }
  }
  if (b.kind === 'step' || b.kind === 'walkway') {
    const t = h - (b.bottom ?? 0)
    s.box(x, h - t * 0.5, z, w, t, d, steel)
    l.box(x, h - 0.082, z + d / 2, w, 0.065, 0.03, b.kind === 'step' ? gold : hue)
    if (b.bottom) {
      for (const k of sides) {
        s.box(x + k * w * 0.5, h - 0.28, z, 0.055, 0.5, d, dark)
        l.box(x + k * w * 0.5, h - 0.19, z, 0.095, 0.07, d, hue)
        for (let i = 0; i < d; i += 2)
          s.box(x + k * (w * 0.5 - 0.19), h - 0.27, z - d * 0.5 + i, 0.49, 0.5, 0.21, rim)
      }
      for (let x1 = x - w * 0.5 + 0.3; x1 < x + w / 2; x1 += 0.48)
        s.box(x1, h + 0.012, z, 0.15, 0.022, d, dark)
    }
  }
}
function opening(room: T.Group, s: Shapes, l: Shapes) {
  // Reinforced collar around the pressure door, with a recessed lintel.
  s.box(0, 6.62, 80, 10.5, 3.8, 0.78, dark)
  s.box(0, 5.08, 80.49, 8.78, 0.65, 0.25, steel, 0.052)
  s.box(0, 5.09, 80.63, 8.54, 0.48, 0.08, dark)
  s.box(0, 4.76, 80.58, 8.68, 0.083, 0.36, rim)
  decal(room, 0, 5.1, 80.69, 2.4, 0.4, 'AIRLOCK   01', '#ffdeb9')
  for (const k of sides) {
    const x = 4.74 * k
    s.box(x, 4.35, 80, 0.72, 8.7, 1.26, steel, 0.14)
    s.box(x, 2.7, 80.59, 0.67, 4.38, 0.21, dark, 0.08)
    s.box(x, 2.7, 80.69, 0.51, 4.21, 0.08, rim, 0.03)
    s.box(x, 2.51, 80.74, 0.35, 1.04, 0.04, dark)
    for (let i = 0; i < 6; i++) s.box(x, 2.19 + i * 0.12, 80.77, 0.25, 0.034, 0.033, steel)
    s.box(x, 1.56, 80.76, 0.55, 0.49, 0.038, gold)
    decal(room, x, 1.56, 80.79, 0.49, 0.33, '01', dark)
    for (const y of [0.44, 4.57]) {
      s.box(x, y, 80, 0.86, 0.84, 1.55, dark, 0.086)
      for (const h of [-0.25, 0.25]) s.box(x, y + h, 80.74, 0.84, 0.092, 0.14, rim)
    }
    for (let i = 0; i < 4; i++) {
      const y = 1.28 + i * 0.86
      s.box(k * 4.44, y, 80.715, 0.17, 0.89, 0.16, dark, 0.03)
      l.box(k * 4.43, y, 80.816, 0.097, 0.74, 0.064, '#ff6824')
    }
    for (let i = 0; i < 11; i++)
      s.box(k * (1.55 + 0.234 * i), 5.08, 80.686, 0.118, 0.41, 0.035, gold).rotation.z = -0.49
    s.box(k * 4.08, 4.49, 80.44, 0.27, 1.06, 0.31, steel, 0.05).rotation.z = k * 0.81
    l.box(k * 4.04, 4.45, 80.605, 0.06, 0.93, 0.018, '#ffd9a3').rotation.z = k * 0.81
    for (const z of [81.4, 84.6, 87.8]) {
      s.box(k * 4.94, 4, z, 0.68, 8, 0.38, steel)
      s.box(k * 4.63, 2.4, z, 0.26, 3.38, 0.37, dark, 0.056)
      l.box(k * 4.47, 2.4, z, 0.12, 3, 0.14, '#ff8864')
      for (let j = 0; j < 3; j++)
        s.cylinder(
          k * (4.68 + j * 0.14),
          0.55 + j * 0.171,
          z + 0.04,
          0.078,
          3.21,
          j === 1 ? gold : rim,
          0.078,
          10,
        ).rotation.x = 1.571
    }
  }
  // Braided loose leads hanging from the failed port-side bus.
  for (let i = 0; i < 5; i++) {
    const x = -3.9 + i * 0.14
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(x, 5.83, 80.52),
      new T.Vector3(x + 0.18, 5.1, 80.97),
      new T.Vector3(x + 0.37, 4.52 - i * 0.08, 81.1),
      new T.Vector3(x + 0.8, 4.65 - i * 0.11, 80.79),
      new T.Vector3(x + 1.12, 5.38, 80.45),
    ])
    s.piece(new T.TubeGeometry(curve, 19, 0.032, 6, false), 0, 0, 0, i === 2 ? gold : dark)
  }
  // The damaged upper airlock sheds incandescent debris in short bursts.
  const sparks = new T.Group(),
    bits = new Shapes(),
    rng = randomSequence(740)
  for (let i = 0; i < 50; i++)
    bits.box(
      rng() * 1.8 - 1,
      -rng() * 2,
      rng(),
      0.025,
      0.05 + rng() * 0.18,
      0.026,
      i % 3 ? '#ffc24b' : '#fff4c2',
    ).rotation.z = rng() - 0.5
  bits.lights(sparks)
  room.add(sparks)
  return (time: number) => {
    const t = (time % 2.6) / 1.31
    sparks.visible = t < 1
    sparks.position.set(-3.9 + 1.6 * t, 5.1 - 4.9 * t * t, 80.65 + t)
    sparks.scale.set(0.4 + t, t + 0.14, 0.7)
  }
}
export function shell(room: T.Group, s: Shapes, l: Shapes, n: number) {
  const width = widths[n],
    height = heights[n],
    z = 75 - 30 * n,
    hue = colors[n]
  if (n === 0) return opening(room, s, l)
  if (n === 3) return brokenDeck(room, s, l)
  const cryo = n === 1,
    vault = n === 2,
    hangar = n === 5,
    security = n === 4
  s.box(0, height + 0.25, z, width * 2, 0.5, 30, dark)
  for (const k of sides) {
    if (!hangar)
      s.box(
        k * (width + 0.27),
        height * 0.5,
        z,
        0.55,
        height,
        30,
        cryo ? '#133442' : security ? '#2a1943' : steel,
      )
    for (let j = 0; j < 6; j++) {
      const at = z - 12.5 + j * 5
      const x = k * (width - 0.32)
      if (!hangar) {
        s.box(x, height * 0.49, at, 0.65, height * 0.81, 4.8, dark, 0.15)
        for (let r = 0; r < 4; r++) l.box(x - k * 0.35, 2.9 + r * 0.33, at, 0.06, 0.076, 2.95, hue)
      }
      s.box(x, height * 0.5, at - 2.5, 1.1, height, 0.84, steel, 0.13)
      l.box(x - k * 0.58, height * 0.53, at - 2.5, 0.1, height * 0.64, 0.21, hue)
      s.box(x - k * 1.72, height - 1.6, at - 2.5, 0.82, 4.97, 0.78, rim, 0.1).rotation.z = k * 0.91
      s.box(k * width * 0.5, height - 0.43, at - 2.5, width, 0.64, 0.59, steel)
      l.box(
        k * (width * 0.52),
        height - 0.77,
        at - 2.5,
        width * 0.47,
        0.065,
        0.37,
        cryo ? '#7bfff5' : '#e0e6ff',
      )
      if (hangar || security) {
        s.box(k * (width - 0.32), 1.2, at, 0.64, 2.4, 4.97, dark)
        l.box(k * (width - 0.67), 2.18, at, 0.05, 0.11, 4.65, hue)
      }
    }
    for (let j = 0; j < 4; j++)
      s.cylinder(
        k * (width * 0.49 + j * 0.54),
        height - 0.9,
        z,
        0.22,
        29.8,
        j === 2 ? gold : steel,
        0.22,
        8,
      ).rotation.x = Math.PI / 2
  }
  if (cryo) {
    decal(room, 0, 4.17, 52.12, 5.6, 1.42, 'CRYO  //  02', ice)
    for (const k of sides)
      for (let i = 0; i < 3; i++)
        for (const r of sides)
          l.box(k * (1 + i * 0.7), 2.2 + r * 0.26, 52.14, 0.24, 0.89, 0.074, ice).rotation.z =
            k * r * 0.89
  } else if (vault) {
    for (const y of [5.9, 10.6, 13.7]) {
      s.piece(new T.TorusGeometry(7.6, 0.47, 8, 48), 0, y, 12, dark).rotation.x = Math.PI / 2
      l.piece(new T.TorusGeometry(7.6, 0.104, 6, 48), 0, y - 0.45, 12, hue).rotation.x = Math.PI / 2
    }
  } else if (security) {
    for (const k of sides) {
      for (let i = 0; i < 5; i++) {
        s.box(k * (9.6 - i * 0.82), 6.5, -47 - i * 0.7, 0.5, 9, 0.5, '#4c3465').rotation.z = k * 0.6
        l.box(k * (9.6 - i * 0.82), 6.5, -46.7 - i * 0.7, 0.1, 8, 0.11, hue).rotation.z = k * 0.6
      }
    }
    decal(room, 0, 3.36, -42.92, 6, 0.58, 'SECURITY   /   05', ice)
  } else if (hangar) {
    decal(room, 0, 12.4, -89.38, 11, 3.1, 'BAY  06', '#e1e9fa')
    s.box(0, 12.3, -90, 38, 7.4, 1, steel)
    for (const k of sides) {
      s.box(k * 14, 4.5, -90, 10, 9, 1, steel)
      for (let i = 0; i < 6; i++) l.box(k * (6.8 + i * 1.54), 9.65, -89.42, 0.92, 0.19, 0.09, gold)
    }
  }
  return undefined
}

// The two halves of the hull terminate in separate pressure frames. The space
// between them is open to the same star field seen from the cockpit windows.
function brokenDeck(room: T.Group, s: Shapes, l: Shapes) {
  const rng = randomSequence(114)
  for (const k of sides) {
    const lip = k > 0 ? breach.near : breach.far
    const d = k > 0 ? -lip : 30 + lip
    const z = lip + (k * d) / 2
    s.box(0, -0.7, z, 38, 1.4, d, steel)
    s.box(0, -2.4, z, 37, 2, d, dark)
    for (let i = -9; i <= 9; i++) {
      const x = i * 2
      s.box(x, 0.01, z, 1.94, 0.03, d - 0.04, i % 2 ? steel : '#475d76')
      s.box(x, -1, lip - k * 0.6, 0.54, 0.67, rng() * 4 + 1, rim).rotation.x = rng() * 0.45
      s.box(x, -0.34, lip - k * 0.03, 1.49, 0.28, 0.21, gold)
      l.box(x, 0.04, lip + k * 0.29, 1.78, 0.07, 0.17, ice)
    }
    for (const a of sides) {
      s.box(a * 17, 2.4, z, 2.1, 4.8, d, dark)
      const at = k > 0 ? -1 : -29
      s.box(a * 14, 7, at, 1.9, 14, 2.3, steel)
      l.box(a * 12.98, 7, at, 0.21, 11, 0.55, ice)
    }
  }
  for (let i = 0; i < 4; i++)
    for (const k of sides)
      l.box(-4 + k * 0.63, 0.062, -4 - i * 1.2, 0.23, 0.04, 1.58, ice).rotation.y = k * 0.95
  // A shattered orbital ring and pieces of the severed hull.
  for (const x of [-36, 34]) {
    s.piece(new T.TorusGeometry(24, 1.6, 8, 64), x, 3, -23, steel).rotation.y = 0.52
    l.piece(new T.TorusGeometry(23, 0.12, 6, 64), x, 3, -22, ice).rotation.y = 0.52
  }
  const drift = new T.Group(),
    shards = new Shapes()
  for (let j = 0; j < 111; j++) {
    const k = j % 2 ? 1 : -1
    const piece = shards.box(
      k * (11 + rng() * 28),
      rng() * 33 - 18,
      (rng() - 0.5) * 8,
      0.2 + rng() * 1.95,
      0.18 + rng() * 0.84,
      0.51 + rng() * 1.3,
      [steel, dark, rim, gold][j % 4],
    )
    piece.rotation.set(rng() * 5, rng() * 6, rng() * 3)
  }
  drift.position.z = -14
  shards.finish(drift)
  room.add(drift)
  return (t: number) => {
    drift.rotation.z = t * 0.024
    drift.position.y = Math.sin(t * 0.51) * 0.65
  }
}

function lander() {
  const group = new T.Group(),
    s = new Shapes(),
    l = new Shapes()
  const plate = '#674d94',
    trim = '#ac87df'
  s.ball(0, 0, 0, 3.8, 1.48, 3.44, plate, 24)
  s.ball(0, 0.63, 1.7, 2.4, 1.38, 1.95, dark, 24)
  s.ball(0, 0.76, 1.91, 2.25, 1.17, 1.87, '#306990', 24)
  s.cylinder(0, -1.28, 0, 1.67, 0.66, dark, 1.82, 24)
  l.cylinder(0, -1.63, 0, 1.53, 0.1, '#fb89ff', 1.53, 24)
  for (const k of sides) {
    s.ball(k * 3.1, 0.19, -0.54, 2.7, 0.74, 2.63, plate).rotation.z = k * 0.22
    s.ball(k * 5.1, 0.67, -0.32, 1.22, 1.05, 3.56, trim)
    s.ball(k * 5.1, 0.67, 1.48, 1.11, 1.03, 1.97, dark)
    l.ball(k * 5.1, 0.68, 2.72, 0.92, 0.4, 0.8, '#75faff')
    s.box(k * 4.85, 1.91, -2.16, 0.45, 3.2, 1.74, plate, 0.18).rotation.x = -0.58
    for (const z of [-1.4, 1.38]) {
      s.cylinder(k * 4.95, -0.47, z, 0.95, 0.98, dark, 0.72, 16)
      l.cylinder(k * 4.95, -1, z, 0.66, 0.23, ice, 0.61, 16)
    }
    for (let i = 0; i < 5; i++)
      l.box(k * (2.66 + i * 0.28), 0.25, 2.14 - i * 0.14, 0.12, 0.19, 0.41, '#ffb250')
  }
  s.finish(group, true)
  l.lights(group)
  return group
}

// The breach is visible through the reactor door before the deck breaks up.
function bridge(scene: T.Scene) {
  const pieces = Array.from({ length: 9 }, (_, i) => {
    const section = new T.Group(),
      s = new Shapes(),
      l = new Shapes()
    const x = ((i % 3) - 1) * 3 - 2,
      z = breach.near - ((Math.floor(i / 3) + 0.5) * (breach.near - breach.far)) / 3
    s.box(0, -0.43, 0, 2.98, 0.85, 3.65, steel, 0.06)
    for (let j = 0; j < 8; j++) s.box(0, 0, -1.56 + j * 0.44, 2.82, 0.024, 0.18, dark)
    for (const k of sides) {
      l.box(k * 1.36, 0.018, 0, 0.074, 0.04, 3.54, ice)
      s.box(k * 1.36, -0.87, 0, 0.27, 0.54, 3.54, dark)
    }
    s.finish(section)
    l.lights(section)
    scene.add(section)
    return { section, x, z }
  })
  return (c: CampaignState) => {
    for (const [i, { section, x, z }] of pieces.entries()) {
      section.visible = c.stage === 2 || (c.stage === 3 && c.roomTime < 2.8)
      if (!section.visible) continue
      const t =
        c.stage === 2
          ? 0
          : Math.max(0, c.roomTime - 0.09 - (i % 3) * 0.06 - Math.floor(i / 3) * 0.055)
      const side = (i % 3) - 1
      section.position.set(x + side * 5 * t, (1 + (i % 4)) * t - 9 * t * t, z + Math.sin(i * 3) * t)
      section.rotation.set(Math.sin(2 * i + 1) * t * 2, t * side, t * Math.cos(i * 3.5))
    }
  }
}
export function setEvents(scene: T.Scene) {
  const damage = hullDamage(scene)
  const special = starfallView(scene)
  const collapse = bridge(scene)
  const craft = lander(),
    flyby = lander()
  scene.add(craft, flyby)
  const lights = relays.map(({ x, z }) => {
    const s = new Shapes(),
      l = new Shapes()
    const group = new T.Group()
    for (const y of [0.36, 3.24]) {
      s.box(0, y, 0, 2.48, 0.76, 2.48, dark, 0.15)
      s.box(0, y, 0, 2.54, 0.21, 2.54, gold, 0.04)
    }
    for (const k of sides)
      for (const d of sides) s.box(k * 1.07, 1.8, d * 1.07, 0.27, 2.5, 0.27, steel, 0.045)
    s.box(0, 1.82, 0, 2.14, 2.19, 2.14, '#611d13')
    for (let i = 0; i < 6; i++)
      l.box(0, 0.93 + i * 0.35, 0, 2.21, 0.26, 2.21, i % 2 ? '#ff8b21' : '#ffb43f')
    for (const k of sides) l.box(0, 1.83, k * 1.14, 1.31, 1.31, 0.1, '#fff6b8').rotation.z = 0.785
    s.finish(group, true)
    const energy = new T.Group()
    l.lights(energy)
    group.add(energy)
    group.position.set(x, 0, z)
    scene.add(group)
    return energy
  })
  const positions = [
    [-3, 3, 80],
    [0, 2, 54],
    [0, 4, 16],
    [1, 2, -23],
    [0, 3, -47],
    [0, 4, -74],
  ]
  const light = new T.PointLight(0xff8642, 0, 15)
  scene.add(light)
  let last = -1,
    phase = -1,
    previous = 0
  function update(c: CampaignState, camera: T.Camera) {
    const t = c.roomTime
    special(c)
    collapse(c)
    if (phase !== c.stage || t < previous) {
      phase = c.stage
      last = -1
      if (c.stage === 3) {
        sound('pop', 0.9, -0.3, 0.57)
        tone(90, 1.6, 32, 0.12)
      }
      if (c.stage === 5) {
        sound('boost', 0.8, 0.7, 0.42)
        tone(370, 3.3, 52, 0.095, 'triangle')
      }
    }
    previous = t
    craft.visible = c.stage === 5 && t < 8
    if (craft.visible) {
      const u = 1 - T.MathUtils.smoothstep(t, 0.12, dropTime),
        v = T.MathUtils.smoothstep(t, dropTime + 0.68, 8)
      craft.position.set(33 * u - 36 * v, 8.35 + 3 * u + 3 * v, -75.5 - 6 * u - 3 * v)
      craft.rotation.set(-0.07, 0.5 * v - 0.48 * u, 0.33 * u - 0.32 * v)
    }
    const fly = c.stage === 3
    flyby.visible = fly || c.stage === 0
    if (flyby.visible) {
      const q = (t % (fly ? 6 : 8)) - (fly ? 1.8 : impactTime + 0.33)
      flyby.position.set(
        fly ? q * 16 : -17.5,
        fly ? 9.8 + q : 5.6 + Math.sin(q),
        fly ? -16 : 74 + q * 18,
      )
      flyby.rotation.set(0, fly ? Math.PI * 0.5 : 0, 0.35 * Math.sin(q))
      flyby.scale.setScalar(fly ? 0.6 : 0.78)
    }
    const energized = c.relays.filter((hp) => hp > 0).length
    lights.forEach((g, i) => {
      g.visible = c.stage < 2 || !!c.relays[i]
      g.scale.y = c.stage === 2 && c.relays[i] < relayHealth ? 1 + 0.04 * Math.sin(t * 32) : 1
    })
    if (c.stage === 2 && last > energized) {
      sound('pop', 0.72)
      sound('crack', 0.76)
      tone(1240, 0.46, 160, 0.1)
    }
    last = energized
    const [x, y, z] = positions[c.stage]
    light.position.set(x, y, z)
    light.color.set(colors[c.stage])
    light.intensity = [
      44 + 32 * Math.sin(t * 6),
      35,
      energized ? 158 + 45 * Math.cos(t * 6) : 5,
      61,
      72,
      craft.visible ? 102 : 37,
    ][c.stage]
    if (c.stage === 3 && t < 0.84) {
      light.position.set(-2, 3, -11)
      light.color.set('#ff9d47')
      light.intensity = 540 * Math.max(0, 1 - t / 0.84)
    }
    damage.update(c, camera, light)
  }
  return { update, dispose: () => damage.dispose() }
}
