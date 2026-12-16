import type { Block, Point } from './arena.ts'

// Keep arrays serializable. Each room (and each client) owns its own broad phase.
type Grid = {
  columns: Map<number, Map<number, Block[]>>
  order: Map<Block, number>
  named: Map<string, Block>
  size: number
  track: boolean
  fullScan: boolean
  revision: number
}
const grids = new WeakMap<Block[], Grid>()
const empty: readonly Block[] = []
const cellSize = 16
const margin = 3
const cell = (value: number) => Math.floor(value / cellSize)

// Footprints are fixed after compilation. Changing x, z, w, d, membership or
// order requires reindexing. Height changes (e.g. lifts) are visible directly.
export function indexTerrain<T extends Block[]>(blocks: T): T {
  const grid: Grid = {
    columns: new Map(),
    order: new Map(),
    named: new Map(),
    size: blocks.length,
    track: false,
    fullScan: false,
    revision: (grids.get(blocks)?.revision ?? 0) + 1,
  }
  for (const [i, b] of blocks.entries()) {
    if (b.kind === 'track') grid.track = true
    grid.order.set(b, i)
    if (b.id !== undefined) {
      if (grid.named.has(b.id)) throw new Error('Duplicate collision ID: ' + b.id)
      grid.named.set(b.id, b)
    }
    if (grid.fullScan) continue
    // Extend buckets so a pilot or ground vehicle needs only its center cell,
    // even when touching the very edge of a cell.
    const left = cell(b.x - b.w / 2 - margin)
    const right = cell(b.x + b.w / 2 + margin)
    const front = cell(b.z - b.d / 2 - margin)
    const back = cell(b.z + b.d / 2 + margin)
    if (![left, right, front, back].every((n) => Number.isSafeInteger(n)))
      throw new RangeError('Invalid collision footprint')
    // Keep an oversized floor from allocating millions of cells.
    if ((right - left + 1) * (back - front + 1) > 4096) {
      grid.fullScan = true
      grid.columns.clear()
      continue
    }
    for (let x = left; x <= right; x++) {
      let column = grid.columns.get(x)
      if (!column) {
        column = new Map()
        grid.columns.set(x, column)
      }
      for (let z = front; z <= back; z++) {
        const bucket = column.get(z)
        if (bucket) bucket.push(b)
        else column.set(z, [b])
      }
    }
  }
  grids.set(blocks, grid)
  return blocks
}

function current(blocks: Block[]) {
  const grid = grids.get(blocks)
  if (grid && grid.size !== blocks.length) {
    indexTerrain(blocks)
    return grids.get(blocks)
  }
  return grid
}

export function hasTrack(blocks: Block[]) {
  return current(blocks)?.track ?? blocks.some((b) => b.kind === 'track')
}

export function terrainRevision(blocks: Block[]) {
  return current(blocks)?.revision ?? 0
}

export function namedBlock(blocks: Block[], id: string) {
  const grid = current(blocks)
  return grid ? grid.named.get(id) : blocks.find((b) => b.id === id)
}

export function around(
  blocks: Block[],
  p: Pick<Point, 'x' | 'z'>,
  radius: number,
): readonly Block[] {
  if (radius > margin) return nearby(blocks, p.x - radius, p.z - radius, p.x + radius, p.z + radius)
  const grid = current(blocks)
  if (!grid || grid.fullScan) return blocks
  return grid.columns.get(cell(p.x))?.get(cell(p.z)) ?? empty
}

// Conservative candidates in authoring order. Large queries go directly to the
// narrow phase if walking the grid would cost more than scanning the array.
export function nearby(
  blocks: Block[],
  xMin: number,
  zMin: number,
  xMax: number,
  zMax: number,
): readonly Block[] {
  const grid = current(blocks)
  if (!grid || grid.fullScan) return blocks
  // The shared border means a short camera ray usually needs one bucket too.
  const left = cell(xMin + margin)
  const right = Math.max(left, cell(xMax - margin))
  const front = cell(zMin + margin)
  const back = Math.max(front, cell(zMax - margin))
  if (left === right && front === back) return grid.columns.get(left)?.get(front) ?? empty
  const count = (right - left + 1) * (back - front + 1)
  if (
    !Number.isSafeInteger(left) ||
    !Number.isSafeInteger(right) ||
    !Number.isSafeInteger(front) ||
    !Number.isSafeInteger(back) ||
    count >= blocks.length / 20
  )
    return blocks
  const candidates = new Set<Block>()
  for (let x = left; x <= right; x++) {
    const column = grid.columns.get(x)
    if (!column) continue
    for (let z = front; z <= back; z++) {
      const bucket = column.get(z)
      if (bucket) for (const b of bucket) candidates.add(b)
    }
  }
  return [...candidates].sort((a, b) => grid.order.get(a)! - grid.order.get(b)!)
}
