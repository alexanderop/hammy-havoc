import { add, Game, input, pilotCenterHeight, pt, trace, type Pilot, type Point } from '../src/game'
import {
  currentObjective,
  missionPlayers,
  openTasks,
  squadsOf,
  type Mission,
} from '../src/campaign/mission'
import { angle, gap, Routes, toward } from '../src/sim/bots/routes'

const tick = 1 / 60
type Habits = {
  error?: number
  limit?: number
  /** Which part of an any-order goal it does first. */
  first?: number
  /** Act to start at. */
  act?: number
}
/** Average hands for a match that somebody else steps. It never looks at anything a player cannot. */
export function createBot(
  game: Game,
  seed: number,
  { error = 0.09, first = 0 }: Pick<Habits, 'error' | 'first'> = {},
) {
  const { state, blocks } = game
  const [me] = state.players
  const campaign = state.campaign!
  const routes = new Routes(state, blocks)
  let dice = seed * 9301 + 7
  const random = () => (dice = (dice * 16_807) % 2_147_483_647) / 2_147_483_647 - 0.5
  let sway = pt()
  let side = 1
  let change = 0
  let calm = 9

  const sees = (q: Pilot) => {
    const eye = add(me.p, pt(0, pilotCenterHeight(me) * 1.6))
    const body = add(q.p, pt(0, pilotCenterHeight(q)))
    const far = Math.hypot(body.x - eye.x, body.y - eye.y, body.z - eye.z)
    const way = {
      x: (body.x - eye.x) / far,
      y: (body.y - eye.y) / far,
      z: (body.z - eye.z) / far,
    }
    return far < 42 && trace(eye, way, blocks, far) > far - 0.6
  }
  /** Nothing but floor between here and there. The planner has no waypoint to offer then. */
  const open = (at: Point) => {
    const far = Math.max(0.01, gap(me.p, at))
    const way = { x: (at.x - me.p.x) / far, y: 0, z: (at.z - me.p.z) / far }
    return trace(add(me.p, pt(0, 0.3)), way, blocks, far, 0.5) >= far - 0.6
  }
  const nearest = (all: Pilot[]) => all.sort((a, b) => gap(a.p, me.p) - gap(b.p, me.p))[0]
  /** The one thing to do now. In an any-order goal the preferred part comes first. */
  const errand = () => {
    const goal = currentObjective(campaign)
    if (goal?.kind !== 'any') return goal
    const parts = openTasks(campaign)
    return [...parts.slice(first), ...parts.slice(0, first)].find(({ task }) => task)?.task
  }
  const wanted = (q: Pilot) => {
    const goal = errand()
    return !!goal && !!q.alien && squadsOf(goal).includes(q.alien.squad)
  }
  // Sleepers only matter when the goal is to clear them out.
  const awake = () =>
    state.players.filter(
      (q) =>
        q.alien &&
        !q.dead &&
        !q.alien.waiting &&
        !q.alien.meek &&
        (q.alien.action !== 'sleep' || wanted(q)),
    )

  function destination(): Point | undefined {
    const goal = errand()
    if (goal && 'at' in goal) return goal.at
    const left = state.players.filter((q) => wanted(q) && !q.dead && !q.alien?.waiting)
    const foe = nearest(left)
    // Nobody can stand inside a tower, so walk up to its foot.
    return foe && { ...foe.p, y: 0, z: foe.p.z + (foe.p.y > 1 ? 4 : 0) }
  }

  function finish(i: ReturnType<typeof input>, body: Pilot) {
    i.yaw += Math.max(-0.12, Math.min(0.12, angle(toward(me.p, body.p) - me.yaw)))
    i.pitch = Math.atan2(0.4 - me.p.y - pilotCenterHeight(me) * 1.6, Math.max(1, gap(body.p, me.p)))
    i.fire = Math.abs(angle(toward(me.p, body.p) - me.yaw)) < 0.06
    return i
  }

  function drive() {
    const i = { ...input(), yaw: me.yaw, pitch: me.pitch }
    // A goal without a fight is a walk past sleeping things. Leave them alone.
    const kind = errand()?.kind
    const quiet = kind === 'reach' || kind === 'escape'
    const foe = nearest(
      awake().filter((q) => (!quiet || gap(q.p, me.p) < (kind === 'escape' ? 2.5 : 7)) && sees(q)),
    )
    calm = foe ? 0 : calm + tick
    change -= tick
    if (change < 0) {
      change = 0.95 + random() * 0.9
      side = random() < 0 ? -1 : 1
      sway = pt(random() * error, random() * error * 0.6, random() * 2 * Math.PI)
    }
    const slot = me.slots[me.slot]
    if (!slot.ammo) i.reload = !me.reload
    // Weapons lie around everywhere. Assume a player picks one up in time.
    if (!slot.ammo && !slot.reserve) slot.reserve = 96
    if (foe) {
      const away = gap(foe.p, me.p)
      const turn = angle(toward(me.p, foe.p) + sway.x - me.yaw)
      const rise = foe.p.y + pilotCenterHeight(foe) * 1.1 - me.p.y - pilotCenterHeight(me) * 1.6
      i.yaw += Math.max(-0.083, Math.min(0.083, turn * 0.2))
      i.pitch += (Math.atan2(rise, away) + sway.y - me.pitch) * 0.2
      i.fire = Math.abs(turn) < 0.12
      i.melee = away < 2.4
      i.right = side
      i.forward = me.shield < 20 ? -1 : away > 13 ? 0.7 : away < 6 ? -0.8 : 0
      return i
    }
    // A body on the floor is only safe once it is in pieces.
    const husk = nearest(state.players.filter((q) => q.alien?.husk && gap(q.p, me.p) < 9))
    if (husk && kind !== 'escape') return finish(i, husk)
    const goal = me.shield < 60 && calm < 7 && kind !== 'escape' ? undefined : destination()
    if (!goal || gap(goal, me.p) < 1) return i
    // The planner needs more room than a pilot. Pressed against a wall, shuffle off it first.
    const next = routes.waypoint(me, goal, tick) ?? (open(goal) ? goal : undefined)
    const heading = next ? toward(me.p, next) : sway.z
    i.yaw += Math.max(-0.12, Math.min(0.12, angle(heading - me.yaw)))
    i.pitch *= 0.8
    i.sprint = kind === 'escape'
    i.forward = Math.cos(heading - i.yaw)
    i.right = Math.sin(heading - i.yaw)
    return i
  }
  return { drive, awake, wanted }
}

/** An average player: decent aim, some strafing, backs off when hurt. No tactics at all. */
export function playMission(
  mission: Mission,
  seed: number,
  { error = 0.09, limit = 900, first = 0, act = 1 }: Habits = {},
) {
  const game = new Game(
    {
      map: 1,
      mode: 0,
      level: 1,
      skin: 0,
      name: 'Bot',
      room: '',
      online: false,
      players: missionPlayers(mission),
    },
    mission.arena,
    seed,
    () => 0.5,
    mission,
  )
  game.startAct(act)
  const { drive, awake, wanted } = createBot(game, seed, { error, first })
  const { state } = game
  const [me] = state.players
  const campaign = state.campaign!
  let seconds = 0
  let began = 0
  let step = campaign.objective
  let fallen = 0
  const report: string[] = []

  for (; seconds < limit && state.winner === -1; seconds += tick) {
    if (!me.dead) game.inputs[0] = drive()
    game.step(tick)
    if (campaign.objective === step) continue
    const time = Math.round(seconds - began)
    report.push(
      mission.objectives[step].title + ' ' + time + ' s, ' + (campaign.falls - fallen) + ' falls',
    )
    fallen = campaign.falls
    step = campaign.objective
    began = seconds
  }
  if (state.winner !== 0) {
    const spot = ({ p }: Pilot) => [p.x, p.y, p.z].map((n) => n.toFixed(1)).join(' ')
    const goal = currentObjective(campaign)
    const left = awake().filter((q) => wanted(q))
    report.push('stuck at ' + spot(me) + ' on ' + goal?.title)
    for (const q of left) report.push(q.name + ' ' + q.alien?.action + ' at ' + spot(q))
  }
  return { won: state.winner === 0, seconds: Math.round(seconds), falls: campaign.falls, report }
}
