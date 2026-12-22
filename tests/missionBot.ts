import { add, Game, input, pilotCenterHeight, pt, trace, type Pilot, type Point } from '../src/game'
import { currentObjective, missionPlayers, type Mission } from '../src/campaign/mission'
import { angle, gap, Routes, toward } from '../src/sim/bots/routes'

const tick = 1 / 60
/** An average player: decent aim, some strafing, backs off when hurt. No tactics at all. */
export function playMission(mission: Mission, seed: number, error = 0.09, limit = 900) {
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
  let seconds = 0
  let began = 0
  let step = campaign.objective
  const report: string[] = []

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
  const nearest = (all: Pilot[]) => all.sort((a, b) => gap(a.p, me.p) - gap(b.p, me.p))[0]
  // Sleepers only matter when the goal is to clear them out.
  const awake = () => {
    const goal = currentObjective(campaign)
    return state.players.filter(
      ({ alien, dead }) =>
        alien &&
        !dead &&
        !alien.waiting &&
        (alien.action !== 'sleep' || (goal && 'squad' in goal && goal.squad === alien.squad)),
    )
  }

  function destination(): Point | undefined {
    const goal = currentObjective(campaign)
    if (goal && 'at' in goal) return goal.at
    if (!goal || !('squad' in goal)) return undefined
    const left = state.players.filter(
      (q) => q.alien?.squad === goal.squad && !q.dead && !q.alien.waiting,
    )
    const foe = nearest(left)
    // Nobody can stand inside a tower, so walk up to its foot.
    return foe && { ...foe.p, y: 0, z: foe.p.z + (foe.p.y > 1 ? 4 : 0) }
  }

  function drive() {
    const i = { ...input(), yaw: me.yaw, pitch: me.pitch }
    // A goal without a fight is a walk past sleeping things. Leave them alone.
    const quiet = currentObjective(campaign)?.kind === 'reach'
    const foe = nearest(awake().filter((q) => (!quiet || gap(q.p, me.p) < 7) && sees(q)))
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
    const goal = me.shield < 60 && calm < 7 ? undefined : destination()
    if (!goal || gap(goal, me.p) < 1) return i
    // The planner needs more room than a pilot. Pressed against a wall, shuffle off it first.
    const next = routes.waypoint(me, goal, tick)
    const heading = next ? toward(me.p, next) : sway.z
    i.yaw += Math.max(-0.12, Math.min(0.12, angle(heading - me.yaw)))
    i.pitch *= 0.8
    i.forward = Math.cos(heading - i.yaw)
    i.right = Math.sin(heading - i.yaw)
    return i
  }

  for (; seconds < limit && state.winner === -1; seconds += tick) {
    if (!me.dead) game.inputs[0] = drive()
    game.step(tick)
    if (campaign.objective === step) continue
    const time = Math.round(seconds - began)
    report.push(mission.objectives[step].title + ' ' + time + ' s')
    step = campaign.objective
    began = seconds
  }
  if (state.winner !== 0) {
    const spot = ({ p }: Pilot) => [p.x, p.y, p.z].map((n) => n.toFixed(1)).join(' ')
    const goal = currentObjective(campaign)
    const left = awake().filter((q) => goal && 'squad' in goal && q.alien?.squad === goal.squad)
    report.push('stuck at ' + spot(me) + ' on ' + goal?.title)
    for (const q of left) report.push(q.name + ' ' + q.alien?.action + ' at ' + spot(q))
  }
  return { won: state.winner === 0, seconds: Math.round(seconds), falls: campaign.falls, report }
}
