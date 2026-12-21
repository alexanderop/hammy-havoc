import { stormhold } from './stormhold/definition.ts'
import { frostline } from './frostline/definition.ts'
import { bloomworks } from './bloomworks/definition.ts'
import { modes as allModes, invasionMode, rostersFor } from '../matchRules.ts'
import type { ArenaDefinition } from './definition.ts'
import { skyfall } from './skyfall/definition.ts'
import { ember } from './ember/definition.ts'
import { neon } from './neon/definition.ts'
import { tidebreak } from './tidebreak/definition.ts'
import { sunspire } from './sunspire/definition.ts'
import { heaven } from './heaven/definition.ts'
import { canopy } from './canopy/definition.ts'
import { overdrive } from './overdrive/definition.ts'
import { splash } from './splash/definition.ts'
import { switchyard } from './switchyard/definition.ts'

// Numeric indices are local UI slots. Stable IDs are used in links, files and online rooms.
export const arenas: readonly ArenaDefinition[] = [
  skyfall,
  ember,
  neon,
  tidebreak,
  sunspire,
  switchyard,
  splash,
  heaven,
  canopy,
  overdrive,
  bloomworks,
  frostline,
  stormhold,
]
const slots = new Map<string, number>()
for (const [index, definition] of arenas.entries()) {
  const { id, version, modes } = definition
  if (
    !/^[a-z][a-z0-9-]*$/.test(id) ||
    slots.has(id) ||
    !Number.isSafeInteger(version) ||
    version < 1 ||
    modes.length === 0 ||
    new Set(modes).size !== modes.length ||
    modes.some((mode) => !Number.isInteger(mode) || mode < 0 || mode >= allModes.length) ||
    (modes.includes(invasionMode) && !definition.features.valley)
  )
    throw new Error('Invalid arena registration: ' + id)
  slots.set(id, index)
}
export function arenaDefinition(slot: number) {
  const definition = arenas[slot]
  if (!definition) throw new RangeError('Unregistered map slot: ' + slot)
  return definition
}
export function arenaSlot(id: string) {
  return slots.get(id)
}
export const coast = arenas.indexOf(tidebreak)
export const basin = arenas.indexOf(sunspire)
export const maps = arenas.map((arena) => arena.name)
export function* layouts() {
  for (const [map, definition] of arenas.entries())
    for (const mode of definition.modes)
      for (const players of rostersFor(mode)) yield { map, mode, players }
}
