import type { Ride, Seat, Vehicle } from './vehicles.ts'
import type { NovaSwing } from './novaMotion.ts'
import type { Valley } from './valley.ts'
import type { Chomp } from './chomp.ts'
import type { BasinSystem } from './basinSystems.ts'
import { rangerFit } from './rangerFit.ts'
import { addSites, passport } from './valleySites.ts'
import { placeTeammate, type FlagMatch } from './flags.ts'
import type { Intent } from './squad.ts'
import { ship, shipLayout } from './shipLayout.ts'
import type { CampaignState } from './campaign.ts'
import type { Species } from './encounters.ts'
import { basinLayout, basinHeight, type Terrain } from './basinLayout.ts'
import { fullVitals } from './vitals.ts'
import { arenaRadius, defaultPlayers } from './roster.ts'
import { coast, basin, lookCount } from './catalog.ts'
import { commands, coolFlux, equip, type Weapon, type Bomb, type Slot } from './equipment.ts'
export type Point = { x: number; y: number; z: number }
export type Block = {
  x: number
  z: number
  w: number
  d: number
  h: number
  kind?:
    | 'island'
    | 'lift'
    | 'lab'
    | 'wreck'
    | 'cave'
    | 'station'
    | 'screen'
    | 'step'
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
export const targets = [10, 30, 3, 6]
export const input = () => ({
  forward: 0,
  right: 0,
  yaw: 0,
  pitch: -0.13,
  fly: false,
  descend: false,
  dash: false,
  fire: false,
  first: false,
  zoom: false,
  ...commands(),
})
export type Input = ReturnType<typeof input>
export type Pad = { kind: Weapon | 'refill'; p: Point; wait: number }
export type Orb = {
  id: number
  owner: number
  kind: Bomb | 'rocket' | 'bloom' | 'flux'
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
  charged?: boolean
  crystals?: number
  clash?: boolean
  crack?: boolean
  critical?: boolean
  extra?: boolean
  arc?: boolean
  strike?: boolean
  start: Point
  end: Point
  id: number
  hit: number
  ko: boolean
  chomp?: boolean
  mount?: Ride
  chain?: number
  plasma?: Species
}
export function terrain(
  map: number,
  radius = arenaRadius(defaultPlayers, map),
  campaign = false,
): Terrain {
  if (map === ship) return shipLayout()
  if (map === basin) {
    const blocks = basinLayout(radius)
    if (!campaign) addSites(blocks, radius)
    return blocks
  }
  const walls: Block[] = []
  function pair(x: number, z: number, w: number, d: number, h: number, kind?: Block['kind']) {
    for (const s of [-1, 1]) walls.push({ x: x * s, z: z * s, w, d, h, ...(kind && { kind }) })
  }
  // Stair treads participate in exactly the same collision and sight tests as cover.
  function stairs(x: number, edge: number, height: number, width: number) {
    const count = Math.ceil(height / 0.24)
    const depth = 0.52
    for (let i = 1; i < count; i++)
      pair(x, edge + (count - i - 0.5) * depth, width, depth, (height * i) / count, 'step')
  }
  if (map === coast) {
    // The inlet is ankle deep. Keep clear lines across the central tidal pool.
    pair(-13.8, 13.2, 4.7, 4.3, 4.8, 'rock')
    pair(-10.2, 9.3, 4.2, 3.8, 1.24, 'rock')
    pair(6.5, 12.7, 3.6, 3.3, 1.1, 'rock')
    // Screen the offset duel spawns from each other at standing height.
    pair(9.7, 14, 3.5, 3.5, radius === arenaRadius(2) ? 2.8 : 1.74, 'rock')
    pair(17, 7.3, 3.3, 4.6, 2.25, 'rock')
    pair(15, -0.7, 4.6, 4.3, 1.18, 'rock')
    pair(-6, 4.8, 3.2, 3.5, 0.84, 'rock')
    pair(-5.3, 16.75, 4.1, 4.35, 5.6, 'rock')
  } else if (map === 0) {
    pair(-9.5, 7.5, 8, 4, 3.4)
    pair(-11.5, 12, 6, 5, 1.65)
    pair(9, 11, 5, 8, 2.8)
    pair(13, 11, 3, 5, 1.2)
    pair(16.5, -2, 6, 7, 5.7)
    pair(15.5, -7, 4, 3, 2.65)
    pair(-4.1, 16.5, 6, 2.8, 1.35)
    pair(1, 8, 3, 2, 1.2)
    stairs(-11.5, 14.5, 1.65, 3.8)
    stairs(8.65, 15, 2.8, 3)
  } else if (map === 1) {
    pair(9.5, 1, 5, 10, 5.8, 'rock')
    pair(13.5, 0.5, 3, 7, 3.4, 'rock')
    pair(9.5, 7.25, 4.5, 2.5, 2, 'rock')
    pair(-5.4, 11, 7, 3.6, 3)
    pair(16, 12, 4, 8, 3.8)
    pair(14, -11, 5, 4, 2)
    pair(3, 14, 3, 3, 1.7, 'rock')
    stairs(9.5, 8.5, 2, 3.4)
    stairs(14, -9, 2, 3.2)
  } else {
    pair(-4.4, 12, 7, 4, 2.75)
    pair(-4.4, 15.5, 4, 3, 1.22)
    pair(14, 0, 5, 10, 4.2)
    pair(10, 0, 3, 6, 1.75)
    pair(7, 7, 4, 4, 1.6)
    pair(-8, 8, 4, 4, 5)
    pair(15, 15, 4, 4, 6)
    pair(-16, 14, 6, 5, 2)
    stairs(-4.4, 17, 1.22, 3.3)
    stairs(7, 9, 1.6, 3.2)
  }
  // Keep the central routes, stairs and jump heights intact. Extend the play
  // area with staggered approaches, then an outer lane for the corner starts.
  const rock = map === coast || map === 1 ? 'rock' : undefined
  const ridge = [5.4, 6.6, 6, 5.2][map]
  walls.push(
    { x: 0.75, z: -24, w: 7.5, d: 4, h: ridge, ...(rock && { kind: rock }) },
    { x: -24, z: 0.75, w: 4, d: 7.5, h: ridge, ...(rock && { kind: rock }) },
  )
  if (radius >= arenaRadius(3)) {
    const flank = 10
    for (const sign of [-1, 1]) {
      pair(flank * sign, 25.6, 11, 4.8, ridge, rock)
      pair(25, flank * sign, 6, 11, ridge - 0.7, rock)
    }
  }
  if (radius >= arenaRadius(4)) {
    for (const sign of [-1, 1]) {
      pair(8 * sign, radius - 7, 4.6, 5, 2.1, rock)
      pair(radius - 7, 8 * sign, 5, 4.6, 2.1, rock)
    }
  }
  if (radius >= arenaRadius(5)) {
    const lane = radius - 3
    for (const sign of [-1, 1]) {
      pair(lane * 0.86 * sign, lane * 0.5, lane * 0.34, 5, ridge, rock)
      pair(lane * 0.5, lane * 0.86 * sign, 5, lane * 0.34, ridge, rock)
      pair(lane * 0.5 * sign, lane * 0.5, 7, 7, ridge - 1, rock)
    }
  }
  return walls
}
// Slab intersection with a unit ray. Used by camera, shots and bot visibility.
export function trace(o: Point, v: Point, blocks: Terrain, distance = 80, pad = 0) {
  let nearest = distance
  // Most short sight and movement checks only reach a fraction of a large map.
  const dx = v.x * distance,
    dz = v.z * distance
  const xMin = o.x + Math.min(0, dx) - pad,
    xMax = o.x + Math.max(0, dx) + pad
  const zMin = o.z + Math.min(0, dz) - pad,
    zMax = o.z + Math.max(0, dz) + pad
  for (const b of blocks) {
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
    if (near <= far) nearest = near
  }
  if (v.y < 0) nearest = Math.min(nearest, -o.y / v.y)
  // Test the same grass banks as the ground shader. Refine the first
  // intersection for short camera checks and fast projectile sweeps.
  const radius = blocks.basinRadius
  if (radius && nearest > 0 && Math.min(o.y, o.y + v.y * nearest) <= 3.8 + pad) {
    const below = (t: number) =>
      o.y + t * v.y - pad < basinHeight(o.x + t * v.x, o.z + t * v.z, radius)
    const steps = Math.ceil(nearest / 1.2)
    for (let i = 1; i <= steps; i++) {
      let hi = (nearest * i) / steps
      if (!below(hi)) continue
      let lo = (nearest * (i - 1)) / steps
      for (let j = 0; j < 7; j++) {
        const mid = (lo + hi) * 0.5
        if (below(mid)) hi = mid
        else lo = mid
      }
      return lo
    }
  }
  return nearest
}
export function spawnPoints(radius: number, depth = radius) {
  const edge = radius - 3,
    end = depth - 3
  // Opposite shores first. Only larger rooms start in the corner lanes.
  // Duels start closer to the central cover. Offset the two sheltered
  // entries to leave space to run even on the smallest layout.
  const offset = radius === arenaRadius(2) ? -14 : 0
  return [
    [0, end],
    [offset, -end],
    [edge, 0],
    [-edge, offset],
    [edge, end],
    [-edge, -end],
    [edge, -end],
    [-edge, end],
  ]
}

type PilotDefaults = {
  species: Species | undefined
  intent: Intent | undefined
  seat: Seat
  nova: NovaSwing | undefined
  bomb: Bomb
}
const pilotDefaults: PilotDefaults = {
  species: undefined,
  intent: undefined,
  seat: 'driver',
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
) {
  const [x, z] = spawnPoints(radius, depth)[id]
  const slots: [Slot, Slot] = [equip('pulse'), equip('pistol')]
  return {
    ...pilotDefaults,
    id,
    skin: Number.isInteger(skin) && skin >= 0 && skin < lookCount ? skin : 0,
    name,
    bot,
    p: pt(x, 0, z),
    v: pt(),
    yaw: Math.atan2(-x, z),
    pitch: -0.14,
    ...fullVitals(),
    team: -1,
    kos: 0,
    warp: 0,
    charge: 0,
    ride: -1,
    cockpit: false,
    score: 0,
    dead: 0,
    immune: 1.5,
    flux: coolFlux(),
    cool: 0,
    triggerDown: false,
    bufferedFire: 0,
    dash: 0,
    dance: 0,
    dashHeld: false,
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
    reload: 0,
    swapTime: 0,
    meleeTime: 0,
    throwTime: 0,
    bombs: { pop: 2, jelly: 1 },
  }
}
export type Pilot = ReturnType<typeof pilot>
export function standingRanger(p: Pilot) {
  return !p.species && p.ride < 0
}

export function pilotCenterHeight(p: Pilot) {
  if (standingRanger(p)) return rangerFit.height / 2
  return p.species === 'titan' ? 2.05 : 1.18
}

export type State = {
  valley?: Valley
  chomp?: Chomp
  systems?: BasinSystem[]
  ctf?: FlagMatch
  campaign?: CampaignState
  radius: number
  depth: number
  time: number
  players: Pilot[]
  pads: Pad[]
  vehicles: Vehicle[]
  orbs: Orb[]
  winner: number
  owner: number
  feed: string
  feedTime: number
}
export function camera(p: Pilot, blocks: Block[], chassis?: Point, boom = 7.3) {
  const dir = aim(p.yaw, p.pitch)
  const focus = add(p.p, pt(0, standingRanger(p) ? rangerFit.camera : 1.45, 0))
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
export function joinPlayer(state: State, id: number, skin: number, name: string) {
  if (state.valley) state.valley.passports[id] = passport()
  state.players[id] = pilot(id, skin, name, false, state.radius, state.depth)
  if (state.ctf) placeTeammate(state.players[id], state.depth)
}
export function standings(s: State) {
  return [...s.players].sort((a, b) => a.team - b.team || b.score - a.score || b.kos - a.kos)
}
