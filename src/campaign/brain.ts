import type { Action, AlienKind } from './alien.ts'

// Everything a decision may use. Senses come from the alien's own eyes and ears,
// so a player who breaks contact can fool it.
export type Situation = {
  action: Action
  held: number
  seen: boolean
  /** Has a remembered or reported position to investigate. */
  lead: boolean
  /** Seconds since the target was last visible. */
  hidden: number
  firstSight: boolean
  /** Has the player in view but has not worked out what it is looking at yet. */
  noticing: boolean
  leaderAlive: boolean
  leaderFell: boolean
  friendFell: boolean
  /** Seconds the player has held a reticle on this alien. */
  aimed: number
  /** Enough time has passed since it last hid. */
  rested: boolean
  /** The player is inside its personal space. */
  near: boolean
  /** Enough of the squad is already hiding. Someone has to keep fighting. */
  crowded: boolean
  /** 0 to 1. Spreads out reactions so a squad never moves as one. */
  nerve: number
  /** Answers a broken shield with a roar before taking cover. */
  proud: boolean
  /** A grenade would help and the squad has one to spare. */
  lob: boolean
  arrived: boolean
  life: number
  shield: number
  shieldBroke: boolean
}

// Losing sight of the player starts a sequence of its own: pin the last known
// position, then move to look for a better angle.
const engage = ({ action, held, seen, lead, hidden }: Situation, pin: number): Action => {
  // Someone strafing past a pillar is not hiding. Commit to each step for a moment.
  if (action === 'suppress' && held < 0.6) return 'suppress'
  if (seen || (action === 'fight' && lead && hidden < 0.35)) return 'fight'
  if (!lead) return 'guard'
  return hidden < pin && (action === 'fight' || action === 'suppress') ? 'suppress' : 'search'
}

// Cowards. They look to the leader for courage and never run while one still stands.
function squeaker(s: Situation): Action {
  if (s.noticing) return s.action
  // A quiet takedown next to it goes unnoticed. It finds out when it wakes.
  if (s.action === 'sleep') return s.lead ? 'startle' : 'sleep'
  if (s.leaderFell || (s.friendFell && !s.leaderAlive)) return 'flee'
  switch (s.action) {
    case 'flee': {
      return s.held < 2.6 || (s.held < 7 && !s.arrived) ? 'flee' : 'cower'
    }
    case 'cower': {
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
      if (s.held < 0.9 + s.nerve * 1.3) return 'cover'
      break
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

const minds: Record<AlienKind, (s: Situation) => Action> = { squeaker, alpha }
export const decide = (kind: AlienKind, situation: Situation) => minds[kind](situation)
