import * as v from 'valibot'
import { clamp, type Input, type Shot, type State } from './arena.ts'
import { basin, ctfMode, invasionMode, type Options } from './catalog.ts'
import { actions } from './equipment.ts'
import { defaultPlayers, maxPlayers } from './roster.ts'
import { integer, mapIndex, modeIndex, playerName, rosterSize, skinIndex } from './validation.ts'
import { snapshot, shot } from './roomSnapshot.ts'

const json = v.pipe(
  v.string(),
  v.parseJson(),
  v.check((data) => !Array.isArray(data)),
)
const button = v.fallback(v.boolean(), false)
const axis = (limit: number) =>
  v.fallback(
    v.pipe(
      v.number(),
      v.finite(),
      v.transform((value) => clamp(value, -limit, limit)),
    ),
    0,
  )

const roomCode = v.fallback(
  v.pipe(
    v.string(),
    v.transform((code) => code.slice(0, 5)),
  ),
  '',
)

// Only the lobby fields below can be supplied by a client.
const join = v.pipe(
  json,
  v.object({
    name: playerName,
    players: v.fallback(rosterSize, defaultPlayers),
    map: v.fallback(mapIndex, 0),
    skin: v.fallback(skinIndex, 0),
    mode: v.fallback(modeIndex, 0),
    room: roomCode,
    gunner: button,
  }),
)

const controls = v.pipe(
  json,
  v.object({
    forward: axis(1),
    right: axis(1),
    yaw: axis(1e6),
    pitch: axis(1.35),
    ...v.entriesFromList(['first', 'zoom', 'fire', 'fly', 'descend', 'dash', ...actions], button),
  }),
)

export function parseClientMessage(text: string) {
  const { gunner, ...settings } = v.parse(join, text)
  const options: Options = { ...settings, online: true, level: 1 }
  return { options, gunner }
}

export function parseInput(text: string, previous: Input): Input {
  const next = v.parse(controls, text)
  // Latch taps across packets until the simulation consumes them.
  for (const key of actions) next[key] ||= previous[key]
  return next
}

const options = v.object({
  name: v.pipe(v.string(), v.nonEmpty(), v.maxLength(14)),
  players: rosterSize,
  map: mapIndex,
  skin: skinIndex,
  mode: modeIndex,
  room: v.pipe(v.string(), v.regex(/^[A-Z0-9]{5}$/)),
  level: v.literal(1),
  online: v.literal(true),
})

const welcome = v.pipe(
  json,
  v.strictObject({ options, id: integer(0, maxPlayers - 1), state: snapshot }),
)
const update = v.pipe(json, v.strictObject({ state: snapshot, shots: v.array(shot) }))

type Session = { options: Options; id: number }
export type RoomMessage = (Session & { state: State }) | { state: State; shots: Shot[] }

export function parseRoomMessage(data: unknown, session?: Session): RoomMessage | undefined {
  const result = v.safeParse(session ? update : welcome, data, { abortEarly: true })
  if (!result.success) return undefined

  // The host chooses the map and roster on join. Updates must keep them.
  const message = result.output
  const room = 'options' in message ? message : session
  if (!room || !message.state.players[room.id]) return undefined
  const { players, map, mode } = room.options
  const { state } = message
  if (
    players !== state.players.length ||
    (mode === ctfMode) !== !!state.ctf ||
    (mode === invasionMode && map !== basin) ||
    (map === basin) !== !!state.valley ||
    (map === basin) !== !!state.chomp ||
    (map === basin) !== !!state.systems
  )
    return undefined
  return message
}
