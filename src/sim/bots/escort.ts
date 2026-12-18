import type { Input } from '../../arena.ts'
import { rail } from '../../maps/bloomworks/definition.ts'
import { gap, toward, type Routes } from './routes.ts'
import type { Situation } from './perception.ts'

export function escort({ state: s, pilot: p, dt, visible }: Situation, i: Input, routes: Routes) {
  const e = s.escort!
  const attack = e.attack === p.team
  const cart = rail(e.distance)
  const k = p.kit!
  const squad = s.players.filter((q) => q.team === p.team && !q.dead)
  const tank = squad.find((q) => q.kit?.role === 'Tank')
  const friends = squad.filter((q) => q !== p && gap(q.p, p.p) < 11)
  const danger = visible && visible.distance < 16
  const critical = squad.some((q) => gap(q.p, p.p) < 11 && q.shield + q.life < 85)
  const near = gap(cart, p.p) < 9
  const hold = !attack && e.best < 10 && s.time > 12
  const anchor = hold ? rail(14) : cart
  // Always leave a rider. The other damage pilot can take a side angle,
  // and the back line only moves into the ring when it needs to save the run.
  const last = !squad.some((q) => q !== p && gap(q.p, cart) < 4 && q.p.y < 3)
  const rescue = last && (s.time < 8 || !tank || gap(tank.p, cart) > 10)
  const forward = attack ? -1 : 1
  const side = (p.id >> 1) % 2 ? -1 : 1
  let x = 0,
    z = 0
  if (k.role === 'Tank') {
    z = hold ? 0 : 2.45
  } else if (k.role === 'Support') {
    x = side * 1.4
    z = attack || rescue ? -2.7 : -6.5
  } else {
    const flank = !rescue && (attack ? squad.some((q) => q.kit?.role === 'Support') : !!tank)
    const wing = squad.find((q) => q.kit?.role === 'Damage') === p ? 1 : -1
    x = wing * (flank ? 6.4 : 2.5) + Math.sin(e.elapsed * 2 + p.id) * 1.15
    z = flank ? (attack ? 2 : -2) : 0
  }
  // A returning Tank has to walk around the tram to take the lead.
  if (
    k.role === 'Tank' &&
    !hold &&
    near &&
    (p.p.z - cart.z) * forward < 0 &&
    Math.abs(p.p.x - cart.x) < 2.2
  ) {
    x = Math.sign(p.p.x - cart.x || side) * 2.9
    z = 0
  }
  const goal = { ...anchor, x: anchor.x + x, z: anchor.z + forward * z }
  const dest = routes.waypoint(p, goal, dt) ?? goal
  const delta = toward(p.p, dest) - i.yaw
  const step = Math.min(1, gap(p.p, goal) * 0.9)
  i.forward = Math.cos(delta) * step
  i.right = Math.sin(delta) * step
  i.fly = false
  i.dash =
    k.role === 'Tank'
      ? !k.cooldown && !!visible && visible.distance < 5 && near
      : k.role === 'Support'
        ? !k.cooldown && critical && friends.length > 0 && !k.ultimate
        : !p.dash && !near && gap(p.p, dest) > 12 && !danger
  i.ultimate =
    k.charge === 100 &&
    (k.role === 'Support'
      ? critical && friends.length > 0
      : k.role === 'Tank'
        ? near && !!danger && k.energy < 45
        : !!danger && i.fire)
  return i
}
