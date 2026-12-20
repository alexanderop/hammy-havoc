import { resumeTicket } from './lobby.ts'
import { ruleSchema, scoreChoices } from './customRules.ts'
import * as v from 'valibot'
import { clamp, type Input, type Shot, type State } from './arena.ts'
import { rostersFor, oddballMode, escortMode, deathmatchMode, fiestaMode } from './matchRules.ts'
import type { Options } from './catalog.ts'
import { actions } from './equipment.ts'
import { defaultPlayers, maxPlayers } from './roster.ts'
import { integer, modeIndex, playerName, rosterSize, skinIndex } from './validation.ts'
import { snapshot, shot } from './roomSnapshot.ts'

import { arenaDefinition, arenaSlot } from './maps/registry.ts'
import { compileArena, type Layout } from './maps/compiler.ts'
import type { Game } from './game.ts'

export const roomVersion = 16
const mapSlot = v.pipe(
  v.string(),
  v.transform((id) => arenaSlot(id)),
  v.number(),
)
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
    map: mapSlot,
    protocol: v.literal(roomVersion),
    skin: v.fallback(skinIndex, 0),
    mode: v.fallback(modeIndex, 0),
    room: roomCode,
    gunner: button,
    play: v.exactOptional(v.picklist(['quick', 'party'])),
    ticket: v.exactOptional(resumeTicket),
    rules: v.exactOptional(ruleSchema),
  }),
)

const controls = v.pipe(
  json,
  v.object({
    seq: v.optional(integer(0, 0xffffffff), 0),
    forward: axis(1),
    right: axis(1),
    yaw: axis(1e6),
    pitch: axis(1.35),
    ...v.entriesFromList(
      [
        'first',
        'zoom',
        'fire',
        'altFire',
        'fly',
        'descend',
        'dash',
        'sprint',
        'crouch',
        ...actions,
      ],
      button,
    ),
  }),
)

export function parseClientMessage(text: string) {
  const { gunner, map, name, players, mode, room, skin, play, ticket, rules } = v.parse(join, text)
  const settings = { map, name, players, mode, room, skin }
  if (!room && !arenaDefinition(map).modes.includes(mode)) throw new Error('Unsupported map mode')
  const options: Options = { ...settings, online: true, level: 1 }
  if (rules && !room && play !== 'quick') {
    if (!scoreChoices(mode).includes(rules.target)) throw new Error('Unsupported score target')
    options.rules = rules
  }
  return { options, gunner, play, ticket }
}

export function parseInput(text: string, previous: Input): Input {
  return readControls(text, previous).next
}

export function readControls(text: string, previous: Input) {
  const { seq, ...next } = v.parse(controls, text)
  // Latch taps across packets until the simulation consumes them.
  const selecting = next.slot1 || next.slot2 || next.swap
  for (const key of actions) {
    if (selecting && (key === 'slot1' || key === 'slot2' || key === 'swap')) continue
    next[key] ||= previous[key]
  }
  return { seq, next }
}

const options = v.object({
  name: v.pipe(v.string(), v.nonEmpty(), v.maxLength(14)),
  players: rosterSize,
  map: mapSlot,
  skin: skinIndex,
  mode: modeIndex,
  room: v.pipe(v.string(), v.regex(/^[A-Z0-9]{5}$/)),
  level: v.literal(1),
  rules: v.exactOptional(ruleSchema),
  online: v.literal(true),
})

const welcome = v.pipe(
  json,
  v.strictObject({
    protocol: v.literal(roomVersion),
    version: v.number(),
    hash: v.string(),
    options,
    id: integer(0, maxPlayers - 1),
    state: snapshot,
  }),
)
const update = v.pipe(json, v.strictObject({ state: snapshot, shots: v.array(shot) }))

export type Play = 'quick' | 'party'
export function joinRequest(config: Options, play?: Play, ticket?: string) {
  return JSON.stringify({
    ...config,
    play,
    ticket,
    protocol: roomVersion,
    map: arenaDefinition(config.map).id,
  })
}

// Complete game state before binary delta encoding. A skipped send requires a keyframe.
// Slot order is part of the compatibility fingerprint agreed on at join.
export function dynamicState(state: State) {
  const { systems, vehicles, pads, rules: _rules, ...rest } = state
  return {
    ...rest,
    pads: pads.map((pad) => pad.wait),
    vehicles: vehicles.map(({ home: _home, face: _face, ...v }) => v),
    ...(systems && { systems: systems.map((system) => system.timer) }),
  }
}
export function welcomeFrame(game: Game, id: number) {
  const { hash, version, id: map } = game.layout.identity
  return JSON.stringify({
    protocol: roomVersion,
    version,
    hash,
    options: { ...game.options, map },
    id,
    state: dynamicState(game.state),
  })
}
export function updateFrame(state: State, shots: Shot[]) {
  return JSON.stringify({ state: dynamicState(state), shots })
}
export type Session = { options: Options; id: number; layout: Layout }
type RoomMessage = (Session & { state: State }) | { state: State; shots: Shot[] }
function restore(frame: v.InferOutput<typeof snapshot>, session: Session): State | undefined {
  const { layout, id } = session
  const { vehicles, pads, systems, ...rest } = frame
  if (
    !frame.players[id] ||
    frame.players.length !== layout.identity.players ||
    frame.radius !== layout.radius ||
    frame.depth !== layout.depth ||
    !!frame.escort !== (session.options.mode === escortMode) ||
    !!frame.ctf !== !!layout.flags ||
    !!frame.ball !== (session.options.mode === oddballMode) ||
    !!frame.teamScores !==
      (session.options.mode === deathmatchMode || session.options.mode === oddballMode) ||
    !!frame.fiesta !== (session.options.mode === fiestaMode) ||
    !!frame.valley !== !!layout.features.valley ||
    !!frame.chomp !== !!layout.features.chomp ||
    systems?.length !== layout.systems?.length ||
    pads.length !== layout.pads.length ||
    frame.integrity.length !== layout.cover.length ||
    vehicles.length !== layout.vehicles.length ||
    vehicles.some((item, i) => item.kind !== layout.vehicles[i].kind) ||
    frame.ctf?.flags.some(({ home }, i) => {
      const expected = layout.flags!.flags[i].home
      return home.x !== expected.x || home.y !== expected.y || home.z !== expected.z
    })
  )
    return
  return {
    ...rest,
    ...(session.options.rules && { rules: session.options.rules }),
    pads: pads.map((wait, i) => ({ ...layout.pads[i], wait })),
    vehicles: vehicles.map((vehicle, i) => ({
      ...vehicle,
      home: layout.vehicles[i].home,
      face: layout.vehicles[i].face,
    })),
    ...(systems && { systems: systems.map((timer, i) => ({ ...layout.systems![i], timer })) }),
  }
}

export function parseRoomMessage(data: unknown, session?: Session): RoomMessage | undefined {
  if (session) {
    const result = v.safeParse(update, data, { abortEarly: true })
    if (!result.success) return
    const state = restore(result.output.state, session)
    return state && { state, shots: result.output.shots }
  }
  const result = v.safeParse(welcome, data, { abortEarly: true })
  if (!result.success) return
  const { options, id, version, hash } = result.output
  if (options.rules && !scoreChoices(options.mode).includes(options.rules.target)) return
  const definition = arenaDefinition(options.map)
  if (definition.version !== version || !definition.modes.includes(options.mode)) return
  if (!rostersFor(options.mode).includes(options.players)) return
  const layout = compileArena(options)
  if (layout.identity.hash !== hash) return
  const room = { options, id, layout }
  const state = restore(result.output.state, room)
  return state && { ...room, state }
}
