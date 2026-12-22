import type { Pilot, Point, State } from '../arena.ts'
import type { ArenaDefinition } from '../maps/definition.ts'
import { enlist, perform, promote, type AlienKind, type Boss } from './alien.ts'
import { spoken, type Line } from './cast.ts'

/** Ground on the X/Z plane, given by its centre and full size. */
export type Zone = { x: number; z: number; w: number; d: number }
export const stances = ['forward', 'fallback', 'laststand'] as const
export type Stance = (typeof stances)[number]
export type Member = {
  kind: AlienKind
  at: Point
  yaw: number
  asleep?: boolean
  boss?: Boss
  reserve?: boolean
}
export type Squad = {
  /** Territory per stage of the fight. The minds fill it with firing positions. */
  ground: Record<Stance, Zone[]>
  /** High spots a Stalker jumps between. */
  perches?: Point[]
  members: Member[]
  /** Stays calm until the player comes this close, or shoots. */
  zone?: Zone
  /** Stays away until its objective comes up, then drops in. */
  summoned?: boolean
}
/** The big picture above the fight. A story changes it, and it stays that way. */
export type Scene = {
  /** 1 is a city with its lights on. Below 0.5 it is dark. */
  power: number
  /** The mothership. */
  ship: 'away' | 'here' | 'leaving'
  /** The Sunseed is lit. */
  core: boolean
}
export type Objective = {
  title: string
  hint: string
  /** Players resume here after this objective becomes active. */
  checkpoint: Point
  /** Said over the radio while the player gets on with it. */
  lines?: readonly Line[]
  /** Changes to the scene when this begins. */
  cue?: Partial<Scene>
  /** Gates that open once this is done. */
  opens?: readonly string[]
} & (
  | { kind: 'clear' | 'leader'; squad: number }
  | { kind: 'reach'; at: Point; label: string }
  /** Outlast the clock, or everything the waves send. */
  | { kind: 'hold'; at: Point; label: string; seconds: number; waves: readonly number[] }
  /** One tough enemy. It calls a squad each time it loses a share of its life. */
  | { kind: 'boss'; squad: number; calls: readonly number[] }
  /** Nothing to do but listen. */
  | { kind: 'talk' }
)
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
  /** Order and introduction on the mission board. */
  chapter?: number
  brief?: string
  /** Where and when, for the title card. */
  place?: string
  /** Names on the radar. */
  areas?: readonly { name: string; zone: Zone }[]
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
  /** Squads that should drop in now. */
  summon: number[]
  travel: number
  /** Finish the current objective without doing it. */
  skip: boolean
  freeze: boolean
  safe: boolean
  thoughts: boolean
  /** Draw joints and footprints through the skin. */
  bones: boolean
  /** Draw what each alien can see, remembers and is heading for. */
  plans: boolean
  /** Playback speed of the whole match. */
  pace: number
}
export type Campaign = {
  mission: Mission
  objective: number
  /** Seconds since the current objective began. */
  age: number
  /** Names of the gates that stand open. */
  open: string[]
  scene: Scene
  /** Times the boss has called for help. */
  phase: number
  /** What is being said, how long it stays up, and what comes after it. */
  speech: { line: Line; left: number } | undefined
  queue: Line[]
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
    for (const member of squad.members) {
      const p = players[seat++]
      enlist(p, member.kind, index, !!member.asleep, member.yaw)
      if (member.boss) promote(p, member.boss)
      if (squad.summoned) dismiss(p)
    }
  const campaign: Campaign = {
    mission,
    objective: 0,
    age: 0,
    open: [],
    scene: { power: 1, ship: 'away', core: false },
    phase: 0,
    speech: undefined,
    queue: [],
    elapsed: 0,
    falls: 0,
    station: -1,
    away: mission.squads.map(() => 0),
    orders: {
      revive: [],
      summon: [],
      travel: -1,
      skip: false,
      freeze: false,
      safe: false,
      thoughts: false,
      bones: false,
      plans: false,
      pace: 1,
    },
    squads: mission.squads.map(() => ({ stance: 'forward', losses: 0 })),
  }
  enter(campaign)
  return campaign
}

/** Out of the world until its squad is called. */
function dismiss(p: Pilot) {
  if (!p.alien) return
  p.alien.waiting = true
  p.dead = 1
}

function enter(c: Campaign) {
  c.age = 0
  const goal = currentObjective(c)
  if (!goal) return
  // A fast player overtakes the radio. Old news is dropped, never read out late.
  if (goal.lines) {
    c.queue = [...goal.lines]
    c.speech = undefined
  }
  if (goal.cue) c.scene = { ...c.scene, ...goal.cue }
  if (
    (goal.kind === 'clear' || goal.kind === 'leader' || goal.kind === 'boss') &&
    c.mission.squads[goal.squad].summoned
  )
    c.orders.summon.push(goal.squad)
}

/** A fall restarts a boss fight, or a siege from its first wave. Everything else keeps its progress. */
export function rewind(c: Campaign, players: Pilot[]) {
  const goal = currentObjective(c)
  if (goal?.kind !== 'hold' && goal?.kind !== 'boss') return
  c.age = c.phase = 0
  for (const wave of goal.kind === 'hold' ? goal.waves : goal.calls)
    for (const p of squadOf(players, wave)) dismiss(p)
}

// The last wave lands with a third of the time left, so the end is the hardest part.
const waveTime = ({ seconds, waves }: { seconds: number; waves: readonly number[] }, n: number) =>
  2 + (n * seconds * 0.67) / Math.max(1, waves.length - 1)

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

const routed = (squad: Pilot[]) => squad.every((p) => p.dead && !p.alien?.waiting)

function complete(c: Campaign, goal: Objective, players: Pilot[]) {
  if (goal.kind === 'talk') return !c.speech && c.queue.length === 0
  if (goal.kind === 'hold')
    return (
      c.age >= goal.seconds ||
      (goal.waves.length > 0 && goal.waves.every((wave) => routed(squadOf(players, wave))))
    )
  if (goal.kind === 'reach') {
    const { p, dead } = players[0]
    return !dead && Math.hypot(p.x - goal.at.x, p.z - goal.at.z) < 2.4
  }
  const squad = squadOf(players, goal.squad)
  if (goal.kind === 'boss')
    return squad.every((p) => !p.alien?.boss || (p.dead > 0 && !p.alien.waiting))
  if (squad.some((p) => p.alien?.waiting)) return false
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

// Wounded, it throws its arms up, takes a new shield and calls the next squad.
function rally(c: Campaign, squad: number, calls: readonly number[], players: Pilot[]) {
  const boss = squadOf(players, squad).find((p) => p.alien?.boss)
  if (!boss?.alien || boss.dead || c.phase >= calls.length) return
  if (boss.life / boss.alien.life > 1 - (c.phase + 1) / (calls.length + 1)) return
  c.orders.summon.push(calls[c.phase++])
  boss.shield = Math.max(boss.shield, boss.alien.shield * 0.6)
  perform(boss.alien, 'roar')
}

function speak(c: Campaign, dt: number) {
  if (c.speech && (c.speech.left -= dt) > 0) return
  const line = c.queue.shift()
  c.speech = line && { line, left: spoken(line) }
}

function skip(c: Campaign, goal: Objective, players: Pilot[]) {
  switch (goal.kind) {
    case 'talk': {
      c.speech = undefined
      c.queue = []
      return
    }
    case 'reach': {
      players[0].p = { ...goal.at }
      return
    }
    case 'hold': {
      c.age = goal.seconds
      for (const wave of goal.waves)
        for (const p of squadOf(players, wave)) if (!p.alien?.waiting) p.dead ||= 1
      return
    }
    case 'boss':
    case 'clear':
    case 'leader': {
      for (const p of squadOf(players, goal.squad)) p.dead ||= 1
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
  speak(c, dt)
  const goal = currentObjective(c)
  if (c.orders.skip && goal) {
    c.orders.skip = false
    skip(c, goal, s.players)
  }
  const before = c.age
  c.age += dt
  if (goal?.kind === 'hold')
    for (const [n, wave] of goal.waves.entries()) {
      const due = waveTime(goal, n)
      if (before < due && c.age >= due) c.orders.summon.push(wave)
    }
  if (goal?.kind === 'boss') rally(c, goal.squad, goal.calls, s.players)
  if (goal && complete(c, goal, s.players)) {
    c.objective++
    if (goal.opens) c.open.push(...goal.opens)
    enter(c)
  }
  if (!currentObjective(c)) s.winner = 0
}
