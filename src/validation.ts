import { cleanName, nameLimit } from './names.ts'
import * as v from 'valibot'
import { lookCount, modes } from './catalog.ts'
import { minPlayers, maxPlayers } from './roster.ts'

export const integer = (min: number, max: number) =>
  v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max))

export const rosterSize = integer(minPlayers, maxPlayers)
export const modeIndex = integer(0, modes.length - 1)
export const skinIndex = integer(0, lookCount - 1)
export const playerName = v.fallback(
  v.pipe(v.string(), v.transform(cleanName), v.nonEmpty()),
  'Hammy',
)
export const renameAction = v.strictObject({
  rename: v.pipe(v.string(), v.maxLength(nameLimit), v.transform(cleanName), v.nonEmpty()),
})
