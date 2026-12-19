import { cachedGear, detail, type GearPart } from './detail'
import * as T from 'three'
import { Plating } from './plating'
import { Shapes } from './shapes'
import { paint, texture } from './surface'
import { gear, type FluxState, type Weapon } from './equipment'
import { hardSurface } from './finish'

export const black = '#0d1218',
  rubber = '#22282e',
  graphite = '#344252',
  steel = '#677788',
  alloy = '#a1b0b6',
  ice = '#ced8d6',
  copper = '#c78448',
  orange = '#d65621'
export const hardware = {
  [rubber]: 'rubber',
  [black]: 'fabric',
  [graphite]: 'graphite',
  [steel]: 'brushed',
  [alloy]: 'polished',
  [copper]: 'polished',
} as const
export const both = [-1, 1]
type Station = [z: number, halfWidth: number, low: number, high: number]

type PropMotion = (
  time: number,
  kick: number,
  reload: number,
  ammo: number,
  shotAge: number,
  swapTime: number,
  cell?: FluxState,
  reserve?: number,
) => void

// Keep stowed gear in the scene for precompilation and disposal. Three walks
// hidden descendants on each camera and reflection pass unless we stop here.
class EquipmentGroup extends T.Group {
  override updateMatrixWorld(force?: boolean) {
    if (this.visible) super.updateMatrixWorld(force)
  }
}

export class Prop extends Plating {
  readonly group = new EquipmentGroup()
  private readonly casing = new T.Group()
  readonly light = new Shapes()
  private display?: (ammo: number) => void
  private animate?: PropMotion
  constructor(
    readonly kind: Weapon,
    readonly hero: boolean,
  ) {
    super(hero ? 1 : 0.6)
  }
  // Loft an asymmetric, chamfered silhouette along the local forward axis.
  shell(color: string, rows: Station[], x = 0, cut = 0.32) {
    const part = this.plate(
      x,
      0,
      0,
      color,
      rows.map(([z, w, lo, hi]) => [z, w, (hi - lo) / 2, -(lo + hi) / 2]),
      cut,
    )
    part.rotation.x = Math.PI / 2
    return part
  }
  band(
    color: string,
    x: number,
    y: number,
    z: number,
    r: number,
    length: number,
    back = r,
    segments = this.hero ? 36 : 14,
  ) {
    const m = this.cylinder(x, y, z, back, length, color, r, segments)
    m.rotation.x = Math.PI / 2
    return m
  }
  stud(x: number, y: number, z: number, r = 0.014, axis: 'back' | 'side' | 'top' = 'side') {
    if (!this.hero) return
    for (const [color, d, h] of [
      [black, 1.24, 0.004],
      [steel, 1, 0.006],
      [black, 0.51, 0.008],
    ] as const) {
      const m = this.cylinder(x, y, z, r * d, h, color, r * d, color === black ? 6 : 12)
      if (axis === 'side') m.rotation.z = 1.571
      if (axis === 'back') m.rotation.x = 1.571
    }
  }
  // Printed enamel badges are small planes flush with the housing.
  mark(
    text: string,
    x: number,
    y: number,
    z: number,
    width: number,
    axis: 'side' | 'top' | 'back' = 'side',
    ink = '#f2f1e2',
  ) {
    if (!this.hero) return
    const c = paint(512, 128)
    c.fillStyle = ink
    c.fillRect(6, 15, 12, 98)
    c.font = '900 83px sans-serif'
    c.fillText(text, 36, 92, 452)
    c.fillRect(35, 107, 446, 4)
    for (let i = 0; i < 8; i++) c.fillRect(315 + i * 22, 7, 14, 9)
    const m = new T.Mesh(
      new T.PlaneGeometry(width, width * 0.25),
      new T.MeshBasicMaterial({ map: texture(c), alphaTest: 0.32 }),
    )
    m.position.set(x, y, z)
    if (axis === 'side') m.rotation.y = -Math.PI / 2
    if (axis === 'top') {
      m.rotation.x = -Math.PI / 2
      m.rotation.z = -Math.PI / 2
    }
    this.casing.add(m)
  }
  meter(x: number, y: number, z: number, w: number, h: number, angle = 0) {
    const color = gear[this.kind].color
    if (!this.hero) {
      this.light.box(x, y, z, w * 0.63, h * 0.26, 0.008, color).rotation.x = angle
      return
    }
    const c = paint(256, 256)
    const face = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: texture(c) }))
    face.position.set(x, y, z)
    face.rotation.x = angle
    this.group.add(face)
    let last = -1
    this.display = (ammo) => {
      if (last === ammo) return
      last = ammo
      const capacity = gear[this.kind].size
      const tint = ammo <= capacity * 0.24 ? '#ff733a' : color
      c.shadowBlur = 0
      const g = c.createLinearGradient(0, 0, 110, 256)
      g.addColorStop(0, '#2c4151')
      g.addColorStop(0.42, '#0a1a26')
      g.addColorStop(0.44, '#04101a')
      g.addColorStop(1, '#0b1922')
      c.fillStyle = g
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = c.shadowColor = tint
      c.shadowBlur = 6
      c.textAlign = 'center'
      c.font = 'bold 164px monospace'
      c.fillText(String(ammo).padStart(2, '0'), 128, 181)
      c.fillRect(19, 31, 66, 4)
      c.fillRect(171, 31, 66, 4)
      c.beginPath()
      c.moveTo(98, 22)
      c.lineTo(128, 38)
      c.lineTo(158, 22)
      c.lineTo(128, 56)
      c.fill()
      for (let i = 0; i < capacity; i++) {
        c.fillStyle = i < ammo ? tint : '#38454b'
        c.fillRect(19 + (i * 218) / capacity, 209, 218 / capacity - 3, 18)
      }
      c.shadowBlur = 0
      c.fillStyle = '#01081428'
      for (let y = 0; y < 256; y += 5) c.fillRect(0, y, 256, 1)
      const glass = c.createLinearGradient(0, 0, 68, 242)
      glass.addColorStop(0, '#aeeaff55')
      glass.addColorStop(0.47, '#95dbff09')
      glass.addColorStop(0.48, '#06112011')
      glass.addColorStop(1, '#09578220')
      c.fillStyle = glass
      c.fillRect(0, 0, 256, 256)
      face.material.map!.needsUpdate = true
    }
  }
  motion(fn: PropMotion) {
    this.animate = fn
  }
  build(asset: GearPart | T.Object3D | undefined) {
    const cached = !this.hero && typeof asset === 'string' ? cachedGear(asset) : undefined
    if (cached) {
      this.group.add(cached)
      this.pieces.length = this.light.pieces.length = 0
    } else if (typeof asset === 'string' || !asset) {
      const body = this.pbr(this.casing, hardware)
      if (this.hero) hardSurface(body)
      if (this.light.pieces.length > 0) this.light.lights(this.casing)
      if (asset)
        detail(this.group, asset, this.casing, { shadows: !this.hero, firstPerson: this.hero })
      else this.group.add(this.casing)
    } else this.group.add(asset)
    return {
      model: this.group,
      update: (
        ammo: number,
        time: number,
        kick: number,
        reload: number,
        age = Infinity,
        swapTime = 0,
        cell?: FluxState,
        reserve?: number,
      ) => {
        this.display?.(ammo)
        this.animate?.(time, kick, reload, ammo, age, swapTime, cell, reserve)
      },
    }
  }
}
