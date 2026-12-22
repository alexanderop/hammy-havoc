import type { Alien } from './campaign/alien.ts'
import type { Campaign } from './campaign/mission.ts'
import type { Screen, Supply } from './sim/field.ts'
import type { Grapple } from './sim/grapple.ts'
import type { Material } from './maps/cover.ts'
import { spawnEscort, type Kit, type Escort } from './escort.ts'
import { noMove, type Rules } from './customRules.ts'
import { newReport } from './report.ts'
import type { Ride, Seat, Vehicle } from './vehicles.ts'
import { nearby } from './spatial.ts'
import type { NovaSwing } from './novaMotion.ts'
import type { Valley } from './valley.ts'
import type { Chomp } from './chomp.ts'
import type { BasinSystem } from './basinSystems.ts'
import { rangerFit } from './rangerFit.ts'
import { passport } from './valleySites.ts'
import { placeTeammate, teamSpawn, type Ball, type FlagMatch } from './flags.ts'
import { floorHeight, type Terrain } from './basinLayout.ts'
import { fullVitals } from './vitals.ts'
import { arenaRadius, defaultPlayers } from './roster.ts'
import { arenaDefinition } from './maps/registry.ts'
import { edgeStarts } from './maps/definition.ts'
import { lookCount } from './catalog.ts'
import {
  canPair,
  commands,
  coolFlux,
  equip,
  weapons,
  heatsUp,
  readyHand,
  type Weapon,
  type Bomb,
  type Slot,
  type Heated,
} from './equipment.ts'
export type Point = { x: number; y: number; z: number }
export type Block = {
  breakable?: Material
  gravityLift?: boolean
  launch?: Point
  id?: string
  x: number
  z: number
  w: number
  d: number
  h: number
  kind?:
    | 'canopy'
    | 'rim'
    | 'locker'
    | 'tower'
    | 'board'
    | 'bench'
    | 'island'
    | 'lift'
    | 'lab'
    | 'wreck'
    | 'cave'
    | 'station'
    | 'screen'
    | 'step'
    | 'track'
    | 'shutter'
    /** Closed until a mission opens it. */
    | 'gate'
    /** The plinth of a Sunseed. The mission view draws it. */
    | 'core'
    /** Parts of a drawn room, and the sea around a drawn island. */
    | 'roof'
    | 'bulkhead'
    | 'door'
    | 'sea'
    /** Cargo with a model of its own. Everything else about it is a plain block. */
    | 'crate'
    | 'freight'
    | 'barrier'
    /** The solid part of a model that a story placed. */
    | 'prop'
    | 'rock'
    | 'base'
    | 'arch'
    | 'bridge'
    | 'turbine'
    | 'hull'
    | 'cargo'
    | 'hatch'
    | 'stasis'
    | 'coil'
    | 'pod'
    | 'bulk'
    | 'walkway'
    | 'relay'
  bottom?: number
}
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const pt = (x = 0, y = 0, z = 0) => ({ x, y, z })
export const len = (v: Point) => Math.hypot(v.x, v.y, v.z)
export const sub = (a: Point, b: Point) => pt(a.x - b.x, a.y - b.y, a.z - b.z)
export const add = (a: Point, b: Point, k = 1) => pt(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k)
export const aim = (yaw: number, pitch: number) =>
  pt(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
export const coreRadius = 24
export const detectionRange = 24
export const zone = 5.5
export { targets } from './customRules.ts'
export const input = () => ({
  forward: 0,
  right: 0,
  yaw: 0,
  pitch: -0.13,
  fly: false,
  descend: false,
  dash: false,
  sprint: false,
  crouch: false,
  fire: false,
  altFire: false,
  first: false,
  zoom: false,
  ...commands(),
})
export type Input = ReturnType<typeof input>
export type Pad = { kind: Weapon | 'refill'; p: Point; wait: number }
export type Orb = {
  id: number
  owner: number
  kind: Bomb | 'thorn' | 'rocket' | 'bloom' | 'flux' | Heated
  offhand?: boolean
  charged?: boolean
  seek?: number
  p: Point
  v: Point
  time: number
  attached: number
  launchRide?: number
}
export type Shot = {
  kind: Weapon | Bomb | 'melee'
  offhand?: boolean
  charged?: boolean
  crystals?: number
  clash?: boolean
  stuck?: boolean
  round?: number
  crack?: boolean
  critical?: boolean
  extra?: boolean
  mend?: number
  start: Point
  end: Point
  id: number
  hit: number
  ko: boolean
  chomp?: boolean
  mount?: Ride
  chain?: number
}
export function terrain(map: number, radius = arenaRadius(defaultPlayers, map)): Terrain {
  return arenaDefinition(map).terrain(radius)
}
type TraceContact = { block: Block | undefined }
export function traceImpact(
  origin: Point,
  direction: Point,
  blocks: Terrain,
  range: number,
  pad = 0,
) {
  const contact: TraceContact = { block: undefined }
  const distance = trace(origin, direction, blocks, range, pad, contact)
  return { distance, block: contact.block }
}

// Slab intersection with a unit ray. Used by camera, shots and bot visibility.
export function trace(
  o: Point,
  v: Point,
  blocks: Terrain,
  distance = 80,
  pad = 0,
  contact?: TraceContact,
) {
  if (contact) contact.block = undefined
  let nearest = distance
  // Most short sight and movement checks only reach a fraction of a large map.
  const dx = v.x * distance,
    dz = v.z * distance
  const xMin = o.x + Math.min(0, dx) - pad,
    xMax = o.x + Math.max(0, dx) + pad
  const zMin = o.z + Math.min(0, dz) - pad,
    zMax = o.z + Math.max(0, dz) + pad
  for (const b of nearby(blocks, xMin, zMin, xMax, zMax)) {
    if (
      b.x + b.w / 2 < xMin ||
      b.x - b.w / 2 > xMax ||
      b.z + b.d / 2 < zMin ||
      b.z - b.d / 2 > zMax
    )
      continue
    let near = 0,
      far = nearest
    for (const a of ['x', 'z', 'y'] as const) {
      if (near > far) break
      const center = a === 'y' ? (b.h + (b.bottom ?? 0)) / 2 : b[a],
        half = (a === 'x' ? b.w : a === 'z' ? b.d : b.h - (b.bottom ?? 0)) / 2 + pad
      const left = center - half - o[a],
        right = center + half - o[a]
      if (Math.abs(v[a]) < 1e-8) {
        if (left > 0 || right < 0) far = -1
        continue
      }
      const l = left / v[a],
        r = right / v[a]
      near = Math.max(near, Math.min(l, r))
      far = Math.min(far, Math.max(l, r))
    }
    if (near <= far && near < nearest) {
      nearest = near
      if (contact) contact.block = b
    }
  }
  if (!blocks.basin && !blocks.suspended && v.y < 0 && -o.y / v.y < nearest) {
    nearest = -o.y / v.y
    if (contact) contact.block = undefined
  }
  // Sample the same height field as the terrain mesh. Refine the first
  // intersection for short camera checks and fast projectile sweeps.
  const radius = blocks.basinRadius
  if (
    (radius || blocks.basin) &&
    nearest > 0 &&
    Math.min(o.y, o.y + v.y * nearest) <= (radius ? 3.8 : 0) + pad
  ) {
    const below = (t: number) =>
      o.y + t * v.y - pad < floorHeight(blocks, o.x + t * v.x, o.z + t * v.z)
    const steps = Math.ceil(nearest / (radius ? 1.2 : 0.22))
    for (let i = 1; i <= steps; i++) {
      let hi = (nearest * i) / steps
      if (!below(hi)) continue
      let lo = (nearest * (i - 1)) / steps
      for (let j = 0; j < 7; j++) {
        const mid = (lo + hi) * 0.5
        if (below(mid)) hi = mid
        else lo = mid
      }
      if (contact) contact.block = undefined
      return lo
    }
  }
  return nearest
}
export function spawnPoints(radius: number, depth = radius) {
  return edgeStarts(radius, depth).map(({ x, z }) => [x, z])
}

type PilotDefaults = {
  grapple: Grapple | undefined
  kit?: Kit
  alien?: Alien
  seat: Seat
  nova: NovaSwing | undefined
  bomb: Bomb
}
const pilotDefaults: PilotDefaults = {
  seat: 'driver',
  grapple: undefined,
  nova: undefined,
  bomb: 'pop',
}

export function pilot(
  id: number,
  skin: number,
  name: string,
  bot: boolean,
  radius = arenaRadius(defaultPlayers),
  depth = radius,
  start = edgeStarts(radius, depth)[id],
) {
  const { x, z } = start
  const slots: [Slot, Slot] = [equip('pulse'), equip('pistol')]
  return {
    ...pilotDefaults,
    id,
    skin: Number.isInteger(skin) && skin >= 0 && skin < lookCount ? skin : 0,
    name,
    bot,
    p: { ...start },
    v: pt(),
    yaw: Math.atan2(-x, z) || 0,
    pitch: -0.14,
    ...fullVitals(),
    team: -1,
    kos: 0,
    report: newReport(),
    warp: 0,
    charge: 0,
    ride: -1,
    cockpit: false,
    score: 0,
    dead: 0,
    immune: 1.5,
    flux: coolFlux(),
    aurora: coolFlux(),
    meteor: coolFlux(),
    dragon: coolFlux(),
    twinCell: coolFlux(),
    ...readyHand(),
    dual: false,
    offhand: readyHand(),
    hookCooldown: 0,
    dash: 0,
    dance: 0,
    dashHeld: false,
    crouched: false,
    slideTime: 0,
    spread: 0,
    pushedBy: -1,
    pushedTime: 0,
    pushTime: 0,
    wallTime: 0,
    liftBypass: 0,
    sprint: false,
    jumpGrace: 0,
    jumpBuffer: 0,
    jumpTime: 0,
    fuel: 100,
    jetLocked: false,
    jet: false,
    first: false,
    zoom: false,
    slots,
    slot: 0,
    vacant: -1,
    swapTime: 0,
    burstLeft: 0,
    queuedReload: 0,
    meleeTime: 0,
    throwTime: 0,
    bombs: { pop: 2, jelly: 1 },
  }
}
export type Pilot = ReturnType<typeof pilot>

// Keep the main copy in the usual per-kind field. When the slots match, the
// spare cell belongs to the second copy even while it is stowed.
export function handCell(p: Pilot, kind: 'flux' | Heated, left: boolean) {
  return left && p.slots[0].kind === kind && p.slots[1].kind === kind ? p.twinCell : p[kind]
}

export function stowOffhand(p: Pilot) {
  p.dual = false
  // Keep the remaining cooldown even if a player toggles back immediately.
  p.offhand.reload = p.offhand.bufferedFire = 0
  if (p.slots[1 - p.slot].kind === 'flux') handCell(p, 'flux', true).charge = 0
}

export function swapSlots(p: Pilot) {
  stowOffhand(p)
  const kind = p.slots[p.slot].kind
  if ((kind === 'flux' || kind === 'aurora') && kind === p.slots[1 - p.slot].kind) {
    const main = p[kind]
    p[kind] = p.twinCell
    p.twinCell = main
  }
  // Both timers tick while holstered. The recovery follows the weapon.
  const remaining = p.cool
  p.cool = p.offhand.cool
  p.offhand.cool = remaining
  p.burstLeft = p.queuedReload = 0
  p.slot = 1 - p.slot
  p.reload = 0
}

export function replaceMain(p: Pilot, kind: Weapon) {
  if (p.vacant >= 0) {
    swapSlots(p)
    p.vacant = -1
  }
  const old = p.slots[p.slot].kind
  const other = p.slots[1 - p.slot].kind
  if (old === other && old !== kind && (old === 'flux' || old === 'aurora')) {
    p[old] = p.twinCell
    p.twinCell = coolFlux()
  }
  if (kind === 'flux' || heatsUp(kind)) p[kind] = coolFlux()
  p.slots[p.slot] = equip(kind)
  if (!canPair(kind, other)) stowOffhand(p)
  p.cool = p.burstLeft = p.queuedReload = 0
  p.swapTime = 0.28
  p.reload = 0
  p.zoom = false
}
export const rushing = (p: Pilot) => p.dash > 1.91
export function standingRanger(p: Pilot) {
  return p.ride < 0
}

export const duck = 0.78
export function pilotCenterHeight(p: Pilot) {
  if (standingRanger(p))
    return ((rangerFit.height - (p.crouched ? duck : 0)) / 2) * (p.alien?.size ?? 1)
  return 1.18
}

export type Drop = { id: number; slot: Slot; p: Point; v: Point; age: number }
export function practiceTarget(state: State, pilot: Pilot) {
  return pilot.bot && state.rules?.bots === noMove
}

export type State = {
  walls?: Screen[]
  supplies?: Supply[]
  drops?: Drop[]
  valley?: Valley
  chomp?: Chomp
  systems?: BasinSystem[]
  escort?: Escort
  campaign?: Campaign
  ball?: Ball
  ctf?: FlagMatch
  rules?: Rules
  teamScores?: [number, number]
  fiesta?: boolean
  radius: number
  depth: number
  time: number
  players: Pilot[]
  pads: Pad[]
  integrity: number[]
  vehicles: Vehicle[]
  orbs: Orb[]
  winner: number
  owner: number
  feed: string
  feedTime: number
}
export function camera(p: Pilot, blocks: Block[], chassis?: Point, boom = 7.3) {
  const dir = aim(p.yaw, p.pitch)
  const focus = add(
    p.p,
    pt(0, standingRanger(p) ? rangerFit.camera - (p.crouched ? duck : 0) : 1.45, 0),
  )
  if (p.ride >= 0) {
    let pivot = chassis
      ? add(chassis, pt(0, 3.48))
      : add(focus, pt(0, p.seat === 'gunner' ? 1.05 : 1.39))
    // During a steep dive the nose would cover the center of the screen.
    // Lift along camera-up, keeping both the camera and focus clear of roofs.
    if (p.cockpit && Math.abs(p.pitch) > 0.22) {
      const up = aim(p.yaw, p.pitch + Math.PI / 2)
      const rise = 3.25 * (Math.abs(p.pitch) - 0.22) ** 1.35
      pivot = add(pivot, up, trace(pivot, up, blocks, rise, 0.22))
    }
    const back = add(pt(), dir, -1)
    const boomLength = trace(pivot, back, blocks, chassis ? 8.6 : boom, 0.22)
    return {
      boomLength,
      eye: add(pivot, back, boomLength),
      focus,
      dir,
    }
  }
  if (p.first || p.zoom) return { eye: focus, focus, dir }
  const away = add(add(pt(0, 0.58, 0), aim(p.yaw + Math.PI / 2, 0), 1.01), dir, -4.67)
  const distance = len(away),
    back = add(pt(), away, 1 / distance)
  const eye = add(focus, back, trace(focus, back, blocks, distance, 0.25))
  return { eye, dir, focus }
}
// Only the authoritative simulation rolls gear. Clients receive the actual slots.
export function dealFiesta(p: Pilot, previous?: Weapon, random = Math.random) {
  const choices = weapons.filter((kind) => kind !== previous)
  const primary = choices[Math.floor(random() * choices.length)]
  const secondaries = weapons.filter((kind) => kind !== primary)
  p.slots = [equip(primary), equip(secondaries[Math.floor(random() * secondaries.length)])]
}
export function joinPlayer(state: State, id: number, skin: number, name: string, start?: Point) {
  if (state.valley) state.valley.passports[id] = passport()
  if (state.ctf) start ??= teamSpawn(state.depth, id)
  state.orbs = state.orbs.filter((orb) => orb.owner !== id)
  state.players[id] = pilot(id, skin, name, false, state.radius, state.depth, start)
  if (state.ctf || state.teamScores || state.escort) placeTeammate(state.players[id], !!state.ctf)
  if (state.escort) {
    spawnEscort(state.players[id], state.escort, 'Damage')
    // Late arrivals get a class choice before entering an active run.
    if (!state.escort.setup) state.players[id].dead = 5
  }
  if (state.fiesta) dealFiesta(state.players[id])
}
export function standings(s: State) {
  return [...s.players].sort((a, b) => a.team - b.team || b.score - a.score || b.kos - a.kos)
}
