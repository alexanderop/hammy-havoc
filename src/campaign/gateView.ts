import type * as T from 'three'
import type { Block } from '../arena'
import { Shapes } from '../shapes'

/** Blast doors that drop into the floor. Red means shut, green means go. */
export class GateView {
  private doors
  constructor(scene: T.Scene, blocks: readonly Block[]) {
    this.doors = blocks.flatMap((block) => {
      if (block.kind !== 'gate') return []
      const { x, z, w, d, h } = block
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
      light.material.color.set('#ff4d4d')
      return [{ block, door, light }]
    })
  }
  update(blocks: readonly Block[], dt: number) {
    for (const { block, door, light } of this.doors) {
      if (blocks.includes(block) || !door.visible) continue
      light.material.color.set('#62ffbd')
      door.position.y -= dt * (0.6 - door.position.y * 1.4)
      door.visible = door.position.y > -block.h - 0.2
    }
  }
}
