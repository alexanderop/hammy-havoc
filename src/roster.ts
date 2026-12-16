import { squareRadius } from './maps/definition.ts'
import { arenaDefinition } from './maps/registry.ts'
import { minPlayers, maxPlayers, defaultPlayers } from './matchRules.ts'
export { minPlayers, maxPlayers, defaultPlayers } from './matchRules.ts'

export function playerCount(value: unknown) {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= minPlayers &&
    value <= maxPlayers
    ? value
    : defaultPlayers
}

export function arenaRadius(players: number, map?: number) {
  return map === undefined ? squareRadius(players) : arenaDefinition(map).radius(players)
}
export function arenaDepth(radius: number, map: number) {
  return arenaDefinition(map).depth(radius)
}
