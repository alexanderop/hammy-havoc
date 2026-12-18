import { rail } from '../src/maps/bloomworks/definition'
import { describe, expect, it } from 'vitest'
import { pt, trace, type Block, type Point } from '../src/arena'
import { Game } from '../src/game'
import { ctfMode } from '../src/catalog'
import { basinSystems, barrierCooldown, syncWalls } from '../src/basinSystems'
import { GroundNavigation } from '../src/navigation'
import { indexTerrain } from '../src/spatial'
import { layouts } from '../src/maps/registry'
import { rides } from '../src/vehicles'
import { simulationHz } from '../src/performance'

const bounds = { radius: 30, depth: 30 }

function courtyard(): Block[] {
  return [
    { x: -7, z: -7, w: 1, d: 18, h: 35 },
    { x: 7, z: -7, w: 1, d: 18, h: 35 },
    { x: 0, z: -16, w: 15, d: 1, h: 35 },
  ]
}

// Independently sweep the existing pilot footprint along each leg. Ignore the
// drivable hill height by tracing against a plain copy of the ground solids.
function assertRoute(nav: GroundNavigation, blocks: Block[], start: Point, goal: Point) {
  const waypoints = nav.route(start, goal)
  expect(waypoints?.at(-1)).toMatchObject({ x: goal.x, z: goal.z })
  let last: Pick<Point, 'x' | 'z'> = start
  // Suspended floors touch the swept feet. Check support separately from walls.
  const solids = blocks.filter((b) => b.h > 0)
  const decks = blocks.filter((b) => b.h === 0)
  for (const next of waypoints!) {
    const dx = next.x - last.x,
      dz = next.z - last.z
    const length = Math.hypot(dx, dz)
    expect(length).toBeGreaterThan(0)
    const origin = pt(last.x, 0.1, last.z)
    const direction = pt(dx / length, 0, dz / length)
    expect(trace(origin, direction, solids, length, 0.52)).toBeCloseTo(length)
    if (decks.length > 0) {
      for (let i = 0; i <= Math.ceil(length * 3); i++) {
        const t = i / Math.ceil(length * 3)
        const x = last.x + dx * t,
          z = last.z + dz * t
        if (!decks.some((b) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2))
          throw new Error('Unsupported bot route at ' + x + ', ' + z)
      }
    }
    last = next
  }
}

function game(map: number, mode: number, players: number) {
  return new Game({ map, mode, players, skin: 0, level: 1, room: '', online: false, name: 'Pip' })
}

describe('Ground routes', () => {
  it.each([...layouts()])(
    'can walk from each spawn to the objective on map $map in mode $mode with $players players',
    ({ map, mode, players }) => {
      const match = game(map, mode, players)
      const { state, blocks } = match
      const nav = new GroundNavigation(state, blocks)
      for (const p of state.players) {
        const goal = state.escort
          ? rail(state.escort.distance)
          : (state.ctf?.flags[1 - p.team].home ?? pt())
        assertRoute(nav, blocks, p.p, goal)
      }
    },
  )

  it.each([...layouts()].filter((layout) => layout.mode === ctfMode))(
    'bots can complete a capture on map $map with $players players',
    ({ map, mode, players }) => {
      const match = game(map, mode, players)
      const { state } = match
      for (const pilot of state.players) pilot.bot = true
      const scores = state.ctf!.scores
      const deadline = state.time * simulationHz
      for (let frame = 0; frame < deadline && !scores.some(Boolean); frame++) {
        match.step(1 / simulationHz)
        match.shots.length = 0
      }
      expect(scores.some(Boolean)).toBe(true)
    },
  )

  it('lets a bot carry a flag out of a cul-de-sac and home through the only entrance', () => {
    const { map, players } = [...layouts()].find((layout) => layout.mode === ctfMode)!
    const match = game(map, ctfMode, players)
    const { state, blocks } = match
    blocks.length = 0
    blocks.push(...courtyard())
    indexTerrain(blocks)
    state.pads.length = state.vehicles.length = 0
    const runner = state.players[1]
    for (const pilot of state.players) if (pilot !== runner) pilot.dead = 100
    const { flags, scores } = state.ctf!
    flags[0].home = pt(0, 0, -24)
    flags[0].p = { ...flags[0].home }
    flags[1].home = pt(0, 0, -12)
    flags[1].p = { ...flags[1].home }
    runner.p = { ...flags[1].home }
    for (let frame = 0; frame < simulationHz * 24 && !scores[1]; frame++)
      match.step(1 / simulationHz)
    expect(scores[1]).toBe(1)
  })

  it('finds a way out of a deep courtyard that starts away from the destination', () => {
    const blocks = indexTerrain(courtyard())
    const nav = new GroundNavigation(bounds, blocks)
    const start = pt(0, 0, -12),
      end = pt(0, 0, -24)
    expect(nav.route(start, end)?.[0].z).toBeGreaterThan(2)
    assertRoute(nav, blocks, start, end)
    assertRoute(nav, blocks, end, start)
    expect(nav.route(start, pt(0, 0, 31))).toBeUndefined()
    expect(nav.route(start, pt(0, 0, -16))).toBeUndefined()
  })

  it('makes a detour impassable for a buggy when the remaining width fits only a pilot', () => {
    const blocks = [{ x: 0, z: 0, w: 56, d: 10, h: 8 }]
    const start = pt(0, 0, 25),
      end = pt(0, 0, -25)
    const nav = new GroundNavigation(bounds, blocks)
    assertRoute(nav, blocks, start, end)
    expect(nav.route(start, end, rides.buggy.radius)).toBeUndefined()
  })

  it('rebuilds cached corridors after a barrier seals the only exit, then reopens it', () => {
    const blocks = indexTerrain(courtyard())
    const nav = new GroundNavigation(bounds, blocks)
    const start = pt(0, 0, -12),
      end = pt(0, 0, -24)
    const gate = basinSystems(bounds.depth, bounds.radius)[0]
    gate.wall.z = 2
    gate.timer = barrierCooldown + 5
    assertRoute(nav, blocks, start, end)
    syncWalls(blocks, [gate])
    expect(nav.route(start, end)).toBeUndefined()
    gate.timer = 0
    syncWalls(blocks, [gate])
    assertRoute(nav, blocks, start, end)
  })

  it('allows travel under a bridge but rejects a low overhang', () => {
    const start = pt(0, 0, 20),
      end = pt(0, 0, -20)
    const wall = { x: 0, z: 0, w: 60, d: 2, h: 9 }
    expect(new GroundNavigation(bounds, [{ ...wall, bottom: 5 }]).route(start, end)).toEqual([end])
    expect(new GroundNavigation(bounds, [{ ...wall, bottom: 1 }]).route(start, end)).toBeUndefined()
  })
})
