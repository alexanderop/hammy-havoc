import { tone } from '../audio'
import type { Alien } from './alien'

// Placeholder voices. Pitch and contour carry the mood before any words are read.
export function voice({ kind, action }: Alien, distance: number) {
  const level = 0.1 * Math.max(0, 1 - distance / 40)
  if (level < 0.004) return
  if (kind === 'alpha') {
    if (action === 'charge') tone(150, 0.9, 62, level * 2, 'sawtooth')
    else if (action === 'startle') tone(92, 0.75, 190, level * 1.7, 'sawtooth')
    else tone(140, 0.28, 96, level, 'sawtooth')
  } else if (action === 'flee') tone(760, 0.75, 1900, level * 1.1, 'triangle')
  else if (action === 'startle') tone(520, 0.2, 1380, level, 'triangle')
  else if (action === 'cower') tone(900, 0.4, 540, level * 0.6, 'triangle')
  else tone(680, 0.16, 920, level * 0.7, 'triangle')
}
