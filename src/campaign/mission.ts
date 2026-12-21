import type { Pilot, Point, State } from '../arena.ts'
import type { ArenaDefinition } from '../maps/definition.ts'
import { enlist, type AlienKind } from './alien.ts'

export type Squad = {
  /** Forward ground it wants to hold. */
  attack: Point[]
  /** Where it collapses to after losses. */
  defend: Point[]
  retreatAfter: number
  members: { kind: AlienKind; at: Point; yaw: number; asleep?: boolean }[]
}
export type Objective = {
  title: string
  hint: string
  /** Players resume here after this objective becomes active. */
  checkpoint: Point
} & ({ kind: 'clear' | 'leader'; squad: number } | { kind: 'reach'; at: Point; label: string })
export type Mission = {
  id: string
  title: string
  arena: ArenaDefinition
  squads: Squad[]
  objectives: Objective[]
}
export type Campaign = {
  mission: Mission
  objective: number
  elapsed: number
  falls: number
  squads: { stance: 'attack' | 'defend'; losses: number }[]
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
    squads: mission.squads.map(() => ({ stance: 'attack', losses: 0 })),
  }
}

export const squadOf = (players: Pilot[], squad: number) =>
  players.filter((p) => p.alien?.squad === squad)

export const currentObjective = (c: Campaign): Objective | undefined =>
  c.mission.objectives[c.objective]

function complete(goal: Objective, players: Pilot[]) {
  if (goal.kind === 'reach') {
    const { p, dead } = players[0]
    return !dead && Math.hypot(p.x - goal.at.x, p.z - goal.at.z) < 2.4
  }
  const squad = squadOf(players, goal.squad)
  return squad.every((p) => p.dead || (goal.kind === 'leader' && p.alien?.kind !== 'alpha'))
}

export function advanceMission(s: State, dt: number) {
  const c = s.campaign
  if (!c || s.winner !== -1) return
  c.elapsed += dt
  for (const [index, squad] of c.squads.entries()) {
    squad.losses = squadOf(s.players, index).filter((p) => p.dead).length
    if (squad.losses >= c.mission.squads[index].retreatAfter) squad.stance = 'defend'
  }
  const goal = currentObjective(c)
  if (goal && complete(goal, s.players)) c.objective++
  if (!currentObjective(c)) s.winner = 0
}
