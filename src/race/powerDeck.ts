import { countdown } from '../sim/time.ts'
import type { Race } from './simulation.ts'

// Relative weights for first, 2–3, 4–5, 6–7, eighth and a distant eighth.
// A lead of a few kart lengths shouldn't give the same roll as a whole straight.
export const powers = [
  'Surge',
  'Aegis',
  'Nova',
  'Banana',
  'Skipper',
  'Mine',
  'Vault',
  'Tracker',
  'Bunch',
  'Volley',
  'Bloom',
  'Echo',
  'Ink',
  'Ghost',
  'Chomp',
  'Swarm',
  'Trio',
  'Crown',
  'Fever',
  'Storm',
  'Orbit',
  'Star',
  'Comet',
] as const
export type Power = (typeof powers)[number]
type Card = [string, string, number, number, number, number, number, number]
export const cards: Record<Power, Card> = {
  Surge: ['Turbo burst', '#51ffad', 10, 15, 13, 7, 4, 0],
  Aegis: ['Restore shield', '#59faff', 30, 12, 6, 2, 0, 0],
  Nova: ['Clear hazards', '#ff8af7', 14, 9, 5, 2, 0, 0],
  Banana: ['Drop a peel', '#ffbc38', 26, 10, 3, 0, 0, 0],
  Skipper: ['Bank shot', '#7bff75', 12, 10, 4, 0, 0, 0],
  Mine: ['Timed blast', '#ffab6d', 4, 6, 5, 1, 0, 0],
  Vault: ['Jump & boost', '#f9fff0', 4, 4, 3, 1, 0, 0],
  Tracker: ['Seek next kart', '#ff6f80', 0, 13, 9, 5, 2, 0],
  Bunch: ['Three peels', '#ffdb46', 0, 6, 3, 0, 0, 0],
  Volley: ['Triple bank', '#64ffc1', 0, 5, 5, 1, 0, 0],
  Bloom: ['Flame fan', '#ff884f', 0, 4, 6, 2, 0, 0],
  Echo: ['Return disc', '#91baff', 0, 4, 5, 1, 0, 0],
  Ink: ['Splash ahead', '#cd9aff', 0, 1, 4, 2, 0, 0],
  Ghost: ['Phase & steal', '#e3dcff', 0, 1, 5, 3, 1, 0],
  Chomp: ['Bite & dash', '#91ff61', 0, 0, 5, 6, 3, 0],
  Swarm: ['Three seekers', '#ff799d', 0, 0, 4, 7, 5, 0],
  Trio: ['Three bursts', '#60faff', 0, 0, 8, 11, 12, 6],
  Crown: ['Chase leader', '#5bcaff', 0, 0, 2, 5, 5, 3],
  Fever: ['Turbo chain', '#ffb133', 0, 0, 2, 9, 11, 12],
  Storm: ['Shrink rivals', '#fff376', 0, 0, 0, 3, 5, 5],
  Orbit: ['Eight effects', '#ff95e3', 0, 0, 0, 4, 7, 8],
  Star: ['Invincible boost', '#ffe43a', 0, 0, 3, 14, 22, 24],
  Comet: ['Auto rush', '#65eaff', 0, 0, 0, 7, 18, 42],
}

export const sharedPowers = ['Crown', 'Ink', 'Orbit', 'Storm'] as const
export const sharedDelay = 30
export function sharedPower(name: Power): name is (typeof sharedPowers)[number] {
  return sharedPowers.some((power) => power === name)
}

const attacks = new Set<Power | ''>([
  'Banana',
  'Bunch',
  'Skipper',
  'Volley',
  'Bloom',
  'Tracker',
  'Swarm',
  'Echo',
  'Mine',
  ...sharedPowers,
])
const delayed = new Set<Power>([
  'Trio',
  'Ghost',
  'Chomp',
  'Swarm',
  'Volley',
  'Bunch',
  'Bloom',
  'Mine',
  'Echo',
])

export function drawPower(
  place: number,
  deficit: number,
  roll: number,
  held: Power | '',
  state: Race,
): Power {
  const column = place === 1 ? 2 : place <= 3 ? 3 : place <= 5 ? 4 : place <= 7 ? 5 : 6
  const gap = Math.min(1, Math.max(0, (deficit - 45) / 220))
  const catchUp = place === 1 ? 0 : (gap * (place - 1)) / 7
  const weights = powers.map((name) => {
    if (state.time < 20 && delayed.has(name)) return 0
    if (state.time < 30 && (name === 'Comet' || name === 'Fever')) return 0
    if (
      sharedPower(name) &&
      (countdown(state.readyAt[name], state.time) > 0 ||
        state.drivers.some((p) => p.power === name || p.reserve === name))
    )
      return 0
    // A double can give a weapon and support, never two volleys in succession.
    if (attacks.has(held) && attacks.has(name)) return 0
    if (place < 6 && (name === 'Comet' || name === 'Storm' || name === 'Orbit')) return 0
    if (held === name && cards[name][2] === 0) return 0
    // With most comeback items still locked, don't turn the opening box into a near-guaranteed Star.
    if (state.time < 20 && name === 'Surge' && place >= 6) return 32
    const base = cards[name][column]
    return base + (cards[name][7] - base) * catchUp
  })
  let sum = 0
  for (const weight of weights) sum += weight
  let ticket = roll * sum
  for (const [i, weight] of weights.entries()) {
    ticket -= weight
    if (ticket < 0) return powers[i]
  }
  return 'Surge'
}
