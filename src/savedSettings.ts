import * as v from 'valibot'
import { flight } from './marigold/mission'
import { missions, rescueId } from './encounters'
import { defaultPlayers } from './roster'
import { integer, playerName, rosterSize, skinIndex } from './validation'

// Storage contains strings. Reject blank, fractional and out-of-range values
// independently so one broken setting cannot reset a valid checkpoint.
const decimal = v.pipe(v.string(), v.regex(/^\d+$/), v.toNumber())
const count = (max: number) => v.fallback(v.pipe(decimal, integer(0, max)), 0)

const settings = {
  nickname: playerName,
  matchPlayers: v.fallback(v.pipe(decimal, rosterSize), defaultPlayers),
  sensitivity: v.fallback(v.pipe(decimal, integer(20, 180)), 85),
  rangerLook: v.fallback(v.pipe(decimal, skinIndex), 0),
  matches: count(1e7),
  wins: count(1e7),
  kos: count(1e8),
  marigoldStage: count(flight),
  marigoldCards: count(7),
  starfallRoom: count(missions[rescueId].stages.length - 1),
  starfallKills: count(100),
  starfallCore: v.fallback(v.optional(v.picklist(['arc', 'guard'])), undefined),
  starfallFlight: v.fallback(v.optional(v.pipe(decimal, integer(0, 2))), undefined),
  flightRings: count(16),
  flightKills: count(3),
  invasionCheckpoint: count(rescueId * 3 - 1),
}

export function saved<K extends keyof typeof settings>(
  key: K,
  storage: Pick<Storage, 'getItem'> = localStorage,
) {
  return v.parse(settings[key], storage.getItem(key))
}
