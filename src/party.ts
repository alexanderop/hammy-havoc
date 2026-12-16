import { ruleSchema } from './customRules.ts'
import * as v from 'valibot'
import { maps } from './maps/registry.ts'
import { integer, modeIndex, rosterSize, skinIndex, renameAction } from './validation.ts'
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
export const chatLimit = 160
export const historyLimit = 20
const text = v.pipe(v.string(), v.maxLength(chatLimit), v.trim(), v.nonEmpty())
const entry = v.object({
  index: integer(1, 1_000_000),
  name: v.pipe(v.string(), v.maxLength(14)),
  kind: v.picklist(['joined', 'left', 'chat']),
  text: v.optional(text),
})
const lobby = v.object({
  kind: v.literal('party'),
  countdown: integer(0, 3),
  members: v.pipe(v.array(member), v.maxLength(maxPlayers)),
  locked: v.boolean(),
  reserved: integer(0, maxPlayers),
  history: v.pipe(v.array(entry), v.maxLength(historyLimit)),
  mode: modeIndex,
  rules: v.exactOptional(ruleSchema),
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
const coordinate = v.pipe(v.number(), v.finite(), v.minValue(-500), v.maxValue(500))
const ping = v.object({
  kind: v.literal('ping'),
  from: slot,
  enemy: v.boolean(),
  at: v.object({ x: coordinate, y: coordinate, z: coordinate }),
})
export type TeamPing = v.InferOutput<typeof ping>
export const pingDuration = 5
const notice = v.pipe(v.string(), v.parseJson(), v.variant('kind', [seat, lobby, ping]))
const action = v.pipe(
  v.string(),
  v.parseJson(),
  v.union([
    v.strictObject({ ready: v.boolean(), vote: map }),
    v.strictObject({ chat: text }),
    v.strictObject({ locked: v.boolean() }),
    v.strictObject({ rules: ruleSchema }),
    renameAction,
  ]),
)
export type Party = v.InferOutput<typeof lobby>
export type Seat = v.InferOutput<typeof seat>
export type LobbyAction = v.InferOutput<typeof action>
export function partyMessage(data: string) {
  return v.parse(notice, data.slice(1))
}
export function readLobbyAction(data: string) {
  return v.parse(action, data.slice(1))
}
export function sendNotice(message: Party | Seat | LobbyAction | TeamPing) {
  return '!' + JSON.stringify(message)
}

// A tied vote goes to the first connected player among the tied choices.
export function winningMap(choices: readonly number[]) {
  const counts = new Map<number, number>()
  for (const choice of choices) counts.set(choice, (counts.get(choice) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])[0][0]
}
