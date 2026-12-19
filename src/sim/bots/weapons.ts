import { handCell, type Input, type Pilot } from '../../arena.ts'
import { dragon, meteor, type Slot } from '../../equipment.ts'
import type { Target } from './perception.ts'
import { tactics } from './tuning.ts'

function score(p: Pilot, slot: Slot, { pilot, distance }: Target) {
  if (!slot.ammo && !slot.reserve) return 0
  switch (slot.kind) {
    case 'rocket': {
      return distance > 7 ? 5 : 0
    }
    case 'aurora': {
      return handCell(p, slot.kind, slot !== p.slots[p.slot]).vent ? 0 : pilot.shield ? 4 : 2
    }
    case 'meteor': {
      return !p.meteor.vent && distance > 7 ? 5 : 0
    }
    case 'dragon': {
      return !p.dragon.vent && distance < dragon.speed * dragon.flight ? 5 : 0
    }
    case 'bloom': {
      return distance < 24 ? 4 : 1
    }
    case 'flux': {
      return distance < 23 && pilot.shield && !handCell(p, slot.kind, slot !== p.slots[p.slot]).vent
        ? 4
        : 1
    }
    case 'sword': {
      return distance < 5 ? 6 : 1
    }
    case 'shotgun': {
      return distance < 8 ? 5 : 1
    }
    case 'sniper': {
      return distance > 13 ? 5 : 2
    }
    case 'pistol': {
      return distance > 19 ? 3 : 2
    }
    case 'arc': {
      return distance > 10 ? 5 : 3
    }
    case 'thorn': {
      return distance < 13 ? 5 : 2
    }
    case 'striker': {
      return distance > 9 ? 4 : 2
    }
    case 'pulse': {
      return 3
    }
  }
}

export function chooseWeapon(p: Pilot, i: Input, target: Target | undefined, follow: number) {
  if (p.swapTime || p.reload) return
  const active = p.slots[p.slot],
    other = p.slots[1 - p.slot]
  if (!active.ammo && !active.reserve) {
    i.swap = !!(other.ammo + other.reserve)
    return
  }
  if (!target) return
  i.swap = score(p, other, target) > score(p, active, target)
  const { distance } = target
  if (active.kind === 'thorn') i.pitch += follow * Math.min(0.25, (14 * distance) / (2 * 45 ** 2))
  if (active.kind === 'meteor') {
    if (distance <= 7) i.fire = false
    else i.pitch += follow * Math.min(0.26, (meteor.gravity * distance) / (2 * meteor.speed ** 2))
  }
  if (active.kind === 'dragon' && distance >= dragon.speed * dragon.flight) i.fire = false
  i.melee = active.kind !== 'sword' && distance < 2.1 && !p.meleeTime
}

// Throw into a held lane. Save the grenade if the opponent is rushing through it.
export function grenadeOpportunity(p: Pilot, target: Target, watching: number) {
  const { distance, pilot } = target
  return (
    watching >= tactics.grenadeDelay &&
    distance > 8 &&
    distance < 17 &&
    !p.throwTime &&
    p.bombs[p.bomb] > 0 &&
    !pilot.jet &&
    Math.hypot(pilot.v.x, pilot.v.z) < 4
  )
}
