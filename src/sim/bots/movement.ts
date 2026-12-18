import {
  add,
  aim,
  len,
  pt,
  sub,
  trace,
  type Block,
  type Input,
  type Pilot,
  type Point,
  type State,
} from '../../arena.ts'
import { floorHeight } from '../../basinLayout.ts'
import { gear } from '../../equipment.ts'
import { rangerFit } from '../../rangerFit.ts'
import { shieldLimit } from '../../vitals.ts'
import type { Situation } from './perception.ts'
import { tactics } from './tuning.ts'

// Check a few reachable landing spots when a shield breaks. Prefer cover
// from the visible opponent, then the spot with the most separation.
function dodge(state: State, blocks: Block[], p: Pilot, foe: Point, i: Input) {
  const origin = add(p.p, pt(0, 0.64))
  const enemyEye = add(foe, pt(0, rangerFit.camera))
  let best = -Infinity
  for (const angle of [2.2, -2.2, 1.4, -1.4, Math.PI, 0.7, -0.7]) {
    const direction = aim(i.yaw + angle, 0)
    const distance = trace(origin, direction, blocks, 6, 0.53)
    const landing = add(p.p, direction, distance)
    if (
      distance < 2 ||
      Math.abs(landing.x) > state.radius - 0.55 ||
      Math.abs(landing.z) > state.depth - 0.55
    )
      continue
    const line = sub(add(landing, pt(0, rangerFit.camera)), enemyEye)
    const gap = len(line)
    if (gap < 1) continue
    const covered = trace(enemyEye, add(pt(), line, 1 / gap), blocks, gap) < gap
    const score = gap + (covered ? 15 : 0)
    if (score <= best) continue
    best = score
    i.forward = Math.cos(angle)
    i.right = Math.sin(angle)
    i.fly = false
    i.dash = true
  }
}

export function moveOnFoot(
  { state: s, blocks, pilot: p, visible, target }: Situation,
  i: Input,
  capture: boolean,
  strafe: number,
  lift: boolean,
) {
  if (capture) {
    const angle = Math.atan2(-p.p.x, p.p.z) - i.yaw
    i.forward = Math.cos(angle) * 0.85
    i.right = Math.sin(angle) * 0.85
  } else if (p.broken && visible && !p.dash) {
    dodge(s, blocks, p, visible.pilot.p, i)
    if (i.dash) return
  } else if (!visible && p.shield < shieldLimit(p) * 0.5 && !p.jet && p.v.y === 0) {
    const active = p.slots[p.slot]
    i.reload = active.ammo < gear[active.kind].size
    return
  } else if (target) {
    i.forward = target.distance > tactics.far ? 0.76 : target.distance < tactics.near ? -0.6 : 0.05
    i.right = strafe
    i.fly = lift
    return
  } else i.forward = 0.76

  const travel = add(pt(), aim(i.yaw, 0), i.forward)
  const path = add(travel, aim(i.yaw + Math.PI / 2, 0), i.right)
  const look = add(p.p, path, 3)
  const rise = Math.max(0, floorHeight(blocks, look.x, look.z) - p.p.y)
  i.fly = trace(add(p.p, pt(0, 0.35 + rise)), path, blocks, 3, 0.28) < 3
}
