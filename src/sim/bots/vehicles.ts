import {
  aim,
  pt,
  trace,
  pilotCenterHeight,
  clamp,
  type Pilot,
  type Point,
  type Input,
  type State,
} from '../../arena.ts'
import { allied } from '../../flags.ts'
import { nearby } from '../../spatial.ts'
import { crew, rides, canShoot } from '../../vehicles.ts'
import { gap, toward, angle, type Routes } from './routes.ts'
import type { Situation } from './perception.ts'

export function driveMemory(p: Pilot) {
  return { anchor: { ...p.p }, elapsed: 0, stalled: 0, onFoot: 0, steer: p.yaw, nextTurn: 0 }
}
export type DriveMemory = ReturnType<typeof driveMemory>

function route(s: State, routes: Routes, p: Pilot, goal: Point, radius: number) {
  const origin = pt(p.p.x, 1, p.p.z)
  const waypoint = routes.vehicle(p, goal, radius)
  const course = toward(p.p, waypoint),
    reach = Math.min(19, gap(p.p, waypoint))
  const range = reach + radius
  const obstacles = nearby(
    routes.blocks,
    origin.x - range,
    origin.z - range,
    origin.x + range,
    origin.z + range,
  ).filter(
    (b) =>
      !b.bottom &&
      Math.abs(origin.x - b.x) <= b.w / 2 + range &&
      Math.abs(origin.z - b.z) <= b.d / 2 + range,
  )
  let heading = course,
    best = -Infinity
  // Probe a fan along the route, including parked vehicles. Bias toward
  // the right so opposing vehicles don't turn into one another.
  for (const delta of [0, 0.38, -0.38, 0.8, -0.8, 1.3, -1.3, 1.7, -1.7, 2.2, -2.2]) {
    const dir = aim(course + delta, 0)
    let clear = trace(origin, dir, obstacles, reach, radius)
    for (const [index, v] of s.vehicles.entries()) {
      if (index === p.ride || v.wait || v.p.y > 4) continue
      const dx = v.p.x - origin.x,
        dz = v.p.z - origin.z
      const along = dir.x * dx + dir.z * dz
      if (along > 0 && Math.abs(dir.x * dz - dir.z * dx) < rides[v.kind].radius + radius + 0.2)
        clear = Math.min(clear, Math.max(0, along - rides[v.kind].radius - radius))
    }
    const score = clear * (0.67 + 0.33 * Math.cos(delta)) - Math.abs(delta) * 1.5
    if (score > best) {
      best = score
      heading = course + delta
    }
    if (!delta && clear >= reach - 0.01) break
  }
  return heading
}

export function driveVehicle(
  { state: s, pilot: p, visible, target, lead, dt }: Situation,
  i: Input,
  m: DriveMemory,
  goal: Point,
  routes: Routes,
) {
  const ride = s.vehicles[p.ride]
  const flags = s.ctf?.flags
  const carrier = flags?.[1 - p.team].carrier === p.id
  const distance = gap(p.p, goal)
  const enemy = visible?.pilot
  i.yaw = lead ? toward(p.p, lead) : p.yaw
  const plane = ride.kind === 'plane'
  // If both flags are stolen, a crew cannot score by parking on the stand.
  // Leave the carrier at home and release the vehicle to chase the other flag.
  if (
    carrier &&
    flags[p.team].carrier >= 0 &&
    distance < 5 &&
    s.players.some((q) => q !== p && q.ride === p.ride)
  ) {
    i.take = true
    m.onFoot = 8
    return i
  }
  if (p.seat !== 'driver' && !crew(s, p.ride, 'driver')) i.swap = true
  if (p.seat !== 'driver' && !s.systems && distance < 14) {
    i.take = true
    m.onFoot = 8
  }
  if (p.seat !== 'driver' && carrier && driverNeedsHelp(s, p, goal)) i.take = true
  if (canShoot(p, ride) && target && enemy) {
    const d = gap(enemy.p, p.p)
    i.yaw = toward(p.p, enemy.p)
    i.pitch = Math.atan2(
      enemy.p.y + pilotCenterHeight(enemy) - p.p.y - (p.seat === 'gunner' ? 2.5 : 2.84),
      d,
    )
    i.fire = true
  }
  if (p.seat !== 'driver') return i
  if (plane && distance < 14 && flags && flags[1 - p.team].carrier < 0) {
    i.take = true
    m.onFoot = 5
    return i
  }
  // Dismount before the narrow base approaches on smaller maps.
  if (!plane && ((!s.systems && distance < 14) || (!flags && distance < 6))) {
    i.take = true
    m.onFoot = 8
    return i
  }
  const rider = s.players.find((q) => q !== p && q.ride === p.ride)
  const thief = flags && s.players[flags[1 - p.team].carrier]
  const dest = flags && thief?.ride === p.ride ? flags[p.team].home : goal
  if (
    ride.kind === 'buggy' &&
    !rider &&
    !carrier &&
    s.time > (s.rules?.seconds ?? 360) - 2.2 &&
    s.players.some((q) => q !== p && allied(q, p) && q.ride < 0 && gap(q.p, p.p) < 9)
  )
    return i
  m.elapsed += dt
  if (m.elapsed > 2.6) {
    if (gap(p.p, m.anchor) < 8 && distance > 6) {
      i.take = true
      m.onFoot = 12
    }
    m.elapsed = 0
    m.anchor = { ...p.p }
  }
  if (m.nextTurn <= 0 || gap(p.p, dest) < 7) {
    m.steer =
      plane || gap(p.p, dest) < 5
        ? toward(p.p, dest)
        : route(s, routes, p, dest, rides[ride.kind].radius)
    m.nextTurn = 0.12
  }
  const turn = angle(m.steer - ride.yaw)
  const throttle = gap(p.p, dest) < 1.3 ? 0 : clamp(gap(p.p, dest) / 7, 0.32, 1)
  if (ride.kind === 'skimmer' && enemy) {
    i.forward = throttle * Math.cos(m.steer - i.yaw)
    i.right = throttle * Math.sin(m.steer - i.yaw)
  } else {
    i.yaw = m.steer
    // The buggy needs rolling speed to turn around.
    i.forward = throttle * clamp(1.35 - Math.abs(turn), plane ? 0 : 0.3, 1)
    if (plane) {
      i.fly = p.p.y < 12
      if (enemy && Math.abs(angle(toward(p.p, enemy.p) - i.yaw)) > 0.12) i.fire = false
    }
  }
  i.dash = distance > 25 && Math.abs(turn) < 0.18 && !i.fire
  m.stalled = throttle && Math.hypot(ride.v.x, ride.v.z) < 1.2 ? m.stalled + dt : 0
  if (!s.systems && Math.abs(turn) > 1.65 && throttle) m.stalled += dt
  if (m.stalled > 1.3 || (distance < 3 && goal.y > p.p.y + 2.2)) {
    i.take = true
    m.stalled = 0
    m.onFoot = 6
  }
  return i
}

function driverNeedsHelp(s: State, p: Pilot, goal: Point) {
  const driver = crew(s, p.ride, 'driver')
  return driver && !driver.bot && gap(p.p, goal) < 7
}
