import { clamp, pt, trace, type Block, type Point } from '../arena.ts'
import { indexTerrain } from '../spatial.ts'
import type { Cover, Material } from '../maps/cover.ts'

// Integrity is a percentage on the wire. Keep tuning independent from the save format.
const toughness = {
  wood: 96,
  glass: 36,
  alloy: 180,
  masonry: 230,
  conduit: 110,
  reactor: 125,
} satisfies Record<Material, number>
// Slots belong to the immutable authored plan. Mutable terrain also contains
// doors, lifts and temporary barriers, so never serialize its array indices.
export function coverSync(blocks: Block[], plan: Cover[]) {
  const broken = plan.map(() => false)
  const positions = plan.map(({ block }) => blocks.indexOf(block))
  return (integrity: readonly number[]) => {
    let changed = false
    for (let i = 0; i < plan.length; i++) {
      const gone = integrity[i] === 0
      if (broken[i] === gone) continue
      const { block, rubble } = plan[i]
      const old = gone ? block : rubble
      const next = gone ? rubble : block
      const at = old ? blocks.indexOf(old) : -1
      if (at >= 0) blocks.splice(at, 1, ...(next ? [next] : []))
      // A round reset restores authored order, including ties on shared faces.
      else if (next) blocks.splice(positions[i], 0, next)
      broken[i] = gone
      changed = true
    }
    if (changed) indexTerrain(blocks)
    return changed
  }
}

export class Destruction {
  private slots = new Map<Block, number>()
  private failed = new Map<number, number>()
  private sync: ReturnType<typeof coverSync>
  constructor(
    private blocks: Block[],
    private plan: Cover[],
    private integrity: number[],
  ) {
    this.sync = coverSync(blocks, plan)
    plan.forEach(({ block }, i) => this.slots.set(block, i))
  }
  reset() {
    this.failed.clear()
    this.integrity.fill(100)
    this.sync(this.integrity)
  }
  hit(block: Block | undefined, power: number, owner: number) {
    if (!block?.breakable || power <= 0) return
    const slot = this.slots.get(block)
    if (slot === undefined || !this.integrity[slot]) return
    const amount = Math.max(1, Math.round((100 * power) / toughness[block.breakable]))
    this.integrity[slot] = Math.max(0, this.integrity[slot] - amount)
    if (!this.integrity[slot]) this.failed.set(slot, owner)
  }
  blast(center: Point, radius: number, power: number, owner: number) {
    for (const { block: b } of this.plan) {
      const x = clamp(center.x - b.x, -b.w / 2, b.w / 2) + b.x - center.x
      const z = clamp(center.z - b.z, -b.d / 2, b.d / 2) + b.z - center.z
      const y = clamp(center.y, 0, b.h) - center.y
      const distance = Math.hypot(x, y, z)
      if (distance >= radius) continue
      if (
        distance > 0.04 &&
        trace(center, pt(x / distance, y / distance, z / distance), this.blocks, distance) <
          distance - 0.04
      )
        continue
      this.hit(b, power * (1 - distance / radius), owner)
    }
  }
  // Resolve the entire volley against the same walls. The shot that opens
  // a breach cannot also hit a pilot through it. Each reactor can fire once.
  flush(ignite: (at: Point, owner: number) => void) {
    if (this.failed.size === 0) return false
    while (this.failed.size > 0) {
      this.sync(this.integrity)
      const wave = Array.from(this.failed)
      this.failed.clear()
      for (const [slot, owner] of wave) {
        const { material, block } = this.plan[slot]
        if (material === 'reactor') ignite(pt(block.x, block.h / 2, block.z), owner)
      }
    }
    return true
  }
}
