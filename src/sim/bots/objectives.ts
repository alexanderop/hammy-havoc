import { add, pt, type Input } from '../../arena.ts'
import { allied, carried } from '../../flags.ts'
import { rangerFit } from '../../rangerFit.ts'
import { openPath } from '../field.ts'
import { hookTarget } from '../grapple.ts'
import type { Situation } from './perception.ts'
import { gap, toward } from './routes.ts'

export function playObjective({ state, pilot: p, blocks, visible }: Situation, i: Input) {
  if (carried(state, p)) {
    if (p.shield || !visible || visible.distance > 10 || visible.distance < 2.1) return
    const home = state.ctf?.flags[p.team].home
    const mate = state.players.find((q) => {
      const distance = gap(p.p, q.p)
      return (
        q !== p &&
        allied(p, q) &&
        !q.dead &&
        q.ride < 0 &&
        q.shield > 20 &&
        distance > 3 &&
        distance < 8 &&
        Math.abs(p.p.y - q.p.y) < 1 &&
        gap(q.p, visible.pilot.p) > visible.distance &&
        (!home || gap(q.p, home) < gap(p.p, home)) &&
        openPath(add(p.p, pt(0, 1.55)), add(q.p, pt(0, 1.55)), blocks)
      )
    })
    if (!mate) return
    i.yaw = toward(p.p, mate.p)
    i.pitch = 0
    i.drop = true
    i.take = i.dash = i.fly = false
    return
  }
  if (
    !state.ctf ||
    p.hookCooldown ||
    p.grapple ||
    p.throwTime ||
    i.take ||
    i.grenade ||
    (visible && visible.distance < 6)
  )
    return
  for (const [index, flag] of state.ctf.flags.entries()) {
    if (!flag.dropped) continue
    const distance = gap(p.p, flag.p)
    if (distance < 3 || distance > 18) continue
    const yaw = toward(p.p, flag.p)
    const pitch = Math.atan2(flag.p.y + 0.65 - p.p.y - rangerFit.camera, distance)
    const target = hookTarget({ ...p, first: true, yaw, pitch }, state, blocks)
    if (target?.kind !== 'flag' || target.index !== index) continue
    i.yaw = yaw
    i.pitch = pitch
    i.first = i.grapple = true
    i.fire = i.melee = i.fly = i.dash = false
    return
  }
}
