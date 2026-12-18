import { maxPlayers } from './matchRules.ts'
import * as v from 'valibot'
import { integer } from './validation.ts'

// The other game host owns this room now. Only the private socket carries the ticket.
export const switchGame = 4011
export type Destination = { room: string; ticket?: string }

export const partyStatus = {
  moving: v.boolean(),
  raceInvite: v.boolean(),
  switchFull: v.boolean(),
}

export const resumeTicket = v.pipe(v.string(), v.regex(/^[a-f0-9]{48}$/))
export const seat = v.object({
  kind: v.literal('seat'),
  ticket: resumeTicket,
  room: v.pipe(v.string(), v.regex(/^[A-Z0-9]{5}$/)),
  id: integer(0, maxPlayers - 1),
  round: integer(1, 1_000_000),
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
export const history = v.pipe(v.array(entry), v.maxLength(historyLimit))
export type ChatHistory = v.InferOutput<typeof history>
export const chatAction = v.strictObject({ chat: text })
export const lockAction = v.strictObject({ locked: v.boolean() })
export const voteAction = (count: number) =>
  v.strictObject({ ready: v.boolean(), vote: integer(0, count - 1) })

// A tied vote goes to the first connected player among the tied choices.
export function winningMap(choices: readonly number[]) {
  const counts = new Map<number, number>()
  for (const choice of choices) counts.set(choice, (counts.get(choice) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])[0][0]
}
