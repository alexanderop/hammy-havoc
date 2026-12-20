import * as T from 'three'
import { paint, randomSequence } from '../surface'
import type { Block } from '../arena'

// Bake a static contact field and indirect light in the same UV space as
// the deck. Destructible cover must not leave permanent dark rectangles.
export function bakeGround(
  material: T.MeshStandardMaterial,
  blocks: Block[],
  r: number,
  d: number,
  source: { x: number; z: number; color: string },
) {
  const ao = paint(512),
    light = paint(512),
    rough = paint(512)
  for (const c of [ao, light, rough]) {
    c.translate(256, 256)
    c.scale(256 / r, 256 / d)
    c.fillStyle = c === ao ? 'white' : c === light ? '#14100c' : '#ededed'
    c.fillRect(-r, -d, 2 * r, 2 * d)
  }
  for (const b of blocks) {
    if (b.bottom || b.breakable || b.kind === 'step') continue
    for (let i = 1; i <= 9; i++) {
      const gap = i * 0.14
      ao.fillStyle = 'rgba(0,0,0,' + 0.16 * (1 - i / 10) + ')'
      ao.beginPath()
      ao.roundRect(b.x - b.w / 2 - gap, b.z - b.d / 2 - gap, b.w + 2 * gap, b.d + 2 * gap, gap)
      ao.fill()
    }
  }
  const rand = randomSequence(342)
  for (let i = 0; i < 32; i++) {
    const gap = i * 0.16
    light.fillStyle = source.color
    light.beginPath()
    light.roundRect(
      -source.x - gap,
      -source.z - gap,
      2 * (source.x + gap),
      2 * (source.z + gap),
      gap,
    )
    light.fill()
  }
  for (let i = 0; i < 390; i++) {
    const sign = rand() > 0.5 ? 1 : -1,
      along = rand() > 0.4
    const x = along ? sign * (source.x + rand() * 2.1) : source.x * (rand() * 2 - 1)
    const z = along ? source.z * (rand() * 2 - 1) : sign * (source.z + rand() * 2.1)
    rough.fillStyle = 'rgba(40,40,40,.55)'
    rough.beginPath()
    rough.ellipse(x, z, 0.1 + rand() * 0.65, 0.05 + rand() * 0.36, rand() * 3, 0, Math.PI * 2)
    rough.fill()
  }
  material.aoMap = new T.CanvasTexture(ao.canvas)
  material.lightMap = new T.CanvasTexture(light.canvas)
  material.roughnessMap = new T.CanvasTexture(rough.canvas)
  material.addEventListener('dispose', () => {
    material.lightMap?.dispose()
    material.aoMap?.dispose()
    material.roughnessMap?.dispose()
  })
}
