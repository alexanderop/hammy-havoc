import * as v from 'valibot'
import { integer, playerName, renameAction, skinIndex } from '../validation.ts'
import { chassis, gridSize, powers, type Race } from './simulation.ts'

const json = v.pipe(v.string(), v.parseJson())
const code = v.pipe(v.string(), v.regex(/^[A-Z0-9]{5}$/))
const car = v.picklist(chassis),
  level = integer(0, 2),
  slot = integer(0, gridSize - 1)
const number = v.pipe(v.number(), v.finite())
const join = v.pipe(
  json,
  v.object({
    protocol: v.literal(1),
    room: v.union([v.literal(''), code]),
    name: playerName,
    skin: skinIndex,
    car,
    level,
  }),
)
const buttons = v.object({
  steer: v.pipe(number, v.minValue(-1), v.maxValue(1)),
  ...v.entriesFromList(['gas', 'brake', 'fire', 'use', 'drift'], v.boolean()),
})
const action = v.pipe(json, v.union([v.literal('start'), renameAction, buttons]))
const participant = v.object({
  id: slot,
  name: playerName,
  car,
  skin: skinIndex,
  bot: v.boolean(),
  used: v.boolean(),
  driftHeld: v.boolean(),
  trick: v.boolean(),
  power: v.picklist(['', ...powers]),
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
