import { ship, beam, length } from './shipLayout.ts'
import { basinDepth } from './basinLayout.ts'
import { basin } from './catalog.ts'
// The host fixes the roster for the entire round. Humans replace bots in those
// slots, so a connection change never moves cover or changes the play area.
export const minPlayers = 2
export const maxPlayers = 8
export const defaultPlayers = 4

export function playerCount(value: unknown) {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= minPlayers &&
    value <= maxPlayers
    ? value
    : defaultPlayers
}

export function arenaRadius(players: number, map?: number) {
  if (map === ship) return beam
  if (map === basin) return 76 + players * 5
  // More room per additional player in small matches, then a steadier increase.
  return players <= 4 ? 18 + 6 * players : 42 + 4 * (players - 4)
}
export function arenaDepth(radius: number, map: number) {
  if (map === ship) return length
  return map === basin ? basinDepth(radius) : radius
}
