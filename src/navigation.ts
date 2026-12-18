import type { Block, Point, State } from './arena.ts'
import { floorHeight, type Terrain } from './basinLayout.ts'
import { rangerFit } from './rangerFit.ts'
import { indexTerrain, nearby, terrainRevision } from './spatial.ts'

type Position = Pick<Point, 'x' | 'z'>
type Bounds = Pick<State, 'radius' | 'depth'>
type Rect = { left: number; right: number; low: number; high: number }
type Region = Rect & { links: Region[] }
type Path = { region: Region; previous?: Path; via: Position; cost: number; estimate: number }

const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z)

function overhead(block: Block, blocks: Block[]) {
  return block.bottom && block.bottom >= floorHeight(blocks, block.x, block.z) + rangerFit.height
}

// Sweep along X, joining adjacent strips of open ground. Expand each solid by the
// mover's radius first so every portal is passable even in a narrow corridor.
// The number of regions depends on geometry, independent of world resolution.
function buildRegions(blocks: Block[], bounds: Bounds, radius: number) {
  const width = bounds.radius - radius,
    depth = bounds.depth - radius
  const walls: Rect[] = []
  const cuts = new Set([-width, width])
  for (const b of blocks) {
    if (overhead(b, blocks)) continue
    const left = Math.max(-width, b.x - b.w / 2 - radius),
      right = Math.min(width, b.x + b.w / 2 + radius)
    if (left >= right) continue
    cuts.add(left)
    cuts.add(right)
    walls.push({ left, right, low: b.z - b.d / 2 - radius, high: b.z + b.d / 2 + radius })
  }
  walls.sort((a, b) => a.left - b.left)
  let cursor = 0
  let active: Rect[] = []
  const regions: Region[] = []
  let previous: Region[] = []
  let left = -width
  for (const right of [...cuts].sort((a, b) => a - b)) {
    if (right <= left) continue
    // Only keep the walls intersecting the current strip. The previous and
    // current openings are both ordered by Z, so we can merge in one pass.
    active = active.filter((wall) => wall.right > left)
    while (cursor < walls.length && walls[cursor].left < right) active.push(walls[cursor++])
    active.sort((a, b) => a.low - b.low)
    const strip: Region[] = []
    let first = 0
    function connect(low: number, high: number) {
      while (first < previous.length && previous[first].high <= low) first++
      const same = previous[first]
      if (same && same.low === low && same.high === high) {
        same.right = right
        strip.push(same)
        return
      }
      const region: Region = { left, right, low, high, links: [] }
      for (let i = first; i < previous.length && previous[i].low < high; i++) {
        const other = previous[i]
        region.links.push(other)
        other.links.push(region)
      }
      regions.push(region)
      strip.push(region)
    }
    let low = -depth
    for (const wall of active) {
      if (wall.low > low) connect(low, Math.min(depth, wall.low))
      low = Math.max(low, wall.high)
      if (low >= depth) break
    }
    if (low < depth) connect(low, depth)
    left = right
    previous = strip
  }
  return regions
}

function contains(r: Rect, p: Position) {
  return p.x >= r.left && p.x <= r.right && p.z >= r.low && p.z <= r.high
}

// A* through shared openings. A region and each of its neighbors meet on a
// vertical segment. Straightening the resulting route removes unnecessary turns.
function search(regions: Region[], start: Position, goal: Position) {
  const region = regions.find((r) => contains(r, start))
  if (!region) return
  const open: Path[] = [{ region, via: start, cost: 0, estimate: distance(start, goal) }]
  const best = new Map([[region, 0]])
  while (open.length > 0) {
    let n = 0
    for (let i = 1; i < open.length; i++) if (open[i].estimate < open[n].estimate) n = i
    const path = open[n]
    open.splice(n, 1)
    if (path.cost !== best.get(path.region)) continue
    if (contains(path.region, goal)) {
      const steps = [goal]
      for (let p = path; p.previous; p = p.previous) steps.push(p.via)
      return steps.reverse()
    }
    const here = path.region
    for (const next of here.links) {
      const low = Math.max(here.low, next.low),
        high = Math.min(here.high, next.high)
      // Aim just inside the opening, avoiding wide swings in open areas.
      const inset = Math.min((high - low) / 2, 0.7)
      const via = {
        x: Math.max(here.left, next.left),
        z: Math.max(low + inset, Math.min(high - inset, goal.z)),
      }
      const cost = path.cost + distance(path.via, via)
      if (cost >= (best.get(next) ?? Infinity)) continue
      best.set(next, cost)
      open.push({ region: next, previous: path, via, cost, estimate: cost + distance(via, goal) })
    }
  }
  return undefined
}

// Invert the deck footprints with the same sweep used for walls. Bots need
// clearance from the edges of gaps, even where an upper bridge crosses one.
function walkingObstacles(blocks: Terrain, bounds: Bounds) {
  if (!blocks.suspended) return blocks
  const decks = blocks.filter((b) => b.h === 0)
  const walls = blocks.filter((b) => b.h > 0)
  for (const { left, right, low, high } of buildRegions(decks, bounds, 0))
    walls.push({ x: (left + right) / 2, z: (low + high) / 2, w: right - left, d: high - low, h: 1 })
  return indexTerrain(walls)
}

export class GroundNavigation {
  private graphs = new Map<number, Region[]>()
  private revision = -1
  private obstacles: Block[]

  constructor(
    private bounds: Bounds,
    private blocks: Terrain,
  ) {
    this.obstacles = blocks
  }

  // Ground footprints only. Ridges are drivable, decks above head height
  // allow passage, and moving vehicles are handled by local steering.
  private clear(a: Position, b: Position, radius: number) {
    const xMin = Math.min(a.x, b.x) - radius,
      xMax = Math.max(a.x, b.x) + radius
    const zMin = Math.min(a.z, b.z) - radius,
      zMax = Math.max(a.z, b.z) + radius
    const dx = b.x - a.x,
      dz = b.z - a.z
    for (const wall of nearby(this.obstacles, xMin, zMin, xMax, zMax)) {
      if (
        wall.x + wall.w / 2 <= xMin ||
        wall.x - wall.w / 2 >= xMax ||
        wall.z + wall.d / 2 <= zMin ||
        wall.z - wall.d / 2 >= zMax ||
        overhead(wall, this.obstacles)
      )
        continue
      // Third separating axis is perpendicular to the travel segment.
      const offset = Math.abs((wall.x - a.x) * dz - (wall.z - a.z) * dx)
      if (
        (!dx && !dz) ||
        offset < Math.abs(dz) * (wall.w / 2 + radius) + Math.abs(dx) * (wall.d / 2 + radius)
      )
        return false
    }
    return true
  }

  // Excludes start, includes goal. Undefined means no continuous ground route.
  route(start: Position, goal: Position, radius = 0.55): Position[] | undefined {
    if (
      !(radius > 0) ||
      !(Math.max(Math.abs(start.x), Math.abs(goal.x)) + radius <= this.bounds.radius) ||
      !(Math.max(Math.abs(start.z), Math.abs(goal.z)) + radius <= this.bounds.depth)
    )
      return
    const revision = terrainRevision(this.blocks)
    if (this.revision !== revision) {
      this.obstacles = walkingObstacles(this.blocks, this.bounds)
      this.graphs.clear()
      this.revision = revision
    }
    if (this.clear(start, goal, radius)) return [goal]
    let regions = this.graphs.get(radius)
    if (!regions) {
      regions = buildRegions(this.obstacles, this.bounds, radius)
      this.graphs.set(radius, regions)
    }
    const steps = search(regions, start, goal)
    if (!steps) return
    const result: Position[] = []
    let from = start
    for (let i = 0; i < steps.length; i++) {
      while (i + 1 < steps.length && this.clear(from, steps[i + 1], radius)) i++
      from = steps[i]
      result.push(from)
    }
    return result
  }
}
