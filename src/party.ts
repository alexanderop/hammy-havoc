import * as v from 'valibot'
import { maps } from './maps/registry.ts'
import { integer, modeIndex, rosterSize, skinIndex } from './validation.ts'
import { maxPlayers } from './matchRules.ts'

const slot = integer(0, maxPlayers - 1)
const map = integer(0, maps.length - 1)
const member = v.object({
  id: slot,
  name: v.pipe(v.string(), v.maxLength(14)),
  skin: v.optional(skinIndex, 0),
  ready: v.boolean(),
  vote: map,
})
const lobby = v.object({
  kind: v.literal('party'),
  countdown: integer(0, 3),
  members: v.pipe(v.array(member), v.maxLength(maxPlayers)),
  mode: modeIndex,
  players: rosterSize,
  map,
})
const seat = v.object({
  kind: v.literal('seat'),
  ticket: v.pipe(v.string(), v.regex(/^[a-f0-9]{48}$/)),
  room: v.pipe(v.string(), v.regex(/^[A-Z0-9]{5}$/)),
  id: slot,
  round: integer(1, 1_000_000),
})
const notice = v.pipe(v.string(), v.parseJson(), v.variant('kind', [seat, lobby]))
const action = v.pipe(v.string(), v.parseJson(), v.strictObject({ ready: v.boolean(), vote: map }))
export type Party = v.InferOutput<typeof lobby>
export type Seat = v.InferOutput<typeof seat>
export type Ballot = v.InferOutput<typeof action>
export function partyMessage(data: string) {
  return v.parse(notice, data.slice(1))
}
export function readBallot(data: string) {
  return v.parse(action, data.slice(1))
}
export function sendNotice(message: Party | Seat | Ballot) {
  return '!' + JSON.stringify(message)
}
