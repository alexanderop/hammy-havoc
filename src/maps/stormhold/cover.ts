import * as T from 'three'
import type { Block } from '../../arena'

const density = 4

const gap = (b: Block, x: number, z: number) =>
  Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(z - b.z) - b.d / 2))

// Red: open sky. Green: contact shade at the floor. Blue: height of the roof in
// sixteenths of 16 m. One lookup serves the stone, the puddles and the rain.
export function coverMap(blocks: Block[], radius: number, depth: number) {
  const width = radius * 2 * density,
    height = depth * 2 * density
  const data = new Uint8Array(width * height * 4)
  const roofs = blocks.filter((b) => (b.bottom ?? 0) > 2.5 && b.w * b.d > 9)
  const footings = blocks.filter((b) => !b.bottom && !b.breakable && b.h > 0.3)
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const x = (i + 0.5) / density - radius,
        z = (j + 0.5) / density - depth
      let open = 1,
        roof = 0,
        contact = 1
      for (const b of roofs) {
        const distance = gap(b, x, z)
        open = Math.min(open, T.MathUtils.smoothstep(distance, 0, 0.7))
        if (distance < 0.7) roof = Math.max(roof, b.h)
      }
      for (const b of footings) contact = Math.min(contact, 1 - 0.62 * Math.exp(-gap(b, x, z) * 2))
      data.set([open * 255, contact * 255, Math.min(255, roof * 16), 255], (j * width + i) * 4)
    }
  const map = new T.DataTexture(data, width, height)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return { map, size: new T.Vector2(radius, depth) }
}
