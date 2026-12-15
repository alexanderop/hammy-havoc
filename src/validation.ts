import * as v from 'valibot'
import { lookCount, maps, modes } from './catalog.ts'
import { minPlayers, maxPlayers } from './roster.ts'

export const integer = (min: number, max: number) =>
  v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max))

export const rosterSize = integer(minPlayers, maxPlayers)
export const mapIndex = integer(0, maps.length - 1)
export const modeIndex = integer(0, modes.length - 1)
export const skinIndex = integer(0, lookCount - 1)
export const playerName = v.fallback(
  v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty(),
    v.transform((name) => name.slice(0, 14)),
  ),
  'Hammy',
)
