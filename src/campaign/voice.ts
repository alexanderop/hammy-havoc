import { tone } from '../audio'
import type { Alien } from './alien'

// Placeholder voices. Pitch and contour carry the mood before any words are read.
export function voice({ kind, action }: Alien, distance: number) {
  const level = 0.1 * Math.max(0, 1 - distance / 40)
  if (level < 0.004) return
  switch (kind) {
    case 'alpha': {
      if (action === 'charge') tone(150, 0.9, 62, level * 2, 'sawtooth')
      else if (action === 'startle') tone(92, 0.75, 190, level * 1.7, 'sawtooth')
      else tone(140, 0.28, 96, level, 'sawtooth')
      break
    }
    case 'bulwark': {
      if (action === 'recover') tone(420, 0.5, 120, level * 1.4, 'square')
      else tone(170, 0.3, 210, level, 'square')
      break
    }
    case 'crusher': {
      if (action === 'charge') tone(58, 1.1, 130, level * 3, 'sawtooth')
      else tone(70, 0.6, 44, level * 2.4, 'sawtooth')
      break
    }
    case 'stalker': {
      // A rising whine for as long as the beam is hunting.
      if (action === 'aim') tone(420, 1.1, 1650, level * 0.8, 'sine')
      else tone(1500, 0.16, 700, level * 0.7, 'sine')
      break
    }
    case 'nibbler': {
      tone(900, 0.09, 1500, level * 0.6, 'square')
      break
    }
    case 'squeaker': {
      if (action === 'martyr') tone(700, 1.3, 2300, level * 1.4, 'triangle')
      else if (action === 'flee') tone(760, 0.75, 1900, level * 1.1, 'triangle')
      else if (action === 'startle') tone(520, 0.2, 1380, level, 'triangle')
      else if (action === 'cower') tone(900, 0.4, 540, level * 0.6, 'triangle')
      else tone(680, 0.16, 920, level * 0.7, 'triangle')
    }
  }
}
