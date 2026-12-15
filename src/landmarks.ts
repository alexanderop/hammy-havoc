import { detail } from './detail'
import * as T from 'three'
import { valleySites, liftHeight } from './valleySites'
import { type Point, type State, clamp } from './arena'
import { Shapes, ring } from './shapes'
import { paint, texture } from './surface'
import { pivot } from './sculpt'
import { both, cyan, gold, ink, cream, orange, mint } from './parade'
import { near, prizes } from './valley'

export const at = (root: T.Object3D, p: Point) => pivot(root, p.x, p.y, p.z)
export function board(parent: T.Object3D, text: string, color: string, width: number) {
  const c = paint(512, 104)
  c.fillStyle = '#06192f'
  c.fillRect(0, 0, 512, 104)
  c.strokeStyle = color
  c.lineWidth = 7
  c.strokeRect(4, 4, 504, 96)
  c.fillStyle = color
  c.font = '900 57px sans-serif'
  c.textAlign = 'center'
  c.fillText(text, 256, 73, 468)
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, width * 0.203),
    new T.MeshBasicMaterial({ map: texture(c), side: T.DoubleSide }),
  )
  parent.add(mesh)
  return mesh
}
export function robot(parent: T.Object3D, accent: string) {
  const root = pivot(parent),
    s = new Shapes()
  s.box(0, 0.66, 0, 1.08, 0.88, 0.86, accent, 0.19)
  s.box(0, 1.3, 0, 1.2, 0.75, 0.91, cream, 0.21)
  s.box(0, 1.32, -0.4, 1.07, 0.5, 0.21, ink, 0.09)
  s.cylinder(0.36, 1.83, 0.21, 0.03, 0.48, ink)
  s.ball(0.36, 2.1, 0.21, 0.106, 0.106, 0.106, accent, 8)
  for (const k of both) {
    s.ball(0.225 * k, 1.33, -0.53, 0.08, 0.133, 0.05, cyan, 8)
    s.cylinder(0.61 * k, 0.41, 0, 0.4, 0.23, ink).rotation.z = Math.PI / 2
    s.cylinder(0.735 * k, 0.41, 0, 0.2, 0.04, cream).rotation.z = Math.PI / 2
  }
  s.finish(root, true)
  return root
}
export function crab(parent: T.Object3D, c: string) {
  const s = new Shapes(),
    root = pivot(parent)
  s.ball(0, 0, 0, 0.52, 0.32, 0.4, c, 10)
  for (const k of both) {
    s.ball(0.18 * k, 0.25, -0.2, 0.12, 0.19, 0.12, cream, 8)
    s.ball(0.18 * k, 0.29, -0.3, 0.063, 0.089, 0.057, ink, 8)
    for (let j = 0; j < 3; j++)
      s.box(0.47 * k, -0.22, 0.21 * (j - 1), 0.29, 0.085, 0.076, c).rotation.z = -0.66 * k
    s.ball(0.61 * k, 0.08, -0.14, 0.186, 0.166, 0.178, c, 9)
    for (const a of both)
      s.cylinder(0.65 * k + a * 0.092, 0.25, -0.14, 0.018, 0.25, c, 0.087, 6).rotation.z = a * 0.34
  }
  s.finish(root, true)
  return root
}
export function landmarks(scene: T.Scene, r: number) {
  const sites = valleySites(r)
  const { lab, gas, casino, mine, wreck, cave, sky } = sites
  const metal = new Shapes(),
    light = new Shapes()
  const signs: { panel: ReturnType<typeof board>; p: Point }[] = []
  function title(p: Point, h: number, label: string, hue: string, w = 7) {
    const panel = board(scene, label, hue, w)
    panel.position.set(p.x, p.y + h, p.z)
    signs.push({ panel, p })
    return panel
  }
  for (const { foot, deck, back } of sky) {
    metal.box(deck.x, deck.y - 1.6, deck.z, 14, 2.78, 12, '#ba6044', 0.52)
    metal.box(deck.x, deck.y - 0.23, deck.z, 14.1, 0.47, 12.1, '#426079', 0.16)
    light.box(deck.x, deck.y - 0.48, deck.z, 14.18, 0.16, 12.15, cyan)
    for (const k of both) {
      for (let i = -5; i <= 5; i++) {
        metal.box(
          deck.x + i * 1.14,
          deck.y + 0.015,
          deck.z + 5.73 * k,
          0.95,
          0.04,
          0.32,
          i % 2 ? ink : gold,
        )
        metal.box(deck.x + i * 1.14, deck.y + 0.015, deck.z + 3.1 * k, 0.042, 0.026, 4.7, ink)
      }
      for (const j of both) {
        const x = deck.x + k * 6.28,
          z = deck.z + j * 5.25
        metal.cylinder(x, deck.y + 0.5, z, 0.16, 1, ink)
        light.cylinder(x, deck.y + 1, z, 0.17, 0.36, cyan)
      }
    }
    for (const k of both)
      for (const j of both) {
        metal.cylinder(deck.x + k * 4, deck.y - 3, deck.z + j * 3, 1.56, 2, ink, 0.94)
        light.cylinder(deck.x + k * 4, deck.y - 4, deck.z + j * 3, 1, 0.34, cyan, 0.72)
      }
    for (const pad of [foot, deck, back]) {
      const base = at(scene, pad)
      metal.cylinder(pad.x, pad.y, pad.z, 1.8, 0.14, ink)
      ring(base, 1.69, 0.2, 0.125, pad === deck ? mint : cyan)
      for (const k of both)
        light.box(
          pad.x + 0.35 * k,
          pad.y + 0.12,
          pad.z,
          0.94,
          0.06,
          0.24,
          pad === deck ? mint : cyan,
        ).rotation.y = pad === deck ? (k * Math.PI) / 2 : k * (pad === foot ? -0.7 : 0.7)
    }
    title(foot, 3, '↑ SKY PORT', cyan, 5)
    title(back, 2.3, '↓ RETURN', cyan, 3)
    title(deck, 3.8, 'SKY • 38', mint, 6)
  }
  for (const place of [lab, wreck, cave, gas]) {
    const { x, y, z } = place,
      h = place === cave ? 7 : 5,
      color =
        place === gas
          ? '#dc4041'
          : place === cave
            ? '#a6533d'
            : place === lab
              ? '#3e5869'
              : '#744239'
    metal.box(x, y + h - 0.4, z, 11, 0.8, 9, color, 0.24)
    for (const k of both) {
      if (place !== gas) metal.box(x, y + h / 2 - 0.45, z + 4 * k, 11, h + 0.9, 1, color, 0.14)
      if (place === cave) {
        for (let j = 0; j < 5; j++)
          metal.ball(
            x + 2.2 * (j - 2),
            y + 3,
            z + k * 4,
            1.84,
            4.2 + Math.cos(j * 2.7),
            1.25,
            j % 2 ? '#c16940' : color,
            8,
          )
        continue
      }
      for (const j of both) {
        metal.box(x + j * 5.08, y + 2, z + k * 4, 0.44, 5.1, 0.52, ink)
        light.box(x + j * 5.33, y + 2.9, z + k * 4, 0.096, 2.4, 0.31, place === lab ? cyan : gold)
      }
      light.box(x + k * 5.525, y + h - 0.45, z, 0.1, 0.2, 8.7, place === lab ? cyan : gold)
      for (let n = -2; n <= 2; n++) {
        if (place !== gas)
          metal.box(x + n * 2.27, y + 2, z + k * 3.47, 0.33, 4.7, 0.14, ink).rotation.z = 0.15 * k
        if (place === wreck)
          metal.box(x + n * 1.6, y + 5.25, z + k * 4.85, 1.63, 0.32, 4.4, '#e49448').rotation.x =
            k * 0.4
      }
    }
  }
  title(lab, 6.42, 'LAB 07 • QUARANTINE', mint, 9)
  title(cave, 8.65, 'GORILLA GULCH', gold)
  title(wreck, 6.1, 'S.S. CRUMBLE', orange)
  const neon = title(gas, 6.36, 'ORBITAL GAS', gold)
  const console = (p: Point, color: string) => {
    const kiosk = new T.Group(),
      shell = new Shapes(),
      lights = new Shapes()
    shell.box(0, 1.12, 0, 1.64, 2.24, 1, ink, 0.16)
    lights.box(0, 1.45, -0.51, 1.28, 1.13, 0.052, color)
    for (let i = 0; i < 3; i++) shell.box(0, 1.1 + 0.36 * i, -0.57, 1.13, 0.066, 0.094, ink)
    shell.finish(kiosk)
    lights.lights(kiosk)
    detail(scene, 'Terminal', kiosk).position.set(p.x, p.y, p.z + 1)
    light.box(p.x, p.y + 2.18, p.z + 1, 0.89, 0.074, 0.31, color)
  }
  console(gas, orange)
  console(lab, cyan)
  for (const k of both) {
    metal.cylinder(lab.x + k * 3, lab.y + 0.13, lab.z + 1, 1.24, 0.32, ink)
    metal.cylinder(lab.x + k * 3, lab.y + 3.46, lab.z + 1, 1.14, 0.36, ink)
    for (let n = 0; n < 9; n++) {
      const a = n * 0.7,
        h = 0.4 + (n % 4) * 0.5
      light.box(
        lab.x + k * 3 + Math.sin(a),
        lab.y + h / 2 + 0.24,
        lab.z + 1 + Math.cos(a),
        0.115,
        h,
        0.12,
        mint,
      ).rotation.z = Math.sin(a) * 0.1
    }
    metal.ball(lab.x + 3 * k, lab.y + 0.52, lab.z + 1, 0.49, 0.59, 0.49, cream)
  }
  title(mine, 11, 'DUST MINE', gold)
  const elevator = at(scene, mine)
  const parts = new Shapes()
  parts.box(0, -0.17, 0, 4, 0.34, 4, '#536073')
  for (const k of both) {
    parts.box(k * 1.9, 0.03, 0, 0.2, 0.06, 4, gold)
    metal.box(mine.x + 2.34 * k, mine.y + 4.6, mine.z, 0.34, 9.3, 0.42, '#953d2a')
    metal.box(mine.x, mine.y + 0.1, mine.z + 4.3 + 0.64 * k, 14, 0.2, 0.13, ink)
  }
  metal.box(mine.x, mine.y + 9.32, mine.z, 5.22, 0.4, 0.92, orange)
  parts.finish(elevator)
  const cart = at(scene, mine)
  parts.box(0, 0.81, 4.3, 2.33, 1.16, 1.68, '#cf6727', 0.18)
  for (const k of both)
    for (const j of both)
      parts.cylinder(k * 0.76, 0.38, 4.3 + j * 0.78, 0.34, 0.19, ink).rotation.x = 1.57
  for (let n = 0; n < 7; n++)
    parts.ball(
      Math.sin(n * 2) * 0.77,
      1.31,
      4.3 + Math.cos(n * 3) * 0.51,
      0.44,
      0.49,
      0.42,
      '#743f39',
      6,
    )
  parts.finish(cart)
  const wheel = pivot(scene, casino.x, casino.y + 2.18, casino.z + 1.25)
  title(casino, 5.3, 'LUCKY CLAW', '#ff92fc')
  parts.cylinder(0, 0, 0, 1.86, 0.36, ink, 1.86, 32).rotation.x = 1.57
  for (let n = 0; n < 24; n++) {
    const a = (n * Math.PI) / 12
    parts.box(Math.sin(a), Math.cos(a), 0, 0.22, 1.44, 0.4, prizes[n % 4]).rotation.z = -a
  }
  parts.lights(wheel)
  metal.cylinder(casino.x, casino.y + 1.42, casino.z + 1.25, 0.25, 3, ink)
  metal.cylinder(casino.x, casino.y + 4.02, casino.z + 1.25, 0.36, 0.7, cream, 0.01, 6)
  const track = sites.signs.map((p, i) => {
    const post = at(scene, p)
    parts.box(0, 0.82, 0, 0.13, 1.65, 0.13, ink)
    parts.box(0, 1.55, 0, 1.3, 0.85, 0.16, i % 2 ? orange : ink, 0.08)
    for (const k of both) parts.box(k * 0.29, 1.56, 0, 0.14, 0.67, 0.2, cream).rotation.z = -0.5
    parts.box(0.93, 0.65, 0, 1.7, 0.22, 0.11, orange)
    parts.finish(post)
    return post
  })
  metal.finish(scene)
  light.lights(scene)
  const goldCrabs = sites.crabs.map((p) => {
    const item = crab(scene, gold)
    item.position.copy(p)
    return item
  })
  const delivery = robot(scene, '#39d2a5')
  parts.box(0, 1.03, 0.86, 1.14, 1.32, 0.81, orange, 0.15)
  parts.box(0, 1.03, 0.86, 0.24, 1.36, 0.86, cream)
  parts.finish(delivery)
  const crates = Array.from({ length: 3 }, () => {
    const crate = pivot(scene)
    parts.box(0, 0, 0, 1.38, 1.24, 1.36, ink, 0.18)
    for (const k of both) {
      parts.box(k * 0.49, 0, 0, 0.13, 1.26, 1.39, mint)
      parts.box(0, 0, k * 0.68, 0.55, 0.13, 0.04, cream)
      parts.box(0, 0, k * 0.68, 0.13, 0.55, 0.04, cream)
    }
    detail(crate, 'Supply', parts.finish(crate))
    ring(crate, 1.24, 0.13, -0.57, mint)
    return crate
  })
  const glows = Array.from({ length: 8 }, () => ring(scene, 1, 0.1, 0.1, cyan))
  return (s: State, me: number, camera: T.Camera) => {
    const v = s.valley!,
      t = v.clock,
      card = v.passports[me]
    for (const { panel, p } of signs) {
      panel.visible = near(p, camera.position, 69)
      if (panel.visible) panel.quaternion.copy(camera.quaternion)
    }
    neon.visible = neon.visible && t % 5 > 0.09
    elevator.position.y = liftHeight(mine.y, t)
    cart.position.x = mine.x + Math.sin(t * 0.92) * 5.5
    wheel.visible = near(camera.position, casino, 68)
    cart.visible = near(camera.position, mine, 68)
    delivery.visible = near(camera.position, v.robot, 80)
    const spin = clamp((t - card.spin) / 2, 0, 1)
    wheel.rotation.z = card.color
      ? (1 - (1 - spin) ** 3) * (Math.PI * 10 - (prizes.indexOf(card.color) * Math.PI) / 12)
      : t * 0.32
    track.forEach((post, i) => {
      const remaining = v.broken[i] - t
      post.visible =
        (remaining <= 0 || remaining > 16.5) && near(camera.position, sites.signs[i], 66)
      post.rotation.x = remaining > 0 ? clamp((18 - remaining) * 4, 0, 1) * 1.57 : 0
    })
    goldCrabs.forEach((item, i) => {
      item.visible = !(card.found & (1 << i)) && near(camera.position, sites.crabs[i], 65)
      item.rotation.y = t * 1.7
      item.position.y = sites.crabs[i].y + 1 + Math.sin(3 * t) * 0.17
    })
    if (delivery.position.x !== v.robot.x || delivery.position.z !== v.robot.z)
      delivery.rotation.y = Math.atan2(
        delivery.position.x - v.robot.x,
        delivery.position.z - v.robot.z,
      )
    delivery.position.copy(v.robot)
    delivery.position.y += 0.11 * Math.sin(t * 7)
    crates.forEach((box, i) => {
      const drop = v.supplies[i]
      box.visible = !!drop
      if (drop) {
        box.position.copy(drop.p)
        box.position.y += 0.74 + 0.11 * Math.sin(t * 4)
      }
    })
    glows.forEach((g, i) => {
      const p = s.players[i],
        pass = v.passports[i]
      g.visible = !!p && !p.dead && pass?.spin + 30 > t
      if (g.visible) {
        g.position.copy(p.p)
        g.position.y += 0.1 + 0.06 * Math.sin(t * 4)
        g.material.color.set(pass.color)
      }
    })
  }
}
