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
  leaderAlive: boolean
  leaderFell: boolean
  friendFell: boolean
  /** Seconds the player has held a reticle on this alien. */
  aimed: number
  /** Enough time has passed since it last hid. */
  rested: boolean
  arrived: boolean
  life: number
  shield: number
  shieldBroke: boolean
}

const engage = ({ action, seen, lead, hidden }: Situation): Action => {
  if (seen || (action === 'fight' && lead && hidden < 1.2)) return 'fight'
  return lead ? 'search' : 'guard'
}

// Cowards. They look to the leader for courage and never run while one still stands.
function squeaker(s: Situation): Action {
  // A quiet takedown next to it goes unnoticed. It finds out when it wakes.
  if (s.action === 'sleep') return s.lead ? 'startle' : 'sleep'
  if (s.leaderFell || (s.friendFell && !s.leaderAlive)) return 'flee'
  switch (s.action) {
    case 'flee': {
      return s.held < 3 || (s.held < 7 && !s.arrived) ? 'flee' : 'cower'
    }
    case 'cower': {
      if (s.held < 3.5) return 'cower'
      break
    }
    case 'startle': {
      if (s.held < 0.75) return 'startle'
      return 'cover'
    }
    case 'cover': {
      if (s.held < 1.7) return 'cover'
      break
    }
    case 'guard':
    case 'fight':
    case 'search':
    case 'charge':
  }
  if (s.firstSight) return 'startle'
  if (s.aimed > 0.35 && s.rested) return 'cover'
  // With a leader up front they hold their ground instead of hunting in a pack.
  const next = engage(s)
  return next === 'search' && s.leaderAlive ? 'fight' : next
}

// Proud. Hides only to recharge, then loses its temper once it is badly hurt.
function alpha(s: Situation): Action {
  if (s.life < 0.6 && (s.lead || s.seen)) return 'charge'
  if (s.action === 'startle' && s.held < 0.95) return 'startle'
  if (s.shieldBroke) return 'cover'
  if (s.action === 'cover' && s.held < 9 && s.shield < 0.85) return 'cover'
  if (s.firstSight) return 'startle'
  return engage(s)
}

const minds: Record<AlienKind, (s: Situation) => Action> = { squeaker, alpha }
export const decide = (kind: AlienKind, situation: Situation) => minds[kind](situation)
