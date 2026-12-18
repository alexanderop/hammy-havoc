import type { Block } from '../arena.ts'
export const materials = ['wood', 'glass', 'alloy', 'masonry', 'conduit', 'reactor'] as const
export type Material = (typeof materials)[number]

export const maxCover = 64
export type Cover = { block: Block; material: Material; rubble?: Block }

export function coverPlan(blocks: Block[]) {
  const plan: Cover[] = []
  for (const block of blocks) {
    const material = block.breakable
    if (!material) continue
    if (block.bottom || block.launch || block.id || plan.length >= maxCover)
      throw new Error('Unsupported breakable structure')
    const { x, z, w, d, h } = block
    plan.push({
      block,
      material,
      ...(material === 'masonry' && h > 1.3 && { rubble: { x, z, w, d, h: 0.85, kind: 'rock' } }),
    })
  }
  return plan
}
