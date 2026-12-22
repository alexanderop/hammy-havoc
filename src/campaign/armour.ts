import { aim, pilotCenterHeight, sub, type Pilot, type Shot } from '../arena.ts'
import { perform } from './alien.ts'
import { slams } from './gestures.ts'

const plasma = new Set<Shot['kind']>(['flux', 'aurora', 'dragon', 'meteor'])
/** Right of this line the gun arm sticks out past the shield. */
const gap = 0.4

// Decide what gets through. Returns the damage left for the body.
export function soak(q: Pilot, shot: Shot, damage: number) {
  const { alien } = q
  if (!alien) return damage
  const from = sub(shot.start, q.p)
  const forward = aim(q.yaw, 0)
  const distance = Math.hypot(from.x, from.z) || 1
  const facing = (from.x * forward.x + from.z * forward.z) / distance
  if (alien.kind === 'crusher') return damage * (facing < -0.1 ? 2 : 0.45)
  // The shield swings wide after a bash. That is the time to shoot.
  const open = alien.action === 'slam' && alien.held > slams.bulwark.blow + 0.15
  if (!alien.plate || facing < 0.2 || open) return damage
  const right = aim(q.yaw + Math.PI / 2, 0)
  const at = sub(shot.end, q.p)
  const side = at.x * right.x + at.z * right.z
  // An accurate shot at the exposed gun hand spins it round and opens the guard.
  const tucked = alien.action === 'brace'
  if (
    !tucked &&
    !shot.extra &&
    shot.kind !== 'melee' &&
    side > gap &&
    at.y < pilotCenterHeight(q) * 1.5
  ) {
    if (!alien.stun) perform(alien, 'stagger')
    alien.stun = Math.max(alien.stun, 0.9)
    return damage
  }
  alien.plateHit = 0
  if (shot.charged) alien.plate = 0
  else alien.plate = Math.max(0, alien.plate - damage * (plasma.has(shot.kind) ? 2.2 : 0.55))
  if (!alien.plate) {
    alien.stun = 1.2
    perform(alien, 'stun')
    shot.crack = true
  }
  return 0
}
