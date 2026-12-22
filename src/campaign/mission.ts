import type { SetPiece } from '../detail.ts'
import type { Pilot, Point, State } from '../arena.ts'
import type { ArenaDefinition } from '../maps/definition.ts'
import { enlist, perform, promote, type AlienKind, type Boss, type Entrance } from './alien.ts'
import { spoken, type Line } from './cast.ts'
import { rubbleName } from './gates.ts'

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
  /** Too scared to fight. */
  meek?: boolean
  /** Dead before the player came. It only sets the scene. */
  body?: boolean
  /** How it comes in when its squad is called. Out of the sky when left out. */
  enter?: Entrance
}
/** The brood only counts as a side of its own on maps where it is wild. */
export type Faction = 'pack' | 'brood'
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
  faction?: Faction
}
/** The big picture above the fight. A story changes it, and it stays that way. */
export type Scene = {
  /** 1 is a city with its lights on. Below 0.5 it is dark. */
  power: number
  /** The mothership. */
  ship: 'away' | 'here' | 'leaving'
  /** The Sunseed is lit. */
  core: boolean
  /** Light per area from 0 to 1, for every area the story has changed. */
  lights?: Record<string, number>
  /** Fires, smoke and red lamps. The place is coming apart. */
  alarm?: boolean
}
export const noises = ['skitter', 'groan', 'knock', 'shutdown', 'screech'] as const
export type Noise = (typeof noises)[number]
export type Item = 'cell' | 'core'
/** Beat a squad, and the others that share its area. */
type Fight = { kind: 'clear' | 'leader'; squad: number; also?: readonly number[] }
/** Squads that come together. A wild brood is a squad of its own, even in a mixed wave. */
type Wave = readonly number[]
type Walk = { kind: 'reach'; at: Point; label: string; item?: Item }
/** Where a fight is, for the marker on an open map. */
type Site = { at: Point; label: string; zone: Zone }
type News = {
  /** Said over the radio while the player gets on with it. */
  lines?: readonly Line[]
  /** Gates that open once this is done. */
  opens?: readonly string[]
  /** Areas whose gates close and whose rubble comes down once this is done. */
  shuts?: readonly string[]
}
/** One step of a branch. */
export type Task = News & {
  hint: string
  /** Players resume here once this is done. */
  resume: Point
  site?: Site
} & (Fight | Walk)
/** One of several goals the player may take in any order. */
export type Branch = { name: string; tasks: readonly Task[] }
export type Objective = {
  title: string
  hint: string
  /** Players resume here after this objective becomes active. */
  checkpoint: Point
  /** Which way they look then. North when left out. */
  yaw?: number
  /** Changes to the scene when this begins. */
  cue?: Partial<Scene>
  /** The first goal of a new act. */
  act?: { number: number; name: string }
  noise?: Noise
  /** Squads that take up their posts when this begins. */
  fills?: readonly number[]
  site?: Site
} & News &
  (
    | Fight
    | Walk
    /** Get there in time. */
    | { kind: 'escape'; at: Point; label: string; seconds: number }
    | { kind: 'any'; branches: readonly Branch[] }
    /** Outlast the clock, or everything the waves send. */
    | { kind: 'hold'; at: Point; label: string; seconds: number; waves: readonly Wave[] }
    /** One tough enemy. It calls a squad each time it loses a share of its life. */
    | { kind: 'boss'; squad: number; calls: readonly Wave[] }
    /** Nothing to do but listen, for as long as it takes. */
    | { kind: 'talk'; seconds?: number }
  )
/** One bay of the proving grounds. It resets whenever the player walks out. */
export type Station = {
  title: string
  hint: string
  /** Leave it out for a bay without aliens. */
  squad?: number
  /** Just outside the bay. The player lands here after a fall. */
  gate: Point
  yaw: number
  zone: Zone
}
/** A named part of the map. The radar shows the name and the view uses the rest. */
export type Area = {
  /** As written in the map file. Stories use it to change the light. */
  id?: string
  name: string
  zone: Zone
  roof?: number
  light?: number
}
/** A model that stands somewhere on the map. Whatever is solid about it is a block of its own. */
export type Prop = {
  model: SetPiece
  at: Point
  /** Radians. */
  turn: number
  tilt: number
  scale: number
  /** Appears when this act begins. */
  act?: number
}
/** A label to read in the world. Its front faces south at yaw 0. */
export type Sign = { text: string; at: Point; yaw: number }
export type Mission = {
  id: string
  title: string
  /** Order and introduction on the mission board. */
  chapter?: number
  brief?: string
  /** Where and when, for the title card. */
  place?: string
  /** Names on the radar. */
  areas?: readonly Area[]
  vents?: readonly Point[]
  props?: readonly Prop[]
  arena: ArenaDefinition
  start: Point
  squads: Squad[]
  objectives: Objective[]
  /** With stations a mission never ends. */
  stations?: Station[]
  signs?: readonly Sign[]
}
/** Requests from the pause menu. The simulation picks them up on its next tick. */
export type Orders = {
  revive: number[]
  /** Squads that should drop in now. */
  summon: number[]
  /** Squads that should quietly take up their posts now. */
  fill: number[]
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
  /** Finished steps per branch of a goal with several parts. */
  branches: number[]
  /** Where the last finished part of such a goal left the player. */
  resume: Point | undefined
  /** Labels of the things that were picked up. */
  taken: string[]
  /** The running act, and when it began. */
  act: { number: number; name: string; at: number } | undefined
  /** Counts up with every noise, so a listener hears a repeat. */
  noise: { kind: Noise; count: number } | undefined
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
      recruit(p, member, index, squad.faction)
      if (squad.summoned) dismiss(p)
      if (member.body) {
        p.dead = 1
        bury(p)
      }
    }
  const campaign: Campaign = {
    mission,
    objective: 0,
    branches: [],
    resume: undefined,
    taken: [],
    act: undefined,
    noise: undefined,
    age: 0,
    open: rubble(mission),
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
      fill: [],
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

/** Every rubble pile on the map. They all start out overhead. */
const rubble = ({ areas = [] }: Mission) => areas.flatMap(({ id }) => (id ? [rubbleName(id)] : []))

export function recruit(p: Pilot, member: Member, squad: number, faction: Faction = 'pack') {
  enlist(p, member.kind, squad, !!member.asleep, member.yaw)
  if (member.boss) promote(p, member.boss)
  if (p.alien && member.meek) p.alien.meek = true
  if (faction === 'brood') p.team = 2
}

/** Out of the world until its squad is called. */
function dismiss(p: Pilot) {
  if (!p.alien) return
  p.alien.waiting = true
  p.alien.due = Infinity
  p.dead = 1
}
/** Nothing gets this body up again. */
export function bury({ alien }: Pilot) {
  if (!alien) return
  alien.husk = 0
  alien.buried = true
}

/** Everything that changes in the world when a goal begins. */
function stage(c: Campaign, goal: Objective) {
  if (goal.act) c.act = { ...goal.act, at: c.elapsed }
  const { cue } = goal
  if (!cue) return
  const lights = cue.lights && { ...c.scene.lights, ...cue.lights }
  c.scene = { ...c.scene, ...cue, ...(lights && { lights }) }
}
/** Names of everything that stands open after a goal. Shutting an area drops its rubble too. */
export function reopen(
  open: readonly string[],
  opens: readonly string[] = [],
  shuts: readonly string[] = [],
) {
  const fallen = new Set(shuts.flatMap((area) => [area, rubbleName(area)]))
  return [...open.filter((name) => !fallen.has(name)), ...opens]
}
/** Everything that changes when a goal, or one part of it, is done. */
function settle(c: Campaign, { opens = [], shuts = [] }: News) {
  c.open = reopen(c.open, opens, shuts)
}

function enter(c: Campaign) {
  c.age = 0
  c.resume = undefined
  const goal = currentObjective(c)
  c.branches = goal?.kind === 'any' ? goal.branches.map(() => 0) : []
  if (!goal) return
  // A fast player overtakes the radio. Old news is dropped, never read out late.
  if (goal.lines) {
    c.queue = [...goal.lines]
    c.speech = undefined
  }
  if (goal.kind === 'any')
    for (const { tasks } of goal.branches) c.queue.push(...(tasks[0]?.lines ?? []))
  stage(c, goal)
  if (goal.noise) c.noise = { kind: goal.noise, count: (c.noise?.count ?? 0) + 1 }
  const fills = goal.fills ?? []
  c.orders.fill.push(...fills)
  if (goal.kind === 'clear' || goal.kind === 'leader' || goal.kind === 'boss')
    c.orders.summon.push(
      ...(goal.kind === 'boss' ? [goal.squad] : squadsOf(goal)).filter(
        (squad) => c.mission.squads[squad].summoned && !filled(c.mission, squad),
      ),
    )
}
/** Refilled squads are already standing there. Everyone else has to be called in. */
const filled = ({ objectives }: Mission, squad: number) =>
  objectives.some(({ fills = [] }) => fills.includes(squad))

/** All squads a goal asks the player to beat, over all of its parts. */
export function squadsOf(goal: Objective | Task): readonly number[] {
  switch (goal.kind) {
    case 'clear':
    case 'leader': {
      return [goal.squad, ...(goal.also ?? [])]
    }
    case 'boss': {
      return [goal.squad, ...goal.calls.flat()]
    }
    case 'hold': {
      return goal.waves.flat()
    }
    case 'any': {
      return goal.branches.flatMap(({ tasks }) => tasks.flatMap((task) => squadsOf(task)))
    }
    case 'reach':
    case 'escape':
    case 'talk': {
      return []
    }
  }
}

/** Starts at a later act, as if everything before it had been done. */
export function jumpToAct(c: Campaign, players: Pilot[], act: number) {
  const { objectives } = c.mission
  const first = objectives.findIndex((goal) => goal.act?.number === act)
  if (first < 1) return
  const passed = objectives.slice(0, first)
  const beaten = new Set(passed.flatMap((goal) => squadsOf(goal)))
  c.orders.summon = []
  c.orders.fill = []
  for (const goal of passed) {
    stage(c, goal)
    settle(c, goal)
    if (goal.kind === 'reach' && goal.item) c.taken.push(goal.label)
    c.orders.fill.push(...(goal.fills ?? []).filter((squad) => !beaten.has(squad)))
    if (goal.kind !== 'any') continue
    for (const task of goal.branches.flatMap(({ tasks }) => tasks)) {
      settle(c, task)
      if (task.kind === 'reach' && task.item) c.taken.push(task.label)
    }
  }
  for (const p of players) {
    if (!p.alien || p.alien.waiting || !beaten.has(p.alien.squad)) continue
    p.dead = 1
    bury(p)
  }
  c.objective = first
  c.queue = []
  c.speech = undefined
  enter(c)
  const [player] = players
  const { at, yaw } = checkpoint(c)
  player.p = { ...at }
  player.yaw = yaw
}

/** A fall restarts a boss fight, or a siege from its first wave. Everything else keeps its progress. */
export function rewind(c: Campaign, players: Pilot[]) {
  const goal = currentObjective(c)
  if (goal?.kind === 'escape') c.age = 0
  if (goal?.kind !== 'hold' && goal?.kind !== 'boss') return
  c.age = c.phase = 0
  for (const wave of (goal.kind === 'hold' ? goal.waves : goal.calls).flat())
    for (const p of squadOf(players, wave)) dismiss(p)
}

// The last wave lands with a third of the time left, so the end is the hardest part.
const waveTime = ({ seconds, waves }: { seconds: number; waves: readonly Wave[] }, n: number) =>
  2 + (n * seconds * 0.67) / Math.max(1, waves.length - 1)

export const squadOf = (players: Pilot[], squad: number) =>
  players.filter((p) => p.alien?.squad === squad)

export const currentObjective = (c: Campaign): Objective | undefined =>
  c.mission.objectives[c.objective]

/** Where a fallen player comes back, and which way they look. */
export function checkpoint(c: Campaign) {
  const station = c.mission.stations?.[c.station]
  if (station) return { at: station.gate, yaw: station.yaw }
  const goal = currentObjective(c)
  return { at: c.resume ?? goal?.checkpoint ?? c.mission.start, yaw: goal?.yaw ?? 0 }
}

const routed = (squad: Pilot[]) => squad.every((p) => p.dead && !p.alien?.waiting)

/** A driver reaches a mark with the bonnet, not with the seat. */
const arrived = ({ p, dead, ride }: Pilot, at: Point) =>
  !dead && Math.hypot(p.x - at.x, p.z - at.z) < (ride < 0 ? 2.4 : 4.5)

function complete(c: Campaign, goal: Objective | Task, players: Pilot[]) {
  if (goal.kind === 'talk') return !c.speech && c.queue.length === 0 && c.age >= (goal.seconds ?? 0)
  if (goal.kind === 'any')
    return goal.branches.every(({ tasks }, index) => c.branches[index] >= tasks.length)
  if (goal.kind === 'hold')
    return (
      c.age >= goal.seconds ||
      (goal.waves.length > 0 && goal.waves.flat().every((wave) => routed(squadOf(players, wave))))
    )
  if (goal.kind === 'reach' || goal.kind === 'escape') return arrived(players[0], goal.at)
  if (goal.kind === 'boss')
    return squadOf(players, goal.squad).every(
      (p) => !p.alien?.boss || (p.dead > 0 && !p.alien.waiting),
    )
  const squad = squadsOf(goal).flatMap((index) => squadOf(players, index))
  if (squad.some((p) => p.alien?.waiting)) return false
  return squad.every((p) => p.dead || (goal.kind === 'leader' && p.alien?.kind !== 'alpha'))
}

/** Parts of a goal move on by themselves. A finished one also moves the checkpoint. */
function advanceBranches(c: Campaign, branches: readonly Branch[], players: Pilot[]) {
  for (const [index, { tasks }] of branches.entries()) {
    const task = tasks[c.branches[index]]
    if (!task || !complete(c, task, players)) continue
    c.branches[index]++
    c.resume = task.resume
    settle(c, task)
    if (task.kind === 'reach' && task.item) c.taken.push(task.label)
    c.queue.push(...(tasks[c.branches[index]]?.lines ?? []))
  }
}
/** What is left to do in each part of the current goal. */
export function openTasks(c: Campaign) {
  const goal = currentObjective(c)
  if (goal?.kind !== 'any') return []
  return goal.branches.map(({ name, tasks }, index) => ({
    name,
    done: c.branches[index],
    steps: tasks.length,
    task: tasks.at(c.branches[index]),
  }))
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
    if (station.squad === undefined) continue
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
function rally(c: Campaign, squad: number, calls: readonly Wave[], players: Pilot[]) {
  const boss = squadOf(players, squad).find((p) => p.alien?.boss)
  if (!boss?.alien || boss.dead || c.phase >= calls.length) return
  if (boss.life / boss.alien.life > 1 - (c.phase + 1) / (calls.length + 1)) return
  c.orders.summon.push(...calls[c.phase++])
  boss.shield = Math.max(boss.shield, boss.alien.shield * 0.6)
  perform(boss.alien, 'roar')
}

function speak(c: Campaign, dt: number) {
  if (c.speech && (c.speech.left -= dt) > 0) return
  const line = c.queue.shift()
  c.speech = line && { line, left: spoken(line) }
}

function skip(c: Campaign, goal: Objective | Task, players: Pilot[]) {
  switch (goal.kind) {
    case 'talk': {
      c.speech = undefined
      c.queue = []
      c.age = Math.max(c.age, goal.seconds ?? 0)
      return
    }
    case 'any': {
      // One part at a time, because the player can only stand in one place.
      const next = openTasks(c).find(({ task }) => task)
      if (next?.task) skip(c, next.task, players)
      return
    }
    case 'reach':
    case 'escape': {
      players[0].p = { ...goal.at }
      players[0].ride = -1
      return
    }
    case 'hold': {
      c.age = goal.seconds
      for (const wave of goal.waves.flat())
        for (const p of squadOf(players, wave)) if (!p.alien?.waiting) p.dead ||= 1
      return
    }
    case 'boss':
    case 'clear':
    case 'leader': {
      const squads = goal.kind === 'boss' ? [goal.squad] : squadsOf(goal)
      for (const index of squads) for (const p of squadOf(players, index)) p.dead ||= 1
    }
  }
}

/** The clock ran out. It costs the player a fall, never the mission. */
function tooSlow(player: Pilot, s: State) {
  if (player.dead) return
  Object.assign(player, { dead: 2.7, life: 0, shield: 0, ride: -1, cockpit: false, seat: 'driver' })
  s.feed = 'Too slow!'
  s.feedTime = 2.6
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
  // Nobody dies during the last words. The mission is already won.
  if (goal?.kind === 'talk' && !c.mission.objectives[c.objective + 1])
    s.players[0].immune = Math.max(s.players[0].immune, 0.2)
  const before = c.age
  c.age += dt
  if (goal?.kind === 'hold')
    for (const [n, wave] of goal.waves.entries()) {
      const due = waveTime(goal, n)
      if (before < due && c.age >= due) c.orders.summon.push(...wave)
    }
  if (goal?.kind === 'boss') rally(c, goal.squad, goal.calls, s.players)
  if (goal?.kind === 'any') advanceBranches(c, goal.branches, s.players)
  if (goal && complete(c, goal, s.players)) {
    c.objective++
    settle(c, goal)
    if (goal.kind === 'reach' && goal.item) c.taken.push(goal.label)
    enter(c)
  } else if (goal?.kind === 'escape' && c.age >= goal.seconds) tooSlow(s.players[0], s)
  if (!currentObjective(c)) s.winner = 0
}
