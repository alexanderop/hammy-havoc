import type { Pilot } from './arena'
import { onPayload, type Escort } from './escort'
import { leg, rail } from './maps/bloomworks/definition'

export function cartSignal(e: Escort) {
  if (e.delivered) return '#78ffcc'
  if (e.contested || e.grace) return '#ff8869'
  if (e.pushing) return '#67ffe1'
  return '#ffdc54'
}

export function cartStatus(e: Escort, me: Pilot) {
  const attacking = me.team === e.attack
  const on = onPayload(me, rail(e.distance))
  if (e.delivered) return 'Delivered'
  if (e.contested) return on ? 'Contesting' : 'Contested'
  if (e.notice) return 'Checkpoint +60s'
  if (e.pushing) return (on ? 'Pushing' : 'Moving') + ' ×' + e.pushing
  if (e.absent > 5 && e.distance > e.stage * leg) return 'Rolling back'
  if (on && !attacking) return 'Holding'
  return attacking ? 'Push the cart' : 'Stop the cart'
}

export function cartMarker(e: Escort, me: Pilot) {
  if (e.delivered) return 'Delivered'
  if (onPayload(me, rail(e.distance))) return ''
  if (e.contested) return 'Contested'
  if (e.grace) return 'Overtime'
  if (e.attack !== me.team) return e.pushing ? 'Intercept' : 'Defend'
  return e.pushing ? 'Join push' : 'Escort'
}
