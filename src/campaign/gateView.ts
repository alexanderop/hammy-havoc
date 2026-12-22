import * as T from 'three'
import type { Block } from '../arena'
import { Shapes } from '../shapes'
import { randomSequence } from '../surface'
import { gateName } from './gates'
import { cabinReflections, cliffStone, KitParts, wreckMetal } from './kitParts'

/** Blast doors that drop into the floor. Red means shut, green means go. */
function blastDoor(scene: T.Scene, { x, z, w, d, h }: Block) {
  const along = w >= d
  const span = along ? w : d
  const slab = new Shapes()
  slab.box(0, h / 2, 0, along ? w : 0.9, h, along ? 0.9 : d, '#2c3950')
  const ribs = Math.max(2, Math.round(span / 1.6))
  for (let i = 0; i < ribs; i++) {
    const at = ((i + 0.5) / ribs - 0.5) * span
    slab.box(
      along ? at : 0,
      h / 2,
      along ? 0 : at,
      along ? 0.34 : 1.15,
      h - 0.5,
      along ? 1.15 : 0.34,
      '#55688a',
    )
  }
  for (const y of [0.35, h - 0.35])
    slab.box(0, y, 0, along ? w : 1.25, 0.4, along ? 1.25 : d, '#ffb43c')
  const door = slab.finish(scene, true)
  door.position.set(x, 0, z)
  const strip = new Shapes()
  strip.box(0, h * 0.55, 0, along ? w - 0.6 : 1.3, 0.16, along ? 1.3 : d - 0.6, '#ffffff')
  const light = strip.lights(door)
  light.material.color.set(shut)
  return { door, light }
}
/** The same door, built from the parts of the wreck. */
function shipDoor(scene: T.Scene, { x, z, w, d, h }: Block, metal: T.Material) {
  const along = w >= d
  const span = along ? w : d
  const door = new T.Group()
  const leaves = new KitParts()
  for (let at = -span / 2 + 1; at < span / 2; at += 2)
    leaves.add('WreckGate', {
      x: along ? at : 0,
      z: along ? 0 : at,
      turn: along ? 0 : Math.PI / 2,
      scale: [1, h, 1],
    })
  leaves.finish(door, metal)
  const strip = new Shapes()
  strip.box(0, h * 0.52, 0, along ? w - 0.5 : 0.98, 0.09, along ? 0.98 : d - 0.5, '#ffffff')
  const light = strip.lights(door)
  light.material.color.set(shut)
  door.position.set(x, 0, z)
  scene.add(door)
  return { door, light }
}
/** Rocks that come down and stay there. */
function rubble(scene: T.Scene, { x, z, w, d, h }: Block, stone: T.Material) {
  const random = randomSequence(Math.round(Math.abs(x * 31 + z * 17)) + 7)
  const pile = new KitParts()
  for (let i = 0; i < w * d * 0.55; i++) {
    const pz = (random() - 0.5) * (d + 1)
    const high = h * (1 - Math.abs(pz) / (d + 1.4)) * random()
    const size = 1.5 + random() * 1.6
    pile.add(i % 3 ? 'BoulderB' : 'BoulderA', {
      x: (random() - 0.5) * (w - 0.6),
      y: high * 0.75 - 0.3,
      z: pz,
      turn: random() * 6,
      tilt: (random() - 0.5) * 1.4,
      scale: [size, size * 0.9, size],
    })
  }
  for (let at = -w / 2 + 1; at < w / 2; at += 2.4)
    pile.add('CliffA', { x: at, y: -0.4, z: 0, turn: random() * 6, scale: [0.8, h / 9.5, 0.7] })
  const door = new T.Group()
  pile.finish(door, stone)
  door.position.set(x, 0, z)
  scene.add(door)
  return { door, light: undefined }
}
const shut = '#ff4d4d'
const go = '#62ffbd'

export class GateView {
  private doors
  private reflections: T.WebGLRenderTarget | undefined
  constructor(scene: T.Scene, blocks: readonly Block[], renderer: T.WebGLRenderer) {
    // Only maps with rooms or rubble pay for the parts of the wreck.
    const gates = blocks.filter(({ kind }) => kind === 'gate')
    const aboard = blocks.some(({ kind }) => kind === 'roof')
    if (aboard && gates.length > 0) this.reflections = cabinReflections(renderer)
    const metal = this.reflections && wreckMetal(this.reflections.texture)
    const stone = gates.some((gate) => gateName(gate).endsWith('!')) ? cliffStone() : undefined
    this.doors = blocks.flatMap((block) => {
      if (block.kind !== 'gate') return []
      const loose = gateName(block).endsWith('!')
      const parts =
        loose && stone
          ? rubble(scene, block, stone)
          : metal
            ? shipDoor(scene, block, metal)
            : blastDoor(scene, block)
      if (loose) parts.door.visible = false
      return [{ block, loose, ...parts }]
    })
  }
  dispose() {
    this.reflections?.dispose()
  }
  update(blocks: readonly Block[], dt: number) {
    for (const { block, loose, door, light } of this.doors) {
      const closed = blocks.includes(block)
      const { position } = door
      const hidden = loose ? 26 : -block.h - 0.2
      if (closed) {
        // Rubble falls. A door only slides back up.
        if (!door.visible) position.y = hidden
        door.visible = true
        light?.material.color.set(shut)
        if (loose) position.y = Math.max(0, position.y - dt * 34)
        else position.y = Math.min(0, position.y + dt * 9)
        continue
      }
      if (!door.visible) continue
      light?.material.color.set(go)
      position.y -= dt * (0.6 - position.y * 1.4)
      door.visible = position.y > -block.h - 0.2
    }
  }
}
