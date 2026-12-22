import type { Pilot, Point, State } from '../arena.ts'
import type { ArenaDefinition } from '../maps/definition.ts'
import { enlist, type AlienKind } from './alien.ts'

/** Ground on the X/Z plane, given by its centre and full size. */
export type Zone = { x: number; z: number; w: number; d: number }
export const stances = ['forward', 'fallback', 'laststand'] as const
export type Stance = (typeof stances)[number]
export type Member = {
  kind: AlienKind
  at: Point
  yaw: number
  asleep?: boolean
  reserve?: boolean
}
export type Squad = {
  /** Territory per stage of the fight. The minds fill it with firing positions. */
  ground: Record<Stance, Zone[]>
  /** High spots a Stalker jumps between. */
  perches?: Point[]
  members: Member[]
}
export type Objective = {
  title: string
  hint: string
  /** Players resume here after this objective becomes active. */
  checkpoint: Point
} & ({ kind: 'clear' | 'leader'; squad: number } | { kind: 'reach'; at: Point; label: string })
/** One bay of the proving grounds. It resets whenever the player walks out. */
export type Station = {
  title: string
  hint: string
  squad: number
  /** Just outside the bay. The player lands here after a fall. */
  gate: Point
  yaw: number
  zone: Zone
}
export type Mission = {
  id: string
  title: string
  arena: ArenaDefinition
  start: Point
  squads: Squad[]
  objectives: Objective[]
  /** With stations a mission never ends. */
  stations?: Station[]
}
/** Requests from the pause menu. The simulation picks them up on its next tick. */
export type Orders = {
  revive: number[]
  travel: number
  freeze: boolean
  safe: boolean
  thoughts: boolean
}
export type Campaign = {
  mission: Mission
  objective: number
  elapsed: number
  falls: number
  station: number
  /** Seconds since the player left each disturbed bay. */
  away: number[]
  orders: Orders
  squads: { stance: Stance; losses: number }[]
}

export const missionPlayers = (mission: Mission) =>
  1 + mission.squads.reduce((count, squad) => count + squad.members.length, 0)

export function missionStarts(squads: Squad[], player: Point) {
  return [player, ...squads.flatMap((squad) => squad.members.map((member) => member.at))]
}

export function deploy(mission: Mission, players: Pilot[]): Campaign {
  players[0].team = 0
  let seat = 1
  for (const [index, squad] of mission.squads.entries())
    for (const member of squad.members)
      enlist(players[seat++], member.kind, index, !!member.asleep, member.yaw)
  return {
    mission,
    objective: 0,
    elapsed: 0,
    falls: 0,
    station: -1,
    away: mission.squads.map(() => 0),
    orders: { revive: [], travel: -1, freeze: false, safe: false, thoughts: false },
    squads: mission.squads.map(() => ({ stance: 'forward', losses: 0 })),
  }
}

export const squadOf = (players: Pilot[], squad: number) =>
  players.filter((p) => p.alien?.squad === squad)

export const currentObjective = (c: Campaign): Objective | undefined =>
  c.mission.objectives[c.objective]

/** Where a fallen player comes back, and which way they look. */
export function checkpoint(c: Campaign) {
  const station = c.mission.stations?.[c.station]
  if (station) return { at: station.gate, yaw: station.yaw }
  return { at: currentObjective(c)?.checkpoint ?? c.mission.start, yaw: 0 }
}

function complete(goal: Objective, players: Pilot[]) {
  if (goal.kind === 'reach') {
    const { p, dead } = players[0]
    return !dead && Math.hypot(p.x - goal.at.x, p.z - goal.at.z) < 2.4
  }
  const squad = squadOf(players, goal.squad)
  return squad.every((p) => p.dead || (goal.kind === 'leader' && p.alien?.kind !== 'alpha'))
}

export const inside = (p: Point, { x, z, w, d }: Zone, margin = 0) =>
  Math.abs(p.x - x) < w / 2 + margin && Math.abs(p.z - z) < d / 2 + margin

// A bay belongs to the player from the moment they enter until they have been
// gone for a while. Then it quietly goes back to how it started.
function visit(s: State, c: Campaign, stations: Station[], dt: number) {
  const player = s.players[0]
  if (player.dead) return
  const here = stations.findIndex((station) => inside(player.p, station.zone))
  if (here !== -1) c.station = here
  for (const [index, station] of stations.entries()) {
    const disturbed = squadOf(s.players, station.squad).some(
      (p) => p.dead || (p.alien?.action !== 'guard' && p.alien?.action !== 'sleep'),
    )
    if (!disturbed || inside(player.p, station.zone, 6)) c.away[index] = 0
    else if ((c.away[index] += dt) > 5) {
      c.away[index] = 0
      c.orders.revive.push(station.squad)
      if (c.station === index) c.station = -1
    }
  }
}

export function advanceMission(s: State, dt: number) {
  const c = s.campaign
  if (!c || s.winner !== -1) return
  c.elapsed += dt
  for (const [index, squad] of c.squads.entries()) {
    const members = squadOf(s.players, index)
    squad.losses = members.filter((p) => p.dead).length
    const alive = 1 - squad.losses / members.length
    squad.stance = alive > 0.75 ? 'forward' : alive >= 0.5 ? 'fallback' : 'laststand'
  }
  const { stations } = c.mission
  if (stations) {
    visit(s, c, stations, dt)
    return
  }
  const goal = currentObjective(c)
  if (goal && complete(goal, s.players)) c.objective++
  if (!currentObjective(c)) s.winner = 0
}
