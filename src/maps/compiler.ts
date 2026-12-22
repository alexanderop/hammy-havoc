import { coverPlan } from './cover.ts'
import { rail, leg } from './bloomworks/definition.ts'
import { oddballMode, escortMode } from '../matchRules.ts'
import { type Pad, type Point, pt } from '../arena.ts'
import { floorHeight } from '../basinLayout.ts'
import { basinSystems } from '../basinSystems.ts'
import { isTeamMode, ctfMode, type Options } from '../catalog.ts'
import { createFlags, teamRosterSize, teamSpawn } from '../flags.ts'
import { maxPlayers, playerCount } from '../roster.ts'
import { around, indexTerrain } from '../spatial.ts'
import { fleet, parked } from '../vehicles.ts'
import { arenaDefinition } from './registry.ts'
import type { ArenaDefinition } from './definition.ts'

export type Selection = Pick<Options, 'map' | 'mode' | 'players'>

// Content fingerprint for compatibility, not authentication. Quantize procedural
// coordinates so tiny cross-platform math differences don't invalidate a room.
function fingerprint(value: unknown) {
  const text = JSON.stringify(value, (_, v: unknown) =>
    typeof v === 'number' ? Math.round(v * 1e6) : v,
  )
  let h = 2_166_136_261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.codePointAt(i)!, 16_777_619)
  return (h >>> 0).toString(16).padStart(8, '0')
}

// Compile afresh for each consumer. Lifts, barriers and timers are room-owned.
export function compileArena(
  { map, mode, players }: Selection,
  definition: ArenaDefinition = arenaDefinition(map),
) {
  if (
    !definition.modes.includes(mode) ||
    (playerCount(players) !== players && players !== definition.roster) ||
    (isTeamMode(mode) && teamRosterSize(players) !== players)
  )
    throw new Error('Unsupported layout for ' + definition.id)
  const radius = definition.radius(players),
    depth = definition.depth(radius)
  if (![radius, depth].every((n) => Number.isFinite(n) && n > 0))
    throw new Error('Invalid map dimensions')
  const blocks = definition.terrain(radius)
  for (const b of blocks) {
    if (
      b.launch &&
      (![b.launch.x, b.launch.y, b.launch.z].every((n) => Number.isFinite(n)) || b.launch.y <= 0)
    )
      throw new Error('Invalid springboard in ' + definition.id)
    const bottom = b.bottom ?? 0
    if (
      ![b.x, b.z, b.h, b.w, b.d, bottom].every((n) => Number.isFinite(n)) ||
      b.w <= 0 ||
      b.d <= 0 ||
      b.h <= bottom
    )
      throw new Error('Invalid collision geometry in ' + definition.id)
  }
  indexTerrain(blocks)
  const pads: Pad[] = []
  definition.pickups(
    (kind, x, z, height) => {
      if (mode === oddballMode && Math.hypot(x, z) < 2) return
      const floor = around(blocks, { x, z }, 0).find(
        (b) => !b.bottom && Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2,
      )
      pads.push({ kind, p: pt(x, height ?? floor?.h ?? floorHeight(blocks, x, z), z), wait: 0 })
    },
    radius,
    blocks,
  )
  const spawns = definition.starts(radius, depth)
  const { features } = definition
  const gates = features.gates?.(radius) ?? []
  const systems = features.barriers ? basinSystems(depth, radius) : undefined
  const vehicles =
    definition.parking?.().map(({ kind, at, yaw }) => parked(kind, at, yaw)) ??
    (features.onFoot ? [] : fleet(depth, !!features.aircraft, features.mech))
  const flags = mode === ctfMode ? createFlags(depth, definition.flagInset) : undefined
  const starts = flags
    ? Array.from({ length: maxPlayers }, (_, id) => teamSpawn(depth, id))
    : spawns
  function check(point: Point) {
    if (
      ![point.x, point.y, point.z].every((n) => Number.isFinite(n)) ||
      Math.abs(point.x) > radius ||
      Math.abs(point.z) > depth
    )
      throw new Error('Invalid placement in ' + definition.id)
  }
  if (starts.length < players) throw new Error('Missing starts for ' + definition.id)
  for (const start of starts) check(start)
  for (const pad of pads) check(pad.p)
  for (const vehicle of vehicles) check(vehicle.home)
  for (const system of systems ?? []) {
    if (blocks.some((b) => b.id === system.wall.id))
      throw new Error('Reserved barrier ID: ' + system.wall.id)
    check(system.terminal)
    check(system.launch)
    check(system.portal)
  }
  for (const gate of gates) {
    check(gate.entry)
    check(gate.exit)
  }
  for (const flag of flags?.flags ?? []) check(flag.home)
  const content = {
    ...(mode === escortMode && { route: Array.from({ length: 3 * leg + 1 }, (_, i) => rail(i)) }),
    radius,
    depth,
    blocks,
    starts,
    pads,
    vehicles,
    gates,
    systems,
    flags,
    features,
  }
  const selection = {
    id: definition.id,
    version: definition.version,
    players,
    mode,
  }
  const identity = {
    ...selection,
    hash: fingerprint({
      ...selection,
      ...content,
      ...(blocks.basin && { basin: blocks.basin }),
      basinRadius: blocks.basinRadius,
      suspended: blocks.suspended,
    }),
  }
  return { ...content, definition, identity, cover: coverPlan(blocks) }
}
export type Layout = ReturnType<typeof compileArena>
