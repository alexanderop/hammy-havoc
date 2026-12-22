import type { Action, AlienKind } from './alien.ts'
import { slams } from './gestures.ts'

// Everything a decision may use. Senses come from the alien's own eyes and ears,
// so a player who breaks contact can fool it.
export type Situation = {
  action: Action
  held: number
  seen: boolean
  /** Has a remembered or reported position to investigate. */
  lead: boolean
  distance: number
  /** Seconds since the target was last visible. */
  hidden: number
  firstSight: boolean
  /** Has the player in view but has not worked out what it is looking at yet. */
  noticing: boolean
  leaderAlive: boolean
  leaderFell: boolean
  friendFell: boolean
  /** The shield it was sheltering behind has just broken. */
  exposed: boolean
  /** Took damage within the last moment. */
  hurt: boolean
  /** Seconds the player has held a reticle on this alien. */
  aimed: number
  /** Enough time has passed since it last hid or charged. */
  rested: boolean
  /** The player is inside its personal space. */
  near: boolean
  /** Enough of the squad is already hiding. Someone has to keep fighting. */
  crowded: boolean
  /** A friend is still getting ready to leave cover. Go together. */
  waiting: boolean
  /** Times it has leaned out since it last fought in the open. */
  peeks: number
  /** Falling back. Hold ground instead of going looking. */
  defensive: boolean
  /** Nothing left to lose. */
  desperate: boolean
  /** 0 to 1. Spreads out reactions so a squad never moves as one. */
  nerve: number
  /** Answers a broken shield with a roar before taking cover. */
  proud: boolean
  /** A grenade would help and the squad has one to spare. */
  lob: boolean
  arrived: boolean
  /** Has just used up its big attack. */
  spent: boolean
  stunned: boolean
  enraged: boolean
  life: number
  shield: number
  shieldBroke: boolean
  plate: number
  /** The carried shield is taking fire right now and will not last. */
  pressed: boolean
  /** A partner has already committed to a big attack. Wait for it to finish. */
  yielding: boolean
  /** Has never held a weapon in anger and is not about to start. */
  meek: boolean
}

// Losing sight of the player starts a sequence of its own: pin the last known
// position, then move to look for a better angle.
const engage = (
  { action, held, seen, lead, hidden, defensive }: Situation,
  pin: number,
): Action => {
  // Someone strafing past a pillar is not hiding. Commit to each step for a moment.
  if (action === 'suppress' && held < 0.6) return 'suppress'
  if (seen || (action === 'fight' && lead && hidden < 0.35)) return 'fight'
  if (!lead) return 'guard'
  if (hidden < pin && (action === 'fight' || action === 'suppress')) return 'suppress'
  return defensive ? 'fight' : 'search'
}

// Cowards. They look to the leader for courage and never run while one still stands.
function squeaker(s: Situation): Action {
  // Once the fuse is lit there is no changing its mind.
  if (s.action === 'martyr') return 'martyr'
  if (s.noticing) return s.action
  // A quiet takedown next to it goes unnoticed. It finds out when it wakes.
  if (s.action === 'sleep') return s.lead ? 'startle' : 'sleep'
  if (s.leaderFell || (s.friendFell && !s.leaderAlive)) return 'flee'
  if (s.exposed) return 'startle'
  switch (s.action) {
    case 'flee': {
      return s.held < 2.6 || (s.held < 7 && !s.arrived) ? 'flee' : 'cower'
    }
    case 'cower': {
      if (s.desperate && s.lead && s.held > 1) return 'martyr'
      if (s.near && s.held > 0.7) return 'flee'
      if (s.held < 2.5 + s.nerve * 2.5) return 'cower'
      break
    }
    case 'startle': {
      if (s.held < 0.4 + s.nerve * 0.6) return 'startle'
      if (s.nerve > 0.45 && !s.crowded) return 'cover'
      break
    }
    case 'cover': {
      if (s.held < 0.8 + s.nerve || (s.waiting && s.held < 3)) return 'cover'
      if (s.peeks < 2 && s.lead) return 'peek'
      break
    }
    case 'peek': {
      // Duck back the moment it stings.
      if (s.hurt || s.held > 1.7) return s.peeks < 2 ? 'cover' : 'fight'
      return 'peek'
    }
    case 'throw': {
      if (s.held < 0.85) return 'throw'
      break
    }
    case 'guard':
    case 'fight':
    case 'suppress':
    case 'taunt':
    case 'search':
    case 'charge':
    case 'recover':
    case 'aim':
    case 'leap':
    case 'swarm':
    case 'slam':
    case 'brace':
  }
  if (s.firstSight) return 'startle'
  if (s.near && s.rested) return 'cover'
  if (s.aimed > 0.3 + s.nerve * 0.4 && s.rested && !s.crowded) return 'cover'
  if (s.lob) return 'throw'
  // With a leader up front they reposition instead of hunting in a pack.
  const next = engage(s, 1.2 + s.nerve * 1.6)
  return next === 'search' && s.leaderAlive ? 'fight' : next
}

// Proud. Hides only to recharge, then loses its temper once it is badly hurt.
function alpha(s: Situation): Action {
  if (s.noticing) return s.action
  if (s.life < 0.6 && (s.lead || s.seen)) return 'charge'
  if (s.action === 'startle' && s.held < 0.95) return 'startle'
  if (s.shieldBroke) return s.proud ? 'taunt' : 'cover'
  if (s.action === 'taunt') return s.held < 0.7 ? 'taunt' : 'cover'
  if (s.action === 'cover' && s.held < 9 && s.shield < 0.85) return 'cover'
  if (s.action === 'throw' && s.held < 0.85) return 'throw'
  if (s.firstSight) return 'startle'
  if (s.lob) return 'throw'
  return engage(s, 1.3)
}

// Patient. Walks its shield forward and never turns its back while it holds.
function bulwark(s: Situation): Action {
  if (s.stunned) return 'recover'
  if (s.noticing) return s.action
  if (s.action === 'slam' && s.held < slams.bulwark.time) return 'slam'
  if (s.plate <= 0 && !s.near && s.lead) return 'cover'
  if (s.action === 'startle' && s.held < 0.9) return 'startle'
  if (s.firstSight) return 'startle'
  const bracing = s.action === 'brace'
  if (s.plate > 0 && s.seen && s.distance < 3.6 && (s.rested || bracing)) return 'slam'
  if (bracing && s.held < 1 + s.nerve * 0.8) return 'brace'
  if (s.pressed && s.rested) return 'brace'
  return engage(s, 2)
}

// Slow and certain. Shells from afar, then commits to a charge it cannot steer.
function crusher(s: Situation): Action {
  if (s.stunned) return 'recover'
  if (s.noticing) return s.action
  if (s.action === 'startle' && s.held < 1) return 'startle'
  if (s.firstSight) return 'startle'
  if (s.action === 'charge' && s.held < 3 && s.lead) return 'charge'
  if (s.action === 'slam' && s.held < slams.crusher.time) return 'slam'
  if (s.seen && s.rested && !s.yielding) {
    if (s.distance < 5.4) return 'slam'
    if (s.distance < (s.enraged ? 16 : 9)) return 'charge'
  }
  return engage(s, 1.6)
}

// Never holds a perch for more than one shot, and never lets anyone close.
function stalker(s: Situation): Action {
  if (s.action === 'leap' && !s.arrived) return 'leap'
  // Someone at its feet is an emergency, whether it has caught its breath or not.
  if (s.spent || (s.near && (s.rested || (s.distance < 4.5 && s.held > 0.35)))) return 'leap'
  // A target that ducks for an instant has not got away.
  if (s.seen || (s.action === 'aim' && s.lead && s.hidden < 0.4))
    return s.action === 'aim' && s.held > 1.45 ? 'fight' : 'aim'
  if (s.lead && s.rested && s.hidden > 2 + s.nerve * 2) return 'leap'
  return 'guard'
}

// All appetite.
function nibbler(s: Situation): Action {
  if (s.action === 'sleep') return s.lead ? 'startle' : 'sleep'
  if (s.action === 'startle' && s.held < 0.25 + s.nerve * 0.6) return 'startle'
  if (s.action === 'leap' && s.held < 0.6) return 'leap'
  if (s.seen && s.rested && s.distance < 3.6) return 'leap'
  return s.lead ? 'swarm' : 'guard'
}

// Nobody is home. It hears, turns and runs until something stops it.
function infected(s: Situation): Action {
  if (s.action === 'sleep') return s.lead ? 'startle' : 'sleep'
  if (s.action === 'startle' && s.held < 0.5 + s.nerve * 0.5) return 'startle'
  if (s.firstSight && s.action !== 'swarm') return 'startle'
  return s.lead ? 'swarm' : 'guard'
}

const minds: Record<AlienKind, (s: Situation) => Action> = {
  squeaker,
  alpha,
  bulwark,
  crusher,
  stalker,
  nibbler,
  infected,
}
// Shaking in a corner is a full-time job. Only a shot or a face right in front of it moves it.
function meek(s: Situation): Action {
  if (s.action === 'flee' && s.held < 2.6) return 'flee'
  return s.hurt || s.leaderFell ? 'flee' : 'cower'
}
export const decide = (kind: AlienKind, situation: Situation) =>
  situation.meek ? meek(situation) : minds[kind](situation)
