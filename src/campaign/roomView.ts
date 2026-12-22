import * as T from 'three'
import type { Block, Point, State } from '../arena'
import { Shapes } from '../shapes'
import { paint } from '../surface'
import { assetMaterial } from '../finish'
import { cabinReflections, KitParts, wreckMetal } from './kitParts'
import { PropView } from './propView'
import {
  inside,
  type Area,
  type Campaign,
  type Mission,
  type Objective,
  type Task,
} from './mission'

const { damp, clamp } = T.MathUtils
const metal = { rib: '#241a33' }
/** Lamps on board are cold until the power goes. */
const cold = new T.Color('#46ffd9')
/** Overhead light is violet, so faces and walls are never lit in one colour only. */
const overhead = new T.Color('#b9a2ff')
const red = new T.Color('#ff2620')
/** Heights in metres of the parts in art/Wreck.blend. */
const wallTop = 3.2
const coveDrop = 1.35
const ribHeight = 4.2
const tile = 2

type Room = {
  area: Area
  strips: T.MeshBasicMaterial
  tubes: T.MeshBasicMaterial

  /** Where its lamps hang, for the few real lights that follow the player around. */
  lamps: { at: Point; glow: T.MeshBasicMaterial }[]
  /** What the strips throw on the wall below them and on the floor. */
  pools: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  level: number
}
type Shutter = { slab: T.Group; at: Point; yaw: number; open: number }

/** Soft patches of light, all of a room in one draw. */
class Pools {
  private position: number[] = []
  private uv: number[] = []
  private quad(corners: readonly (readonly [number, number, number])[]) {
    for (const [index, u, v] of [
      [0, 0, 0],
      [1, 1, 0],
      [2, 1, 1],
      [0, 0, 0],
      [2, 1, 1],
      [3, 0, 1],
    ]) {
      this.position.push(...corners[index])
      this.uv.push(u, v)
    }
  }
  /** `dx` and `dz` point from the wall into the room. */
  add({ x, z }: { x: number; z: number }, dx: number, dz: number, height: number) {
    const half = 2.1
    const wall = (along: number, y: number) =>
      [x + dx * 0.1 + dz * along, y, z + dz * 0.1 - dx * along] as const
    this.quad([
      wall(-half, -1.2),
      wall(half, -1.2),
      wall(half, height + 1.7),
      wall(-half, height + 1.7),
    ])
    const floor = (along: number, out: number) =>
      [x + dx * out + dz * along, 0.045, z + dz * out - dx * along] as const
    this.quad([floor(-half, -2.4), floor(half, -2.4), floor(half, 3.6), floor(-half, 3.6)])
  }
  finish(scene: T.Scene) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.position, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    const c = paint(64)
    const glow = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    glow.addColorStop(0, '#ffffff')
    glow.addColorStop(0.45, '#6a6a6a')
    glow.addColorStop(1, '#000000')
    c.fillStyle = glow
    c.fillRect(0, 0, 64, 64)
    const mesh = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(c.canvas),
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    )
    scene.add(mesh)
    return mesh
  }
}

type Face = {
  x: number
  z: number
  /** The way the wall looks. */
  turn: number
  /** Ceiling of the room it belongs to. Nothing outdoors. */
  roof: number | undefined
  /** Every other tile carries a buttress. */
  seam: boolean
}
/** Every tile of wall that somebody can stand in front of. */
function wallFaces(blocks: readonly Block[], areas: readonly Area[]) {
  const faces: Face[] = []
  // Water counts as open. The far side of the ship can be seen across it.
  const solid = blocks.filter(
    ({ bottom, h, kind }) =>
      !bottom && h > 3 && kind !== 'gate' && kind !== 'prop' && kind !== 'sea',
  )
  for (const { x, z, w, d, kind } of blocks) {
    // Free-standing columns have a model of their own.
    if (kind !== 'bulkhead' || (w < tile && d < tile)) continue
    for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const dx = Math.round(Math.sin(turn)),
        dz = Math.round(Math.cos(turn))
      const span = dz ? w : d
      for (let at = -span / 2 + tile / 2; at < span / 2; at += tile) {
        const face = {
          x: x + (dz ? at : (dx * w) / 2),
          z: z + (dz ? (dz * d) / 2 : at),
        }
        const before = { x: face.x + dx, y: 0, z: face.z + dz }
        if (solid.some((b) => inside(before, b))) continue
        const room = areas.find(({ zone }) => inside(before, zone, -0.1))
        const seam = Math.round((dz ? face.x : face.z) / tile) % 2 === 0
        faces.push({ ...face, turn, roof: room?.roof, seam })
      }
    }
  }
  return faces
}

/** Hexagonal grating between smooth border plates. One picture covers a tile. */
function deckPlates(reflections: T.Texture) {
  const size = 512
  const c = paint(size),
    relief = paint(size)
  c.fillStyle = '#3a3350'
  relief.fillStyle = '#999'
  for (const layer of [c, relief]) layer.fillRect(0, 0, size, size)
  const r = size / 14
  for (let row = -1; row < 12; row++)
    for (let col = -1; col < 9; col++) {
      const x = (col + (row % 2 ? 0.5 : 0)) * r * 1.732 + 20,
        y = row * r * 1.5 + 20
      for (const [layer, color] of [
        [c, row % 3 === 0 && col % 2 === 0 ? '#2b2540' : '#30294a'],
        [relief, '#e8e8e8'],
      ] as const) {
        layer.beginPath()
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * 2 * Math.PI + Math.PI / 6
          layer.lineTo(x + Math.cos(a) * r * 0.84, y + Math.sin(a) * r * 0.84)
        }
        layer.closePath()
        layer.fillStyle = color
        layer.fill()
      }
    }
  for (const [layer, plate, seam] of [
    [c, '#4b4266', '#120e1c'],
    [relief, '#ffffff', '#000000'],
  ] as const) {
    layer.fillStyle = plate
    layer.fillRect(0, 0, size, 44)
    layer.fillRect(0, 0, 44, size)
    layer.strokeStyle = seam
    layer.lineWidth = 7
    layer.strokeRect(44, 44, size, size)
    layer.strokeRect(-4, -4, size + 8, size + 8)
  }
  const [map, bump] = [c, relief].map((layer) => {
    const image = new T.CanvasTexture(layer.canvas)
    image.wrapS = image.wrapT = T.RepeatWrapping
    image.anisotropy = 8
    return image
  })
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshStandardMaterial({
    map,
    bumpMap: bump,
    bumpScale: 1.6,
    metalness: 0.72,
    roughness: 0.38,
    envMap: reflections,
    envMapIntensity: 0.9,
  })
}

/** What a story can switch off: the level the player's own eyes are in right now. */
export const lightOf = (campaign: Campaign, { id, light = 1 }: Area) =>
  campaign.scene.lights?.[id ?? ''] ?? light

/**
 * Everything the mission kit draws indoors: walls, ceilings, lamps, vents and alien doors, plus the
 * things a story asks the player to pick up. The simulation only knows the plain blocks.
 */
export class RoomView {
  private rooms: Room[]
  private shutters: Shutter[] = []
  private items: { label: string; group: T.Group }[]
  private smoke: T.Points<T.BufferGeometry, T.PointsMaterial> | undefined
  private fires: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> | undefined
  private reflections: T.WebGLRenderTarget
  private props: PropView
  private kits: KitParts[]
  readonly material: ReturnType<typeof wreckMetal>
  private lights: { light: T.PointLight; at: Point | undefined }[] = []
  constructor(
    private scene: T.Scene,
    blocks: readonly Block[],
    mission: Mission,
    renderer: T.WebGLRenderer,
  ) {
    this.reflections = cabinReflections(renderer)
    this.material = wreckMetal(this.reflections.texture)
    const roofed = (mission.areas ?? []).filter(({ roof }) => roof)
    const kit = new KitParts()
    // Outside, the same metal mirrors the sky like everything else on the beach.
    const hull = new KitParts()
    const faces = wallFaces(blocks, roofed)
    this.rooms = roofed.map((area) => ({
      area,
      level: area.light ?? 1,
      ...this.lamps(area, faces),
    }))
    this.shell(roofed, blocks)
    this.walls(kit, hull, faces)
    this.lintels(kit, roofed, blocks)
    this.ceilings(kit, roofed, blocks)
    this.cargo(kit, blocks)
    for (const { x, y, z } of mission.vents ?? [])
      kit.add('WreckVent', { x, y: y > 0 ? y - 0.2 : 0.06, z, ...(y > 0 && { tilt: Math.PI }) })
    if (roofed.length > 0) {
      this.wreck(hull, roofed)
      // A handful of real lights, handed on to whichever lamps are closest.
      for (let i = 0; i < 4; i++) {
        const light = new T.PointLight(cold, 0, 13, 1.4)
        this.lights.push({ light, at: undefined })
        scene.add(light)
      }
    }
    this.kits = [kit, hull]
    kit.finish(scene, this.material)
    hull.finish(scene, assetMaterial())
    for (const block of blocks) if (block.kind === 'door') this.shutter(block, blocks)
    this.props = new PropView(scene, mission, this.material)
    const goals: (Objective | Task)[] = mission.objectives.flatMap((goal) =>
      goal.kind === 'any'
        ? goal.branches.flatMap((branch): (Objective | Task)[] => [...branch.tasks])
        : [goal],
    )
    for (const goal of mission.objectives)
      if (goal.kind === 'escape' && goal.label === 'boat') this.boat(goal.at, blocks)
    this.items = goals.flatMap((goal) =>
      goal.kind === 'reach' && goal.item
        ? [{ label: goal.label, group: this.pickup(goal.at, goal.item) }]
        : [],
    )
  }

  /** Plain slabs that keep out the sun, and stay as the picture if the models never load. */
  private shell(areas: readonly Area[], blocks: readonly Block[]) {
    const s = new Shapes()
    for (const { x, z, w, d, h, bottom, kind } of blocks)
      if (kind === 'roof' && bottom) s.box(x, (h + bottom) / 2, z, w, h - bottom, d, metal.rib)
      else if (kind === 'door' || (kind === 'bulkhead' && Math.max(w, d) >= tile))
        s.box(x, h / 2, z, w - 0.04, h, d - 0.04, metal.rib)
      else if (kind === 'crate' || kind === 'freight')
        s.box(x, h * 0.44, z, w - 0.5, h * 0.88, d - 0.5, metal.rib)
    if (s.pieces.length > 0) s.finish(this.scene)
    if (areas.length === 0) return
    const deck = deckPlates(this.reflections.texture)
    for (const { zone } of areas) {
      const plane = new T.PlaneGeometry(zone.w - 0.2, zone.d - 0.2).rotateX(-Math.PI / 2)
      const { position, uv } = plane.attributes
      for (let i = 0; i < position.count; i++)
        uv.setXY(i, (position.getX(i) + zone.x) / tile, (position.getZ(i) + zone.z) / tile)
      const floor = new T.Mesh(plane, deck)
      floor.position.set(zone.x, 0.02, zone.z)
      floor.receiveShadow = true
      this.scene.add(floor)
    }
  }

  private walls(kit: KitParts, hull: KitParts, faces: readonly Face[]) {
    for (const { x, z, turn, roof, seam } of faces) {
      if (!roof) {
        // Outside the same plates run all the way up, twice as heavy.
        hull.add('WreckWall', { x, z, turn, scale: [1, 1.42, 1.3] })
        hull.add('WreckWall', { x, y: 4.5, z, turn, scale: [1, 1.12, 1.05] })
        hull.add('WreckCove', { x, y: 8.3, z, turn, scale: [1, 1.1, 0.8] })
        if (seam && Math.round((x + z) / (2 * tile)) % 2 === 0)
          hull.add('WreckRib', { x, z, turn, scale: [1.3, 8 / ribHeight, 1.1] })
        continue
      }
      kit.add('WreckWall', { x, z, turn })
      const gap = roof - coveDrop - wallTop
      if (gap > 0.05) kit.add('WreckFill', { x, y: wallTop, z, turn, scale: [1, gap, 1] })
      kit.add('WreckCove', { x, y: roof, z, turn })
      // Thin enough that a camera pressed against the wall never ends up inside one.
      if (seam) kit.add('WreckRib', { x, z, turn, scale: [0.9, roof / ribHeight, 0.62] })
    }
  }

  /** The wall above an opening, where a tall room meets a low one. */
  private lintels(kit: KitParts, areas: readonly Area[], blocks: readonly Block[]) {
    const solid = blocks.filter(
      ({ bottom, h, kind }) => !bottom && h > 3 && kind !== 'gate' && kind !== 'prop',
    )
    for (const { zone, roof = 5 } of areas)
      for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const dx = Math.round(Math.sin(turn)),
          dz = Math.round(Math.cos(turn))
        const span = dz ? zone.w : zone.d
        for (let at = -span / 2 + tile / 2; at < span / 2; at += tile) {
          // The middle of an outer wall tile, looking into the room.
          const x = zone.x + (dz ? at : -dx * (zone.w / 2 - 1)),
            z = zone.z + (dz ? -dz * (zone.d / 2 - 1) : at)
          if (solid.some((b) => inside({ x, y: 0, z }, b))) continue
          const beyond = { x: x - dx * 1.5, y: 0, z: z - dz * 1.5 }
          const low = areas.find((other) => inside(beyond, other.zone))?.roof ?? roof
          const gap = roof - coveDrop - low
          if (gap < 0.05) continue
          const face = { x: x + dx, z: z + dz, turn }
          kit.add('WreckFill', { ...face, y: low, scale: [1, gap, 1] })
          kit.add('WreckCove', { ...face, y: roof })
        }
      }
  }

  private ceilings(kit: KitParts, areas: readonly Area[], blocks: readonly Block[]) {
    const solid = blocks.filter(({ kind }) => kind === 'bulkhead')
    for (const { zone, roof = 5 } of areas)
      for (let z = zone.z - zone.d / 2 + 2 * tile; z < zone.z + zone.d / 2 - tile; z += 2 * tile)
        for (let x = zone.x - zone.w / 2 + tile * 1.5; x < zone.x + zone.w / 2 - tile; x += tile)
          if (!solid.some((b) => inside({ x, y: 0, z }, b))) kit.add('WreckBeam', { x, y: roof, z })
  }

  private cargo(kit: KitParts, blocks: readonly Block[]) {
    for (const { x, z, w, d, h, kind } of blocks) {
      if (kind === 'bulkhead' && w < tile && d < tile)
        kit.add('WreckPillar', { x, z, scale: [0.94, 8 / ribHeight, 0.94] })
      if (kind !== 'crate' && kind !== 'freight' && kind !== 'barrier') continue
      const name = ({ crate: 'WreckCrate', freight: 'WreckPod', barrier: 'WreckBarrier' } as const)[
        kind
      ]
      const across = Math.max(1, Math.round((w + 0.3) / tile)),
        deep = Math.max(1, Math.round((d + 0.3) / tile))
      for (let i = 0; i < across; i++)
        for (let j = 0; j < deep; j++) {
          const at = {
            x: x + (i - (across - 1) / 2) * tile,
            z: z + (j - (deep - 1) / 2) * tile,
          }
          const upright =
            kind === 'crate' ? (i * 3 + j * 5 + Math.round(x + z)) % 4 : +(deep > across)
          kit.add(name, {
            ...at,
            turn: (upright * Math.PI) / 2,
            scale: [1, kind === 'freight' ? h / 2.9 : 1, 1],
          })
        }
    }
  }

  /** Strips along the walls. They go out with the room, and come back red. */
  private lamps({ zone, roof: ceiling = 5 }: Area, faces: readonly Face[]) {
    const [x0, x1] = [zone.x - zone.w / 2, zone.x + zone.w / 2]
    const [z0, z1] = [zone.z - zone.d / 2, zone.z + zone.d / 2]
    const strips = new T.MeshBasicMaterial({ color: cold })
    const pools = new Pools()
    const kit = new KitParts()
    const tubes = new T.MeshBasicMaterial({ color: overhead })
    const ceilingKit = new KitParts()
    const lamps: Room['lamps'] = []
    for (const { x, z, turn, roof, seam } of faces) {
      const dx = Math.sin(turn),
        dz = Math.cos(turn)
      if (!roof || !inside({ x: x + dx, y: 0, z: z + dz }, zone)) continue
      kit.add('WreckLamp', { x, z, turn })
      if (seam) continue
      pools.add({ x: x + dx * 0.3, z: z + dz * 0.3 }, dx, dz, 2.4)
      lamps.push({ at: { x: x + dx * 1.5, y: 2.2, z: z + dz * 1.5 }, glow: strips })
    }
    // Pale tubes under every other beam give big rooms a middle.
    for (let bz = z0 + 4 * tile; bz < z1 - tile; bz += 4 * tile)
      for (let bx = x0 + tile * 2.5; bx < x1 - tile * 2; bx += 3 * tile) {
        ceilingKit.add('WreckLamp', {
          x: bx,
          y: ceiling - 0.62,
          z: bz + 2.44,
          tilt: -Math.PI / 2,
          scale: [1.1, 1, 1.6],
        })
        lamps.push({ at: { x: bx, y: ceiling - 1.4, z: bz }, glow: tubes })
      }
    kit.finish(this.scene, strips, false)
    ceilingKit.finish(this.scene, tubes, false)
    return { strips, tubes, lamps, pools: pools.finish(this.scene) }
  }

  private shutter({ x, z }: Block, blocks: readonly Block[]) {
    // The open side is the one without another wall behind it.
    const sides = [0, Math.PI / 2, Math.PI, -Math.PI / 2]
    const step = (yaw: number) => ({ x: x + Math.sin(yaw) * 2, y: 0, z: z - Math.cos(yaw) * 2 })
    const free = (yaw: number) => !blocks.some((b) => !b.bottom && inside(step(yaw), b))
    const rooms = this.rooms.map(({ area }) => area.zone)
    const indoors = (yaw: number) => rooms.some((zone) => inside(step(yaw), zone))
    const yaw = sides.find((way) => free(way) && (rooms.length === 0 || indoors(way)))
    if (yaw === undefined) return
    const group = new T.Group()
    const slab = new T.Group()
    group.add(slab)
    const frame = new KitParts()
    frame.add('WreckDoorway', { x: 0, z: 0, scale: [1, 1, 0.8] })
    frame.finish(group, this.material)
    const panel = new KitParts()
    panel.add('WreckShutter', { x: 0, z: 0 })
    panel.finish(slab, this.material)
    group.position.set(x + Math.sin(yaw), 0, z - Math.cos(yaw))
    group.rotation.y = Math.PI - yaw
    this.scene.add(group)
    this.shutters.push({ slab, at: { x, y: 0, z }, yaw, open: 0 })
  }

  /** The ship from outside: a swollen back over the rooms, fins, and a trail of smoke. */
  private wreck(kit: KitParts, areas: readonly Area[]) {
    for (const { zone, roof = 5 } of areas)
      kit.add('WreckHull', {
        x: zone.x,
        y: 7.7,
        z: zone.z,
        scale: [zone.w * 0.56, 3 + roof * 0.45, zone.d * 0.58],
      })
    const { zone } = [...areas].sort((a, b) => b.zone.w * b.zone.d - a.zone.w * a.zone.d)[0]
    kit.add('WreckFin', {
      x: zone.x,
      y: 11,
      z: zone.z - 3,
      turn: Math.PI / 2,
      scale: [1.5, 1.5, 1.6],
    })
    for (const side of [-1, 1])
      kit.add('WreckFin', {
        x: zone.x + side * zone.w * 0.5,
        y: 6.6,
        z: zone.z + 2,
        turn: (side * Math.PI) / 2 + side * 0.35,
        tilt: side * 0.6,
        scale: [1.35, 1.15, 1.4],
      })
    this.smoke = this.plume(zone.x + 5, 13, zone.z)
    const glow = new Shapes()
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4
      glow.ball(
        zone.x + Math.sin(a) * zone.w * 0.4,
        11.4,
        zone.z + Math.cos(a) * zone.d * 0.4,
        0.9,
        1.8,
        0.9,
        i % 2 ? '#ff8a2c' : '#ffd05c',
        8,
      )
    }
    this.fires = glow.lights(this.scene)
    this.fires.visible = false
  }
  private plume(x: number, y: number, z: number) {
    const count = 40
    const seeds = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const u = i / count
      seeds[i * 3] = Math.sin(i * 2.4) * (0.6 + u * 5) + u * 12
      seeds[i * 3 + 1] = u * 34
      seeds[i * 3 + 2] = Math.cos(i * 2.4) * (0.6 + u * 5)
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(seeds, 3))
    const c = paint(64)
    const puff = c.createRadialGradient(32, 32, 2, 32, 32, 32)
    puff.addColorStop(0, '#ffffffb0')
    puff.addColorStop(1, '#ffffff00')
    c.fillStyle = puff
    c.fillRect(0, 0, 64, 64)
    const smoke = new T.Points(
      geometry,
      new T.PointsMaterial({
        map: new T.CanvasTexture(c.canvas),
        color: '#3a3340',
        size: 9,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    )
    smoke.position.set(x, y, z)
    this.scene.add(smoke)
    return smoke
  }

  /** Waits in the shallows, as close to the mark as the water comes. */
  private boat({ x, z }: Point, blocks: readonly Block[]) {
    let best = { x, z, far: Infinity }
    for (const b of blocks) {
      if (b.kind !== 'sea') continue
      const at = {
        x: clamp(x, b.x - b.w / 2 + 1, b.x + b.w / 2 - 1),
        z: clamp(z, b.z - b.d / 2 + 1, b.z + b.d / 2 - 1),
      }
      const far = Math.hypot(at.x - x, at.z - z)
      if (far < best.far) best = { ...at, far }
    }
    const group = new T.Group()
    const kit = new KitParts()
    kit.add('Boat', { x: 0, z: 0 })
    kit.finish(group, assetMaterial())
    group.position.set(best.x, -0.12, best.z)
    // The bow points out to sea.
    group.rotation.y = -Math.atan2(best.x - x, z - best.z)
    this.scene.add(group)
  }

  private pickup({ x, z }: Point, item: 'cell' | 'core') {
    const metal = this.rooms.some(({ area }) => inside({ x, y: 0, z }, area.zone))
      ? this.material
      : assetMaterial()
    const group = new T.Group()
    const thing = new KitParts()
    if (item === 'cell') thing.add('Cell', { x: 0, z: 0, scale: [1.25, 1.25, 1.25] })
    else thing.add('Core', { x: 0, z: 0 })
    thing.finish(group, metal)
    group.position.set(x, 1.25, z)
    this.scene.add(group)
    const dock = new KitParts()
    dock.add('CellDock', { x, z })
    dock.finish(this.scene, metal)
    return group
  }

  /** Points are not meshes, so the scene does not clean them up by itself. */
  dispose() {
    this.reflections.dispose()
    if (!this.smoke) return
    this.smoke.geometry.dispose()
    this.smoke.material.map?.dispose()
    this.smoke.material.dispose()
  }

  /** Moves the real lights to the lamps around the player, fading while they jump. */
  private follow(at: Point, dt: number) {
    const near = this.rooms
      .flatMap(({ lamps }) => lamps)
      .map((lamp) => ({
        lamp: lamp.at,
        glow: lamp.glow,
        far: Math.hypot(lamp.at.x - at.x, lamp.at.z - at.z),
      }))
      .filter(({ far }) => far < 16)
      .sort((a, b) => a.far - b.far)
    // Not the three closest ones, or they would all hang on the same wall.
    const chosen: typeof near = []
    for (const entry of near)
      if (
        chosen.length < this.lights.length &&
        chosen.every(({ lamp }) => Math.hypot(lamp.x - entry.lamp.x, lamp.z - entry.lamp.z) > 5)
      )
        chosen.push(entry)
    const free = chosen.filter(({ lamp }) => !this.lights.some((slot) => slot.at === lamp))
    for (const slot of this.lights) {
      const kept = chosen.find(({ lamp }) => lamp === slot.at)
      const { light } = slot
      light.intensity = damp(light.intensity, kept ? 17 : 0, 7, dt)
      if (kept) light.color.copy(kept.glow.color)
      else if (light.intensity < 0.4) {
        const next = free.pop()
        slot.at = next?.lamp
        if (next) light.position.set(next.lamp.x, next.lamp.y, next.lamp.z)
      }
    }
  }

  update({ campaign, players }: State, dt: number, time: number, calm: boolean) {
    if (!campaign) return
    const alarm = !!campaign.scene.alarm
    for (const room of this.rooms) {
      const target = lightOf(campaign, room.area)
      room.level = damp(room.level, target, target < room.level ? 5 : 2, dt)
      // Emergency lamps never go out completely. They are what the player steers by.
      const dark = 1 - clamp((room.level - 0.15) / 0.3, 0, 1)
      const pulse = calm ? 0.6 : 0.45 + 0.35 * Math.sin(time * (alarm ? 5 : 1.4))
      room.strips.color
        .copy(cold)
        .multiplyScalar(0.3 + room.level * 1.5)
        .lerp(red, dark)
        .multiplyScalar(1 - dark * (1 - pulse))
      room.tubes.color
        .copy(overhead)
        .multiplyScalar(0.1 + room.level * 1.6)
        .multiplyScalar(1 - dark * 0.9)
      room.pools.material.color.copy(room.strips.color).multiplyScalar(0.12 + dark * 0.2)
    }
    this.follow(players[0].p, dt)
    for (const kit of this.kits) kit.update(players[0].p)
    this.props.update(campaign, players[0].p, time, calm)
    for (const door of this.shutters) {
      const busy = players.some(
        ({ alien, p }) =>
          alien?.way === 'door' &&
          alien.since < 0.9 &&
          Math.hypot(p.x - door.at.x, p.z - door.at.z) < 4,
      )
      door.open = damp(door.open, busy ? 1 : 0, busy ? 16 : 3, dt)
      door.slab.position.y = door.open * 2.7
      door.slab.scale.y = 1 - door.open * 0.85
    }
    for (const { label, group } of this.items) {
      group.visible = !campaign.taken.includes(label)
      group.rotation.y = calm ? 0 : time * 1.1
      group.position.y = 1.25 + (calm ? 0 : Math.sin(time * 2) * 0.08)
    }
    if (this.smoke) {
      const { material, rotation } = this.smoke
      if (!calm) rotation.y = Math.sin(time * 0.12) * 0.25
      material.opacity = alarm ? 0.75 : 0.45
      material.size = alarm ? 13 : 9
    }
    if (this.fires) {
      this.fires.visible = alarm
      if (!calm) this.fires.scale.y = 1 + Math.sin(time * 13) * 0.03
    }
  }
}
