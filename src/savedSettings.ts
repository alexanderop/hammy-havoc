import { profiles } from './graphics'
import * as v from 'valibot'
import { defaultPlayers } from './roster'
import { integer, playerName, rosterSize, skinIndex } from './validation'

// Storage contains strings. Reject blank, fractional and out-of-range values
// independently so one broken setting cannot reset other preferences.
const decimal = v.pipe(v.string(), v.regex(/^\d+$/), v.toNumber())
const count = (max: number) => v.fallback(v.pipe(decimal, integer(0, max)), 0)

const settings = {
  arenaGraphics: v.fallback(v.picklist(profiles), 'Balanced'),
  arenaReplay: v.fallback(v.picklist(['on', 'off']), 'off'),
  nickname: playerName,
  teams: count(1e7),
  fiestas: count(1e7),
  flags: count(1e8),
  streak: count(1e7),
  matchPlayers: v.fallback(v.pipe(decimal, rosterSize), defaultPlayers),
  sensitivity: v.fallback(v.pipe(decimal, integer(20, 180)), 85),
  rangerLook: v.fallback(v.pipe(decimal, skinIndex), 0),
  matches: count(1e7),
  wins: count(1e7),
  kos: count(1e8),
  /** Missions finished on this device, as a list of IDs. */
  missions: v.fallback(
    v.pipe(
      v.nullable(v.string(), ''),
      v.transform((text) => text.split(',').filter((id) => /^[a-z][a-z0-9-]*$/.test(id))),
    ),
    [],
  ),
}

export function saved<K extends keyof typeof settings>(
  key: K,
  storage: Pick<Storage, 'getItem'> = localStorage,
) {
  return v.parse(
    settings[key],
    storage.getItem(['teams', 'fiestas', 'flags', 'streak'].includes(key) ? 'style.' + key : key),
  )
}
