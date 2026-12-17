import * as v from 'valibot'
import { integer, playerName, renameAction, skinIndex } from '../validation.ts'
import { characters } from './characters.ts'
import { powers } from './powerDeck.ts'
import { cometTime, maxOrbs, orbKinds } from './racePowers.ts'
import { course, knownTrack, tracks } from './tracks/registry.ts'
import { chatAction, history, lockAction, voteAction, seat, resumeTicket } from '../lobby.ts'
import { goldenPaw, raceEvents } from './grandPrix.ts'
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

export const raceProtocol = 8
export const catalogue = tracks.map((t) => t.id + '/' + t.fingerprint).join(',')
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
    ticket: v.exactOptional(resumeTicket),
    catalogue: v.literal(catalogue),
    event: v.pipe(
      v.string(),
      v.check((id) => knownTrack(id) || id === goldenPaw.id),
    ),
    room: v.union([v.literal(''), code]),
    name: playerName,
    skin: skinIndex,
    character: v.picklist(characters),
    car,
    level,
  }),
)
const buttons = v.strictObject({
  steer: v.pipe(number, v.minValue(-1), v.maxValue(1)),
  ...v.entriesFromList(['gas', 'brake', 'fire', 'use', 'drift'], v.boolean()),
})
const action = v.pipe(
  json,
  v.union([
    v.literal('next'),
    voteAction(raceEvents.length),
    chatAction,
    lockAction,
    renameAction,
    buttons,
  ]),
)
const lobbyMember = v.object({
  id: slot,
  name: playerName,
  skin: skinIndex,
  car,
  character: v.picklist(characters),
  vote: integer(0, raceEvents.length - 1),
  ready: v.boolean(),
})
const lobby = v.pipe(
  v.object({
    kind: v.literal('raceLobby'),
    reserved: integer(0, gridSize - 1),
    room: code,
    id: slot,
    level,
    locked: v.boolean(),
    rematch: v.boolean(),
    countdown: integer(0, 3),
    history,
    members: v.pipe(v.array(lobbyMember), v.maxLength(gridSize)),
  }),
  v.check(
    ({ id, members, reserved }) =>
      reserved + members.length <= gridSize &&
      members.some((m) => m.id === id) &&
      new Set(members.map((m) => m.id)).size === members.length,
  ),
)
export type RaceLobby = v.InferOutput<typeof lobby>
const notice = v.pipe(json, v.variant('kind', [seat, lobby]))
export function parseRaceNotice(text: string) {
  return v.parse(notice, text)
}
const item = v.picklist(['', ...powers])
const participant = v.object({
  id: slot,
  name: playerName,
  car,
  skin: skinIndex,
  character: v.picklist(characters),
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
const coinTimers = v.array(integer(0, coinRespawnTicks))
const drivers = v.pipe(
  v.array(participant),
  v.check((drivers) => drivers.length === gridSize && drivers.every((p, i) => p.id === i)),
)
const scores = v.pipe(
  v.array(integer(0, goldenPaw.points[0] * goldenPaw.tracks.length)),
  v.length(gridSize),
)
const cupState = v.nullable(
  v.object({
    round: integer(0, goldenPaw.tracks.length - 1),
    points: scores,
    awarded: v.boolean(),
  }),
)
const snapshot = v.pipe(
  json,
  v.object({
    room: code,
    id: slot,
    host: slot,
    started: v.boolean(),
    state: v.object({
      track: v.string(),
      fingerprint: v.string(),
      cup: cupState,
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
  if (!result.success) return
  const { state } = result.output
  if (!knownTrack(state.track)) return
  const track = course(state.track)
  if (state.fingerprint !== track.fingerprint || state.coinTimers.length !== track.coins.length)
    return
  if (state.cup && goldenPaw.tracks[state.cup.round] !== track.id) return
  return result.output
}
