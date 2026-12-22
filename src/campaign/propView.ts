import * as T from 'three'
import type { Point } from '../arena'
import type { SetPiece } from '../detail'
import { assetMaterial } from '../finish'
import { cliffStone, KitParts } from './kitParts'
import { inside, type Campaign, type Mission } from './mission'

/** Parts made of light only. They glow through each other and cast no shadow. */
const light: Partial<Record<SetPiece, { color: string; opacity: number }>> = {
  HoloMap: { color: '#4dffe0', opacity: 0.55 },
  StasisFluid: { color: '#2fd8b0', opacity: 0.2 },
}

/** What the ones that never stand still do, `time` seconds into the mission. */
const motion: Partial<Record<SetPiece, (group: T.Object3D, time: number) => void>> = {
  HoloMap: ({ rotation }, time) => (rotation.y = time * 0.35),
  Gulls: ({ rotation }, time) => (rotation.y = time * 0.16),
  Buoy({ rotation, position }, time) {
    position.y = 0.16 * Math.sin(time * 1.1 + position.x)
    rotation.set(0.12 * Math.sin(time * 0.9), 0, 0.1 * Math.sin(time * 1.3 + position.z))
  },
  // Two beats and a rest.
  GrowthHeart({ scale }, time) {
    const beat = (at: number) => Math.exp(-(((time % 1.5) - at) ** 2) * 90)
    scale.setScalar(1 + 0.07 * beat(0.2) + 0.045 * beat(0.5))
  },
}

/** The large models a story places: aircraft, camps, the bridge, and what grows in the dark. */
export class PropView {
  private kits: KitParts[] = []
  private later: { act: number; group: T.Group }[] = []
  private moving: { group: T.Group; move: (group: T.Object3D, time: number) => void }[] = []
  constructor(scene: T.Scene, { props = [], areas = [] }: Mission, metal: T.Material) {
    if (props.length === 0) return
    const roofed = areas.filter(({ roof }) => roof)
    const outside = assetMaterial()
    const acts = new Map<number, { indoor: KitParts; outdoor: KitParts }>()
    const stone = new KitParts()
    const beams = new Map<SetPiece, T.Material>()
    const beam = (model: SetPiece, look: { color: string; opacity: number }) => {
      const material =
        beams.get(model) ??
        new T.MeshBasicMaterial({
          ...look,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      beams.set(model, material)
      return material
    }
    for (const { model, at, turn, tilt, scale: size, act = 0 } of props) {
      const pose = { ...at, turn, tilt, scale: [size, size, size] as const }
      if (model === 'SeaArch') {
        stone.add(model, pose)
        continue
      }
      const glow = light[model]
      const move = motion[model]
      const aboard = roofed.some(({ zone, roof = 0 }) => at.y <= roof && inside(at, zone))
      if (glow || move) {
        const group = new T.Group()
        const part = new KitParts()
        part.add(model, { ...pose, x: 0, y: 0, z: 0 })
        this.kits.push(part)
        part.finish(group, glow ? beam(model, glow) : aboard ? metal : outside, !glow)
        // Whatever moves does so inside this one, so it keeps its place on the map.
        const spot = new T.Group()
        spot.position.set(at.x, at.y, at.z)
        spot.add(group)
        scene.add(spot)
        if (move) this.moving.push({ group, move })
        if (act > 0) this.later.push({ act, group: spot })
        continue
      }
      const kits = acts.get(act) ?? { indoor: new KitParts(), outdoor: new KitParts() }
      acts.set(act, kits)
      kits[aboard ? 'indoor' : 'outdoor'].add(model, pose)
    }
    this.kits.push(...[...acts.values()].flatMap(({ indoor, outdoor }) => [indoor, outdoor]))
    if (props.some(({ model }) => model === 'SeaArch')) stone.finish(scene, cliffStone())
    for (const [act, { indoor, outdoor }] of acts) {
      const group = new T.Group()
      indoor.finish(group, metal)
      outdoor.finish(group, outside)
      scene.add(group)
      if (act > 0) this.later.push({ act, group })
    }
  }

  update({ act }: Campaign, eye: Point, time: number, calm: boolean) {
    for (const kit of this.kits) kit.update(eye)
    for (const entry of this.later) entry.group.visible = (act?.number ?? 1) >= entry.act
    if (!calm) for (const { group, move } of this.moving) move(group, time)
  }
}
