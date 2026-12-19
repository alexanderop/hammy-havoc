import { countdown, snapSecond } from './sim/time.ts'
import { pt, type Block, type Input, type Pilot, type State } from './arena.ts'
import { floorHeight } from './basinLayout.ts'
import { indexTerrain, namedBlock } from './spatial.ts'

export const barrierDuration = 10
export const barrierCooldown = 20
export function basinSystems(depth: number, radius: number) {
  return [1, -1].map((sign) => ({
    sign,
    timer: 0,
    terminal: pt(sign * 5, 0, sign * (depth * 0.56 + 4)),
    wall: {
      id: sign === 1 ? 'south-barrier' : 'north-barrier',
      kind: 'screen' as const,
      x: 0,
      z: sign * depth * 0.56,
      w: 13,
      h: 6,
      d: 0.6,
    },
    launch: pt(0, 0, sign * (depth - 32)),
    portal: pt(sign * radius * 0.9, 0, sign * depth * 0.36),
  }))
}
export type BasinSystem = ReturnType<typeof basinSystems>[number]

export function nearbyTerminal(p: Pilot, s: State) {
  if (p.dead || p.ride >= 0 || p.p.y > 2.6) return
  return s.systems?.find((g) => Math.hypot(g.terminal.x - p.p.x, g.terminal.z - p.p.z) < 2.8)
}
// The simulation, bot steering and client-side camera use identical active walls.
export function syncWalls(blocks: Block[], systems: BasinSystem[]) {
  for (const g of systems) {
    const active = namedBlock(blocks, g.wall.id)
    if (g.timer > barrierCooldown && !active) blocks.push(g.wall)
    else if (g.timer <= barrierCooldown && active) blocks.splice(blocks.indexOf(active), 1)
    else continue
    indexTerrain(blocks)
  }
}
export function tickSystems(s: State, blocks: Block[], inputs: Input[], dt: number) {
  if (!s.systems) return
  for (const g of s.systems) g.timer = snapSecond(countdown(g.timer, dt))
  for (const p of s.players) {
    const i = inputs[p.id]
    if (!i.take || p.bot) continue
    const g = nearbyTerminal(p, s)
    if (!g || g.timer) continue
    i.take = false
    const inside = (at: typeof p.p, r: number) =>
      at.y < g.wall.h &&
      Math.abs(at.x - g.wall.x) < g.wall.w / 2 + r &&
      Math.abs(at.z - g.wall.z) < g.wall.d / 2 + r
    // Never materialize a barrier around a player, vehicle or loose flag.
    if (
      s.players.some((q) => !q.dead && inside(q.p, 0.65)) ||
      s.vehicles.some((v) => !v.wait && inside(v.p, 3)) ||
      s.ctf?.flags.some((f) => f.dropped && inside(f.p, 1))
    ) {
      s.feed = 'Gate blocked · Clear the road'
    } else {
      g.timer = barrierDuration + barrierCooldown
      s.feed = (g.sign === 1 ? 'South' : 'North') + ' barrier online · 10s'
    }
    s.feedTime = 2.2
  }
  syncWalls(blocks, s.systems)
}
export function crossSystems(p: Pilot, s: State, blocks: Block[]) {
  if (!s.systems || p.ride >= 0 || p.dead || p.warp) return
  for (const g of s.systems) {
    const { x, y, z } = p.p
    if (y < 1.6 && Math.abs(x) < 2.6 && Math.abs(z - g.launch.z) < 1.9 && p.v.z * g.sign < -1) {
      p.v.z = -g.sign * Math.max(41, Math.abs(p.v.z))
      p.v.y = 20
      p.v.x = Math.min(7, Math.max(-7, p.v.x))
      p.dash = 2.65
      p.warp = 0.48
      return
    }
    if (y < 2.1 && Math.hypot(x - g.portal.x, z - g.portal.z) < 2.3) {
      const exit = pt(g.portal.x, 0, -g.portal.z - g.sign * 3.6)
      exit.y = floorHeight(blocks, exit.x, exit.z)
      if (
        s.players.some((q) => !q.dead && Math.hypot(exit.x - q.p.x, exit.z - q.p.z) < 1.6) ||
        s.vehicles.some((v) => !v.wait && Math.hypot(exit.x - v.p.x, exit.z - v.p.z) < 4)
      )
        return
      p.p = exit
      p.warp = 0.85
      p.zoom = false
      return
    }
  }
}
