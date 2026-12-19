import { aim, pt, add, trace, type Pilot, type Point, type Input, type State } from '../../arena.ts'
import { allied } from '../../flags.ts'
import { circuit } from '../../maps/overdrive/definition.ts'
import { hasTrack } from '../../spatial.ts'
import { boarding, crew, openSeat } from '../../vehicles.ts'
import { gap, toward, type Routes } from './routes.ts'
import type { Situation } from './perception.ts'
import type { DriveMemory } from './vehicles.ts'

export function flagGoal(s: State, p: Pilot, enemy: Pilot | undefined, suspended = false) {
  const c = s.ctf!
  const home = c.flags[p.team],
    away = c.flags[1 - p.team]
  if (away.carrier === p.id) return home.home
  const wing = (p.id >> 1) % 2 === 1
  if ((home.dropped || home.carrier >= 0) && (wing || away.carrier >= 0)) return home.p
  if (away.carrier >= 0) {
    const leader = s.players[away.carrier]
    // Hold separate lanes on the way home, even when the carrier turns to fire.
    const forward = toward(leader.p, home.home)
    const side = wing ? 4 : -4
    const screen = add(leader.p, aim(forward, 0), p.id >= 6 ? -5 : 4)
    return add(screen, aim(forward + Math.PI / 2, 0), side)
  }
  // Send the back line forward if repeated attacks have not produced a lead.
  const behind = c.scores[p.team] <= c.scores[1 - p.team]
  const finalPush = behind && s.time < (s.rules?.seconds ?? 360) / 2
  if (p.id >= 6 && !finalPush) {
    if (enemy && gap(enemy.p, home.home) < 36) return enemy.p
    // The usual midfield guard point is in the ravine on Frostline.
    if (suspended) return pt(-5.1 * Math.sign(home.home.z), 0, home.home.z * 0.65)
    return pt(0, 0, home.home.z * 0.76)
  }
  return away.p
}

export function runFlagRoute(
  { state: s, blocks, pilot: p, dt, visible, lead }: Situation,
  i: Input,
  m: DriveMemory,
  goal: Point,
  routes: Routes,
) {
  const enemy = visible?.pilot
  const distance = gap(p.p, goal)
  const carrier = s.ctf!.flags[1 - p.team].carrier === p.id
  const ally = s.players.find(
    (q) =>
      allied(p, q) &&
      !q.dead &&
      q.id !== p.id &&
      q.seat === 'driver' &&
      s.vehicles[q.ride]?.kind === 'buggy' &&
      openSeat(s, q.ride),
  )
  const home = p.team * 2
  const partner = s.players[p.team]
  const wing = p.id === p.team + 2
  const assigned =
    p.id >= 4 && s.vehicles.length > 4 && !carrier && p.id < 6
      ? 4 + p.team
      : ally && gap(ally.p, p.p) < 10
        ? ally.ride
        : wing && !partner.bot && partner.ride < 0
          ? home + 1
          : home
  // Let a human get into the driver's seat before committing to the solo hovercraft.
  if (wing && !partner.bot && partner.ride < 0 && s.time > (s.rules?.seconds ?? 360) - 1.4) {
    i.take = i.fly = false
    i.forward = i.right = 0
    return i
  }
  const vehicle = s.vehicles[assigned]
  const driver = crew(s, assigned, 'driver')
  const board =
    vehicle &&
    !vehicle.wait &&
    !m.onFoot &&
    distance > 13 &&
    gap(vehicle.p, p.p) < 30 &&
    (!driver || (allied(driver, p) && vehicle.kind === 'buggy' && openSeat(s, assigned))) &&
    (!carrier || vehicle.kind !== 'plane') &&
    (p.id < 6 || !!ally)
  m.elapsed = board ? m.elapsed + dt : 0
  if (m.elapsed > 5) {
    m.onFoot = 13
    m.elapsed = 0
  }
  // Send wingmates around the circuit while the lead runner takes the tunnel.
  const side = p.team ? -1 : 1
  const track = hasTrack(blocks)
  const outside = wing && track && !carrier && p.p.z * side > 4 && goal.z * side < -12
  const dest = board ? vehicle.p : outside ? pt(-side * circuit(s.radius).x, 0, 0) : goal
  if (board) {
    i.take = boarding(p, s, blocks)?.index === assigned
    i.fly = gap(p.p, vehicle.p) > 5 && m.elapsed > 2 && p.fuel > 0 && p.p.y < 6
  }
  let course = toward(p.p, dest)
  if (
    board &&
    vehicle.kind === 'skimmer' &&
    (vehicle.p.x - p.p.x) * (p.team ? -1 : 1) > 2 &&
    Math.abs(p.p.z) > s.depth - 9
  )
    course = toward(p.p, pt(vehicle.p.x, 0, (p.team ? -1 : 1) * (s.depth - 4)))
  if (board && vehicle.kind === 'plane' && Math.abs(p.p.x) < 16 && Math.abs(p.p.z) > s.depth - 22)
    course = toward(
      p.p,
      pt(Math.sign(vehicle.p.x) * 17, 0, Math.sign(vehicle.p.z) * (s.depth - 2.3)),
    )
  const waypoint = !board && routes.waypoint(p, dest, dt)
  if (waypoint) course = toward(p.p, waypoint)
  // On the racetrack, follow the route through the underpass. A lateral
  // flank here steers runners into the tall sides of the ramps.
  else if (!board && !s.systems && !track && Math.abs(p.p.z - dest.z) > 12 && distance > 14) {
    const flank = (p.id % 4 < 2 ? 1 : -1) * (p.team ? 1 : -1)
    const x = flank * (s.radius * 0.48 + (p.id >= 4 ? 6 : 0))
    course = toward(p.p, pt(x, 0, p.p.z + Math.sign(dest.z - p.p.z) * 15))
  }
  if (!lead) i.yaw = course
  const move = gap(p.p, dest) > 0.7 ? 1 : 0
  i.forward = Math.cos(course - i.yaw) * move
  i.right = Math.sin(course - i.yaw) * move
  if (!board) {
    const obstruction = trace(add(p.p, pt(0, 0.7)), aim(course, 0), blocks, 2, 0.4) < 2
    const jammed = move && Math.hypot(p.v.x, p.v.z) < 1
    i.fly =
      !!(
        obstruction ||
        jammed ||
        (p.jet && p.p.y < 6 && !s.systems) ||
        (distance < 4 && dest.y > p.p.y + 1)
      ) && p.fuel > 0
    if (!obstruction && (!enemy || carrier) && distance > 12 && !p.dash) i.dash = true
  }
  return i
}
