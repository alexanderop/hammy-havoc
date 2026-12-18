import { partyStatus, chatAction, history, lockAction, voteAction, seat } from './lobby.ts'
export { chatLimit, historyLimit, winningMap } from './lobby.ts'
import { ruleSchema } from './customRules.ts'
import * as v from 'valibot'
import { maps } from './maps/registry.ts'
import { integer, modeIndex, rosterSize, skinIndex, renameAction } from './validation.ts'
import { maxPlayers } from './matchRules.ts'

const revision = integer(0, 1_000_000)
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
  ...partyStatus,
  countdown: integer(0, 3),
  members: v.pipe(v.array(member), v.maxLength(maxPlayers)),
  locked: v.boolean(),
  reserved: integer(0, maxPlayers),
  history,
  mode: modeIndex,
  rules: v.exactOptional(ruleSchema),
  players: rosterSize,
  minimum: rosterSize,
  pinned: v.boolean(),
  revision,
  map,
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
const modeChoice = v.union([modeIndex, v.literal('race')])
const action = v.pipe(
  v.string(),
  v.parseJson(),
  v.union([
    v.strictObject({
      ...voteAction(maps.length).entries,
      revision: v.exactOptional(revision),
    }),
    v.strictObject({ mode: modeChoice }),
    v.strictObject({ players: rosterSize }),
    v.strictObject({ pin: v.nullable(map) }),
    v.strictObject({ skin: skinIndex }),
    chatAction,
    lockAction,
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
