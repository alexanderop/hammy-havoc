import * as T from 'three'
import { Shapes } from './shapes'
import { Kit, kitPalette } from './propKit'
import type { Finish, Palette } from './materials'
import type { Cover } from './maps/cover'

// A shared amber corner code keeps damageable silhouettes readable across themes.
const frame = '#24314a',
  amber = '#ffbb25'
export const finishes = {
  wood: ['#834628', '#e49142', '#ffe09c'],
  glass: ['#277a9c', '#67dfec', '#e1ffff'],
  masonry: ['#6c5960', '#af8d73', '#efd6ac'],
  alloy: ['#253858', '#587caf', '#b8e4ef'],
  conduit: ['#214769', '#1cc2b4', '#a1fff1'],
  reactor: ['#4c2332', '#df4325', '#ffc53e'],
}
// Base, paint and trim surfaces per material. Frames are graphite and the
// amber code is enamel everywhere, so damage reads the same on every map.
const surfaces: Record<keyof typeof finishes, [Finish, Finish, Finish]> = {
  wood: ['fabric', 'fabric', 'paint'],
  glass: ['graphite', 'glass', 'polished'],
  masonry: ['fabric', 'fabric', 'paint'],
  alloy: ['graphite', 'brushed', 'polished'],
  conduit: ['graphite', 'paint', 'brushed'],
  reactor: ['graphite', 'paint', 'paint'],
}
function palette(material: keyof typeof finishes): Palette {
  const [base, paint, trim] = finishes[material]
  const [a, b, c] = surfaces[material]
  return {
    ...kitPalette,
    [frame]: 'graphite',
    [amber]: 'paint',
    '#cd7435': 'fabric',
    '#c6a48a': 'fabric',
    [base]: a,
    [paint]: b,
    [trim]: c,
  }
}

export function coverModel(scene: T.Scene, { block, material, rubble }: Cover) {
  const { w, d, h, x, z } = block
  const root = new T.Group()
  root.position.set(x, 0, z)
  scene.add(root)
  const [base, paint, trim] = finishes[material]
  const shell = new Kit(),
    stages = Array.from({ length: 4 }, () => new Shapes()),
    remains = new Kit()
  const timber = material === 'wood',
    window = material === 'glass',
    stone = material === 'masonry'
  const volatile = material === 'reactor',
    pipe = material === 'conduit'
  shell.box(0, h / 2, 0, w - 0.13, h - 0.055, d - 0.13, base, 0.06)
  for (const side of [-1, 1]) {
    shell.bevel(0, h / 2 + side * (h / 2 - 0.055), 0, w, 0.11, d, timber ? paint : frame, 0.025)
    for (const sign of [-1, 1]) {
      const a = sign * (w / 2 - 0.082),
        b = side * (d / 2 - 0.082)
      shell.bevel(a, h / 2, b, 0.164, h - 0.14, 0.164, timber ? trim : frame, 0.03)
      for (const height of [0.16, h - 0.16]) shell.bevel(a, height, b, 0.18, 0.1, 0.18, amber, 0.02)
      // Bolted corner shoes read as machined fittings up close.
      shell.cylinder(a, h + 0.008, b, 0.032, 0.016, '#9aa7ad', 0.032, 6)
    }
  }
  for (let i = 0; i < 4; i++) {
    const yaw = (i * Math.PI) / 2,
      sin = Math.sin(yaw),
      cos = Math.cos(yaw)
    const span = (i % 2 ? d : w) - 0.32,
      edge = (i % 2 ? w : d) / 2
    function bar(
      u: number,
      y: number,
      width: number,
      height: number,
      color: string,
      angle = 0,
      offset = -0.042,
      group: Shapes = shell,
    ) {
      const radius = edge + offset
      const part = group.box(
        cos * u + sin * radius,
        y,
        cos * radius - sin * u,
        width,
        height,
        0.036,
        color,
      )
      part.rotation.set(0, yaw, angle, 'YXZ')
    }
    const height = h - 0.25
    // Paired warning stripes remain readable on both low panels and towers.
    for (const sign of [-1, 1]) {
      const tag = Math.min(0.52, span * 0.28)
      bar(sign * (span / 2 - tag / 2), h - 0.136, tag, 0.2, frame, 0, 0.002)
      for (const shift of [-1, 1])
        bar(
          sign * (span / 2 - tag / 2) + shift * tag * 0.19,
          h - 0.136,
          tag * 0.22,
          0.165,
          amber,
          -0.33,
          0.025,
        )
    }
    if (timber || stone) {
      const rows = Math.ceil(height / (stone ? 0.86 : 0.46)),
        step = height / rows
      for (let j = 0; j < rows; j++) {
        const y = 0.125 + step * (j + 0.5)
        bar(0, y, span, step - 0.027, j % 2 ? paint : timber ? '#cd7435' : '#c6a48a')
        if (stone)
          for (let u = -span / 2 + 1 + (j % 2) * 0.82; u < span / 2; u += 2)
            bar(u, y, 0.035, step, base, 0, -0.021)
      }
      if (timber) {
        for (const sign of [-1, 1])
          bar(
            0,
            h / 2,
            Math.hypot(span, height) * 0.93,
            0.125,
            trim,
            sign * Math.atan2(height, span),
            -0.015,
          )
      }
    } else if (window) {
      bar(0, h / 2, span, height, paint)
      for (const sign of [-1, 1])
        bar(sign * span * 0.27, h / 2, 0.095, height * 0.76, trim, -0.31, -0.02)
      bar(0, h / 2, 0.068, height, frame, 0, -0.02)
    } else {
      const ribs = Math.ceil(span / (pipe ? 0.6 : 0.42))
      for (let j = 0; j < ribs; j++) {
        const u = span * ((j + 0.5) / ribs - 0.5)
        bar(u, h / 2, (span / ribs) * 0.75, height, paint)
        if (pipe || volatile) bar(u, h / 2, 0.061, height * 0.78, trim, 0, -0.021)
      }
      for (const sign of [-1, 1])
        bar(0, h / 2 + height * 0.31 * sign, span, 0.063, frame, 0, -0.018)
    }
    if (volatile) {
      const size = Math.min(span * 0.72, height * 0.72, 1.35)
      bar(0, h / 2, size * 0.8, size * 0.8, amber, Math.PI / 4, 0.005)
      bar(0, h / 2 + size * 0.1, size * 0.11, size * 0.44, frame, 0, 0.03)
      bar(0, h / 2 - size * 0.25, size * 0.12, size * 0.12, frame, 0, 0.03)
    }
    const m = Math.min(1, span / 2, height / 1.5)
    // Keep fractures on the surface even on very low workshop walls.
    for (const sign of [-1, 1]) {
      const u = sign * span * 0.22,
        y = h / 2
      const stage = sign < 0 ? 0 : 2
      bar(u, y + 0.19 * m, 0.048 * m, 0.49 * m, frame, sign * 0.52, 0.015, stages[stage])
      bar(
        u + sign * 0.044 * m,
        y - 0.17 * m,
        0.054 * m,
        0.43 * m,
        frame,
        -sign * 0.82,
        0.015,
        stages[stage],
      )
      bar(
        u + sign * 0.14 * m,
        y - 0.46 * m,
        0.042 * m,
        0.34 * m,
        frame,
        sign * 0.48,
        0.015,
        stages[stage + 1],
      )
      bar(
        u + sign * 0.19 * m,
        y + 0.12 * m,
        0.36 * m,
        0.039 * m,
        frame,
        sign * 0.48,
        0.015,
        stages[stage + 1],
      )
    }
  }
  const surfacesFor = palette(material)
  const intact = shell.kit(root, surfacesFor, { reach: Math.min(0.7, h * 0.35), depth: 0.5 })
  const fractures = new Shapes()
  for (const group of stages) fractures.pieces.push(...group.pieces)
  const cracks = fractures.finish(root)
  cracks.castShadow = false
  if (rubble) {
    remains.box(0, rubble.h / 2, 0, w, rubble.h, d, base, 0.09)
    for (const sign of [-1, 1]) {
      for (let j = 0; j < Math.ceil(w); j++)
        remains.box(
          ((j + 0.5) / Math.ceil(w) - 0.5) * w,
          0.51,
          sign * (d / 2 - 0.08),
          w / Math.ceil(w) - 0.04,
          0.55,
          0.19,
          paint,
        ).rotation.z = Math.sin(j) * 0.04
      for (let j = 0; j < Math.ceil(d); j++)
        remains.box(
          sign * (w / 2 - 0.08),
          0.51,
          ((j + 0.5) / Math.ceil(d) - 0.5) * d,
          0.19,
          0.55,
          d / Math.ceil(d) - 0.04,
          paint,
        ).rotation.x = Math.sin(j) * 0.04
    }
  }
  for (let j = 0; j < 18; j++) {
    const a = Math.sin(j * 13.7),
      b = Math.cos(j * 2.7)
    const chip = remains.box(
      a * w * 0.43,
      (rubble?.h ?? 0) + 0.022,
      b * d * 0.43,
      timber ? 0.48 : rubble ? 0.52 : 0.23,
      rubble ? 0.14 : 0.044,
      rubble ? 0.32 : 0.12,
      j % 3 ? paint : trim,
    )
    chip.rotation.set(b * 0.18, j * 2.38, a * 0.16)
  }
  const fallen = remains.kit(root, surfacesFor, { floor: 0, reach: 0.3, depth: 0.55 })
  function show(hp: number) {
    intact.visible = hp > 0
    fallen.visible = !hp
    cracks.visible = hp > 0 && hp < 100
    const damage = 1 - hp / 100
    intact.material.color.setRGB(1 - damage * 0.3, 1 - damage * 0.48, 1 - damage * 0.52)
    cracks.geometry.setDrawRange(
      0,
      (Math.ceil(damage * 4) * cracks.geometry.attributes['position'].count) / 4,
    )
  }
  show(100)
  return show
}
