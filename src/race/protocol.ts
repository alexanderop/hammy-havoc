import * as v from 'valibot'
import { integer, playerName, renameAction, skinIndex } from '../validation.ts'
import { powers } from './powerDeck.ts'
import { cometTime, maxOrbs, orbKinds } from './racePowers.ts'
import { coins } from './course.ts'
import {
  chassis,
  coinKickTime,
  coinLimit,
  coinRespawnTicks,
  fluxTime,
  gridSize,
  headingLimit,
  hopTime,
  maxPeels,
  peelLife,
  rollTime,
  starTime,
  type Race,
} from './simulation.ts'

export const raceProtocol = 5
const json = v.pipe(v.string(), v.parseJson())
const code = v.pipe(v.string(), v.regex(/^[A-Z0-9]{5}$/))
const car = v.picklist(chassis),
  level = integer(0, 2),
  slot = integer(0, gridSize - 1)
const number = v.pipe(v.number(), v.finite())
const join = v.pipe(
  json,
  v.object({
    protocol: v.literal(raceProtocol),
    room: v.union([v.literal(''), code]),
    name: playerName,
    skin: skinIndex,
    car,
    level,
  }),
)
const buttons = v.strictObject({
  steer: v.pipe(number, v.minValue(-1), v.maxValue(1)),
  ...v.entriesFromList(['gas', 'brake', 'fire', 'use', 'drift'], v.boolean()),
})
const action = v.pipe(json, v.union([v.literal('start'), renameAction, buttons]))
const item = v.picklist(['', ...powers])
const participant = v.object({
  id: slot,
  name: playerName,
  car,
  skin: skinIndex,
  bot: v.boolean(),
  used: v.boolean(),
  driftHeld: v.boolean(),
  trick: v.boolean(),
  gliding: v.boolean(),
  trickSide: integer(-1, 1),
  flux: v.pipe(number, v.minValue(0), v.maxValue(fluxTime)),
  hop: v.pipe(number, v.minValue(0), v.maxValue(hopTime)),
  heading: v.pipe(number, v.minValue(-headingLimit), v.maxValue(headingLimit)),
  coins: integer(0, coinLimit),
  coinKick: v.pipe(number, v.minValue(0), v.maxValue(coinKickTime)),
  power: item,
  reserve: item,
  doubleRoll: v.boolean(),
  roll: v.pipe(number, v.minValue(0), v.maxValue(rollTime)),
  star: v.pipe(number, v.minValue(0), v.maxValue(starTime)),
  comet: v.pipe(number, v.minValue(0), v.maxValue(cometTime)),
  ...v.entriesFromList(
    ['ink', 'shock', 'ghost', 'chomp', 'trio', 'fever', 'orbit'],
    v.pipe(number, v.minValue(0), v.maxValue(5.6)),
  ),
  notice: v.string(),
  lapTimes: v.array(number),
  ...v.entriesFromList(
    [
      'd',
      'x',
      'speed',
      'side',
      'steer',
      'drift',
      'charge',
      'boost',
      'air',
      'vy',
      'stun',
      'fall',
      'shield',
      'safe',
      'bubble',
      'hit',
      'heat',
      'cool',
      'vent',
      'flash',
      'wave',
      'show',
      'kos',
      'hits',
      'finish',
      'lastLap',
      'draft',
      'launch',
    ],
    number,
  ),
})
const bolt = v.object({
  owner: slot,
  ...v.entriesFromList(['d', 'x', 'h', 'vx', 'vy', 'life'], number),
})
const peel = v.strictObject({
  owner: slot,
  d: number,
  x: number,
  life: v.pipe(number, v.minValue(0), v.maxValue(peelLife)),
})
const orb = v.strictObject({
  owner: slot,
  target: integer(-1, gridSize - 1),
  kind: v.picklist(orbKinds),
  age: v.pipe(number, v.minValue(0), v.maxValue(12)),
  ...v.entriesFromList(['d', 'x', 'side'], number),
})
const orbs = v.pipe(
  v.array(orb),
  v.maxLength(maxOrbs),
  v.check((list) =>
    list.every((o) => o.target >= 0 || (o.kind !== 'Crown' && o.kind !== 'Tracker')),
  ),
)
const peels = v.pipe(v.array(peel), v.maxLength(maxPeels))
const coinTimers = v.pipe(v.array(integer(0, coinRespawnTicks)), v.length(coins.length))
const drivers = v.pipe(
  v.array(participant),
  v.check((drivers) => drivers.length === gridSize && drivers.every((p, i) => p.id === i)),
)
const snapshot = v.pipe(
  json,
  v.object({
    room: code,
    id: slot,
    host: slot,
    started: v.boolean(),
    state: v.object({
      level,
      time: number,
      drivers,
      bolts: v.array(bolt),
      peels,
      orbs,
      coinTimers,
    }),
  }),
)
export type Frame = { room: string; id: number; host: number; started: boolean; state: Race }
export const parseJoin = (text: string) => v.parse(join, text)
export const parseAction = (text: string) => v.parse(action, text)
export function parseFrame(data: unknown): Frame | undefined {
  const result = v.safeParse(snapshot, data, { abortEarly: true })
  return result.success ? result.output : undefined
}
