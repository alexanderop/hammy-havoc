import { describe, expect, it } from 'vitest'
import { aim, input, pt, terrain, trace, type Block } from '../src/arena'
import { basinSystems, barrierCooldown, syncWalls } from '../src/basinSystems'
import { Game } from '../src/game'
import { basin, maps } from '../src/catalog'
import { arenaRadius } from '../src/roster'
import { around, indexTerrain, namedBlock, nearby, terrainRevision } from '../src/spatial'
import { syncLift } from '../src/valleySites'

function randomSequence() {
  let seed = 19_394
  return () => {
    seed = (1_664_525 * seed + 1_013_904_223) >>> 0
    return seed / 4_294_967_296
  }
}

function field(size: number) {
  return Array.from({ length: size * size }, (_, i) => ({
    x: (i % size) * 10 - size * 5,
    z: Math.floor(i / size) * 10 - size * 5,
    h: 6,
    w: 5,
    d: 4,
  }))
}

describe('terrain broad phase', () => {
  it('matches unindexed traces on every map, with padding, slopes, and vertical rays', () => {
    const random = randomSequence()
    for (const map of maps.keys()) {
      const blocks = indexTerrain(terrain(map, arenaRadius(8, map)))
      // Keep height-field metadata but deliberately drop the array's index.
      const raw = structuredClone(blocks)
      expect(terrainRevision(raw)).toBe(0)
      for (let i = 0; i < 500; i++) {
        const b = blocks[Math.floor(random() * blocks.length)]
        const origin = pt(b.x + random() * 30 - 15, random() * 20, b.z + random() * 30 - 15)
        const direction = i % 5 ? aim(random() * 6.28, random() - 0.5) : pt(0, -1)
        const distance = random() * 120
        const pad = random() * 3
        expect(trace(origin, direction, blocks, distance, pad)).toBe(
          trace(origin, direction, raw, distance, pad),
        )
      }
    }
  })

  it('returns only one copy per obstacle, in authoring order, across cell boundaries', () => {
    const blocks = field(20).reverse()
    blocks.splice(20, 0, { x: 0, z: 0, w: 80, d: 90, h: 2 })
    expect(nearby(blocks, -16, -16, 16, 16)).toBe(blocks)
    indexTerrain(blocks)
    const candidates = nearby(blocks, -16, -16, 16, 16)
    expect(candidates.length).toBeLessThan(blocks.length)
    expect(candidates).toEqual(blocks.filter((b) => candidates.includes(b)))
    for (const b of blocks)
      if (Math.abs(b.x) <= 16 + b.w / 2 && Math.abs(b.z) <= 16 + b.d / 2)
        expect(candidates).toContain(b)
    expect(nearby(blocks, -1e9, -1e9, 1e9, 1e9)).toBe(blocks)
  })

  it('keeps queries local even on a 1 km² field of 10,000 blocks', () => {
    const blocks = indexTerrain(field(100))
    const random = randomSequence()
    let candidates = 0
    for (let i = 0; i < 1000; i++) {
      const p = pt(random() * 1000 - 500, 0, random() * 1000 - 500)
      candidates += around(blocks, p, 0.52).length
    }
    expect(candidates / 1000).toBeLessThan(12)
  })

  it('handles membership changes, replacement layouts, and oversized footprints', () => {
    const blocks: Block[] = indexTerrain(field(20))
    const wall = { x: 501, z: 0, w: 2, d: 1, h: 4 }
    blocks.push(wall)
    expect(around(blocks, pt(500), 1)).toContain(wall)
    blocks.pop()
    expect(around(blocks, pt(500), 1)).not.toContain(wall)
    blocks[0] = wall
    indexTerrain(blocks)
    expect(around(blocks, pt(500), 1)).toContain(wall)
    wall.w = wall.d = 1e8
    indexTerrain(blocks)
    expect(around(blocks, pt(1e7), 1)).toContain(wall)
    expect(() =>
      indexTerrain([
        { ...wall, id: 'a' },
        { ...wall, id: 'a' },
      ]),
    ).toThrow('Duplicate')
  })

  it('separates same-row barriers and lift heights without leaking changes across rooms', () => {
    const systems = basinSystems(124, 92)
    const [south, north] = systems
    north.wall.z = south.wall.z
    north.wall.x = 40
    const lift: Block = { id: 'mine-lift', kind: 'lift', x: 0, z: 0, w: 3, d: 3, h: 1 }
    const a = indexTerrain([lift, { ...lift, id: 'other', x: 10 }])
    const b = indexTerrain(structuredClone(a))
    const revision = terrainRevision(a)
    for (const g of systems) g.timer = barrierCooldown + 1
    syncWalls(a, systems)
    expect(a).toHaveLength(4)
    expect(terrainRevision(a)).toBeGreaterThan(revision)
    north.timer = 0
    syncWalls(a, systems)
    const active = terrainRevision(a)
    syncWalls(a, systems)
    syncLift(a, 6, 0, 'other')
    expect(terrainRevision(a)).toBe(active)
    expect(namedBlock(a, north.wall.id)).toBeUndefined()
    expect(around(a, pt(0, 0, south.wall.z), 1)).toContain(south.wall)
    expect(around(a, pt(40, 0, north.wall.z), 1)).not.toContain(north.wall)
    expect(trace(pt(10, 10), pt(0, -1), a)).toBe(2)
    expect(trace(pt(0, 10), pt(0, -1), a)).toBe(9)
    expect(trace(pt(10, 10), pt(0, -1), b)).toBe(9)
    expect(b).toHaveLength(2)
  })

  it('resolves subsequent collisions in order after crossing a cell during correction', () => {
    const game = new Game({
      players: 2,
      mode: 0,
      map: basin,
      name: 'Test',
      level: 1,
      skin: 1,
      room: '',
      online: false,
    })
    const p = game.state.players[0]
    game.blocks = [
      { x: 5, z: 0, w: 36, d: 8, h: 10 },
      { x: 24, z: 0, w: 1, d: 8, h: 10 },
    ]
    p.p = pt(10)
    const indexed = structuredClone(p)
    game.move(p, input(), 1 / 60)
    indexTerrain(game.blocks)
    game.move(indexed, input(), 1 / 60)
    expect(p.p.x).toBeCloseTo(22.98)
    expect(indexed.p).toEqual(p.p)
  })
})
