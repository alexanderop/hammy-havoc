import { award } from './report.ts'
import { around } from './spatial.ts'
import { pt, type Block, type Pilot, type Point, type State } from './arena.ts'
import { floorHeight } from './basinLayout.ts'

export const teams = ['Red', 'Blue']
export const teamColors = ['#ff625e', '#53bcff']
export const capturesToWin = 3
export const flagReturnTime = 15
export const side = (id: number) => id % 2
export const teamRosterSize = (players: number) => Math.max(4, Math.ceil(players / 2) * 2)
export const allied = (a: Pilot, b: Pilot) => a.team >= 0 && a.team === b.team
export const won = (s: State, id: number) =>
  s.winner === (s.ctf || s.teamScores || s.escort ? side(id) : id)

export function createFlags(depth: number, inset: number) {
  const flags = [1, -1].map((sign) => {
    const home = pt(0, 0, (depth - inset) * sign)
    return { home, p: { ...home }, carrier: -1, dropped: 0 }
  })
  return { flags, scores: [0, 0], message: '', notice: 0, overtime: false, event: 0 }
}
export type FlagMatch = ReturnType<typeof createFlags>
type Flag = FlagMatch['flags'][number]
export function teamSpawn(depth: number, id: number) {
  const sign = side(id) ? -1 : 1
  return pt([0, -3.3, 3.3, 6.1][Math.floor(id / 2)] * sign, 0, (depth - 2.8) * sign)
}
export function placeTeammate(p: Pilot, atBase = true) {
  p.team = side(p.id)
  if (atBase) p.yaw = p.team ? Math.PI : 0
}
function notice(c: FlagMatch, message: string) {
  c.message = message
  c.notice = 2.4
  c.event++
}
function reset(flag: Flag) {
  flag.p = { ...flag.home }
  flag.carrier = -1
  flag.dropped = 0
}
export function dropFlag(s: State, p: Pilot, blocks: Block[]) {
  const c = s.ctf
  if (!c) return
  const flag = c.flags[1 - p.team]
  if (flag.carrier !== p.id) return
  flag.p = restingPoint(p.p, blocks)
  if (flag.p.y < 0) {
    reset(flag)
    notice(c, teams[1 - p.team] + ' flag returned')
    return
  }
  flag.carrier = -1
  flag.dropped = flagReturnTime
  notice(c, teams[1 - p.team] + ' flag dropped')
}

export function settleFlags(state: State, blocks: Block[]) {
  for (const flag of state.ctf?.flags ?? []) if (flag.dropped) flag.p = restingPoint(flag.p, blocks)
}

function restingPoint(position: Point, blocks: Block[]) {
  const { x, y, z } = position
  let ground = floorHeight(blocks, x, z)
  for (const b of around(blocks, position, 0)) {
    if (b.h <= y + 0.3 && Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2)
      ground = Math.max(ground, b.h)
  }
  return pt(x, ground, z)
}

function touching(a: Point, b: Point) {
  return Math.abs(a.y - b.y) < 2.5 && Math.hypot(a.x - b.x, a.z - b.z) < 2.65
}

export function updateFlags(s: State, blocks: Block[], dt: number) {
  const c = s.ctf!
  c.notice = Math.max(0, c.notice - dt)
  const ready = s.players.filter(
    (p) => !p.dead && !s.vehicles[p.ride]?.mech && s.vehicles[p.ride]?.kind !== 'plane',
  )
  // Resolve both returns before checking either team's capture.
  for (const [team, flag] of c.flags.entries()) {
    if (flag.carrier >= 0) {
      const rider = s.players[flag.carrier]
      if (rider.dead) dropFlag(s, rider, blocks)
      else flag.p = { ...rider.p }
      continue
    }
    const here = ready.filter((p) => touching(p.p, flag.p))
    if (flag.dropped && ((flag.dropped -= dt) <= 0 || here.some((p) => p.team === team))) {
      reset(flag)
      notice(c, teams[team] + ' flag returned')
      continue
    }
    const thief = here.find((p) => p.team !== team)
    if (thief) {
      flag.carrier = thief.id
      flag.p = { ...thief.p }
      flag.dropped = thief.immune = 0
      notice(c, thief.name + ' took the ' + teams[team] + ' flag')
    }
  }
  for (const [team, home] of c.flags.entries()) {
    const stolen = c.flags[1 - team]
    if (home.dropped || home.carrier >= 0 || stolen.carrier < 0 || !touching(stolen.p, home.home))
      continue
    const scorer = s.players[stolen.carrier]
    scorer.score++
    award(scorer, 'capture')
    c.scores[team]++
    notice(c, teams[team] + ' scored · ' + scorer.name)
    reset(stolen)
    if (c.scores[team] >= (s.rules?.target ?? capturesToWin) || c.overtime) s.winner = team
  }
  if (s.time > 0 || s.winner !== -1) return
  if (c.scores[0] !== c.scores[1]) s.winner = c.scores[0] > c.scores[1] ? 0 : 1
  else if (c.overtime) s.winner = -2
  else {
    c.overtime = true
    s.time = 60
    notice(c, 'Overtime · Next capture wins')
  }
}
