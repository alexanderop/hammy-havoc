import type { Block, Point, State } from '../../arena.ts'
import { indexTerrain } from '../../spatial.ts'

// Derive door positions from a single snapshot, even after a late join or lost frame.
// Keep the full landing strip clear for approaching vehicles, including airborne ones.
export function garageDoors(blocks: Block[]) {
  const doors = blocks.filter((b) => b.kind === 'shutter')
  if (doors.length === 0) return
  return (state: State) => {
    let changed = false
    for (const door of doors) {
      function inside(p: Point, reach: number) {
        return Math.abs(p.x - door.x) < door.w / 2 + 2.1 && Math.abs(p.z - door.z) < reach
      }
      const open =
        state.players.some((p) => !p.dead && inside(p.p, 6)) ||
        state.vehicles.some((v) => !v.wait && inside(v.p, 12)) ||
        state.ctf?.flags.some((f) => f.dropped && inside(f.p, 2))
      const slot = blocks.indexOf(door)
      if (open && slot !== -1) blocks.splice(slot, 1)
      else if (!open && slot === -1) blocks.push(door)
      else continue
      changed = true
    }
    if (changed) indexTerrain(blocks)
  }
}
