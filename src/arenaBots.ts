import { rail } from './maps/bloomworks/definition.ts'
import {
  aim,
  pilotCenterHeight,
  sub,
  len,
  add,
  trace,
  pt,
  clamp,
  type Pilot,
  type Point,
  type Input,
  type Block,
  type State,
} from './arena.ts'
import { boarding, crew, openSeat, rides, canShoot } from './vehicles.ts'
import { sandBlocks } from './valley.ts'
import { allied } from './flags.ts'
import { circuit } from './maps/overdrive/definition.ts'
import { GroundNavigation } from './navigation.ts'
import { hasTrack, nearby, terrainRevision } from './spatial.ts'

type Position = Pick<Point, 'x' | 'z'>
const gap = (p: Position, q: Position) => Math.hypot(q.x - p.x, q.z - p.z)
const toward = (p: Position, q: Position) => Math.atan2(q.x - p.x, p.z - q.z)
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

type DriveMemory = {
  anchor: Point
  elapsed: number
  stalled: number
  onFoot: number
  steer: number
  nextTurn: number
  nextPlan: number
  revision: number
  detour: Position | undefined
}

// Keep vehicle controls on the same input path as a human. Runners attack,
// wingmates escort or recover, and the rear pair respond to a stolen flag.
export class ArenaBots {
  private navigation: GroundNavigation
  private memory = new WeakMap<Pilot, DriveMemory>()
  constructor(
    private state: State,
    private blocks: Block[],
    private zone: boolean,
  ) {
    this.navigation = new GroundNavigation(state, blocks)
  }

  // Follow the ground route between decisions. Local steering, flight and
  // dismount logic can still respond to nearby moving obstacles each tick.
  private detour(p: Pilot, goal: Point, m: DriveMemory) {
    const revision = terrainRevision(this.blocks)
    if (m.nextPlan <= 0 || m.revision !== revision || (m.detour && gap(p.p, m.detour) < 0.75)) {
      const plan = this.navigation.route(p.p, goal)
      m.detour = plan && plan.length > 1 ? plan[0] : undefined
      m.nextPlan = 0.25
      m.revision = revision
    }
    return m.detour
  }

  private destination(p: Pilot) {
    const s = this.state,
      c = s.ctf
    if (!c) {
      if (this.zone) return pt()
      const rival = s.players
        .filter((q) => q !== p && !allied(q, p) && !q.dead)
        .sort((a, b) => gap(a.p, p.p) - gap(b.p, p.p))[0]
      return rival?.p ?? pt()
    }
    const home = c.flags[p.team],
      away = c.flags[1 - p.team]
    if (away.carrier === p.id) return home.home
    const wing = (p.id >> 1) % 2 === 1
    if ((home.dropped || home.carrier >= 0) && (wing || away.carrier >= 0)) return home.p
    if (away.carrier >= 0) {
      const leader = s.players[away.carrier]
      return add(leader.p, aim(leader.yaw + Math.PI / 2, 0), p.team ? 5 : -5)
    }
    if (p.id >= 6) {
      const intruder = s.players.find(
        (q) => !q.dead && q.team !== p.team && gap(q.p, home.home) < 36,
      )
      return intruder?.p ?? pt(0, 0, home.home.z * 0.76)
    }
    return away.p
  }

  private route(p: Pilot, goal: Point, radius: number) {
    const s = this.state
    const origin = pt(p.p.x, 1, p.p.z)
    const waypoint = this.navigation.route(p.p, goal, radius)?.[0] ?? goal
    const course = toward(p.p, waypoint),
      reach = Math.min(19, gap(p.p, waypoint))
    const range = reach + radius
    const obstacles = nearby(
      this.blocks,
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

  private clearView(p: Pilot, q: Pilot) {
    const eye = add(p.p, pt(0, p.seat === 'gunner' ? 2.5 : 2.84))
    const offset = sub(add(q.p, pt(0, pilotCenterHeight(q))), eye)
    const range = len(offset)
    return range > 0 && trace(eye, add(pt(), offset, 1 / range), this.blocks, range) >= range - 0.02
  }

  drive(p: Pilot, i: Input, dt: number, order?: Point) {
    const s = this.state,
      flags = s.ctf?.flags
    const m = this.memory.get(p) ?? {
      anchor: { ...p.p },
      elapsed: 0,
      stalled: 0,
      onFoot: 0,
      steer: p.yaw,
      nextTurn: 0,
      nextPlan: 0,
      revision: -1,
      detour: undefined,
    }
    this.memory.set(p, m)
    m.onFoot = Math.max(0, m.onFoot - dt)
    m.nextTurn -= dt
    m.nextPlan -= dt
    const ride = s.vehicles[p.ride]
    if (s.escort) {
      const e = s.escort
      const attack = e.attack === p.team
      const cart = rail(e.distance)
      const k = p.kit!
      const squad = s.players.filter((q) => q.team === p.team && !q.dead)
      const tank = squad.find((q) => q.kit?.role === 'Tank')
      const friends = squad.filter((q) => q !== p && gap(q.p, p.p) < 11)
      const danger = s.players.filter(
        (q) =>
          q.team !== p.team && !q.dead && !q.immune && gap(q.p, p.p) < 16 && this.clearView(p, q),
      )
      const critical = squad.some((q) => gap(q.p, p.p) < 11 && q.shield + q.life < 85)
      const near = gap(cart, p.p) < 9
      const hold = !attack && e.best < 10 && s.time > 12
      const anchor = hold ? rail(14) : cart
      // Always leave a rider. The other damage pilot can take a side angle,
      // and the back line only moves into the ring when it needs to save the run.
      const last = !squad.some((q) => q !== p && gap(q.p, cart) < 4 && q.p.y < 3)
      const rescue = last && (s.time < 8 || !tank || gap(tank.p, cart) > 10)
      const forward = attack ? -1 : 1
      const side = (p.id >> 1) % 2 ? -1 : 1
      let x = 0,
        z = 0
      if (k.role === 'Tank') {
        z = hold ? 0 : 2.45
      } else if (k.role === 'Support') {
        x = side * 1.4
        z = attack || rescue ? -2.7 : -6.5
      } else {
        const flank = !rescue && (attack ? squad.some((q) => q.kit?.role === 'Support') : !!tank)
        const wing = squad.find((q) => q.kit?.role === 'Damage') === p ? 1 : -1
        x = wing * (flank ? 6.4 : 2.5) + Math.sin(e.elapsed * 2 + p.id) * 1.15
        z = flank ? (attack ? 2 : -2) : 0
      }
      // A returning Tank has to walk around the tram to take the lead.
      if (
        k.role === 'Tank' &&
        !hold &&
        near &&
        (p.p.z - cart.z) * forward < 0 &&
        Math.abs(p.p.x - cart.x) < 2.2
      ) {
        x = Math.sign(p.p.x - cart.x || side) * 2.9
        z = 0
      }
      const goal = { ...anchor, x: anchor.x + x, z: anchor.z + forward * z }
      const dest = this.detour(p, goal, m) ?? goal
      const delta = toward(p.p, dest) - i.yaw
      const step = Math.min(1, gap(p.p, goal) * 0.9)
      i.forward = Math.cos(delta) * step
      i.right = Math.sin(delta) * step
      i.fly = false
      i.dash =
        k.role === 'Tank'
          ? !k.cooldown && danger.some((q) => gap(q.p, p.p) < 5) && near
          : k.role === 'Support'
            ? !k.cooldown && critical && friends.length > 0 && !k.ultimate
            : !p.dash && !near && gap(p.p, dest) > 12 && danger.length === 0
      i.ultimate =
        k.charge === 100 &&
        (k.role === 'Support'
          ? critical && friends.length > 0
          : k.role === 'Tank'
            ? near && danger.length > 0 && k.energy < 45
            : danger.length > 0 && i.fire)
      return i
    }
    // Give the smaller arenas an opening on foot before bots compete for rides.
    if (!order && !flags && !ride && !s.systems && s.time > (s.rules?.seconds ?? 180) - 8) return i
    // Keep flag carriers and defenders on their objective. Other bots
    // investigate a teammate's last sighting without tracking hidden players.
    const rally =
      order && !flags?.some((f) => f.carrier === p.id) && !(flags && flags[p.team].carrier >= 0)
    const goal = rally ? order : this.destination(p)
    const distance = gap(p.p, goal)
    const enemy = s.players
      .filter(
        (q) =>
          !q.dead &&
          !q.immune &&
          q !== p &&
          !allied(q, p) &&
          gap(p.p, q.p) < 38 &&
          !sandBlocks(s, p.p, q.p),
      )
      .sort((a, b) => gap(p.p, a.p) - gap(p.p, b.p))
      .find((q) => (!ride && !rally) || this.clearView(p, q))
    const carrier = flags?.[1 - p.team].carrier === p.id
    if (rally && !ride && !enemy && !i.fire) {
      const dest = this.detour(p, goal, m) ?? goal
      i.yaw = toward(p.p, dest)
      i.forward = distance > 2 ? 1 : 0
      i.right = 0
      i.take = false
      return i
    }
    if (!flags && !ride) {
      if (this.zone && distance > 7 && !i.fire) {
        const waypoint = this.detour(p, goal, m)
        if (waypoint) {
          const heading = toward(p.p, waypoint) - i.yaw
          i.forward = Math.cos(heading)
          i.right = Math.sin(heading)
          i.fly = false
        }
      }
      if (m.onFoot || (enemy && gap(p.p, enemy.p) < 10)) return i
      // In individual modes leave buggies for friends. Pick up
      // a nearby vacant Manta when travelling to a distant fight.
      const vehicle = s.vehicles.find(
        (v, n) => v.kind === 'skimmer' && !v.wait && !crew(s, n, 'driver') && gap(p.p, v.p) < 9,
      )
      if (!vehicle || distance < 13) return i
      i.take = boarding(p, s, this.blocks)?.kind === 'skimmer'
      i.yaw = toward(p.p, vehicle.p)
      i.forward = 1
      i.right = 0
      i.fire = i.fly = i.dash = false
      return i
    }
    if (!ride) return this.runFlagRoute(p, i, m, dt, goal, enemy)
    i.take = i.swap = i.fire = i.fly = i.dash = false
    i.forward = i.right = 0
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
    if (canShoot(p, ride) && enemy) {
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
          : this.route(p, dest, rides[ride.kind].radius)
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

  private runFlagRoute(
    p: Pilot,
    i: Input,
    m: DriveMemory,
    dt: number,
    goal: Point,
    enemy: Pilot | undefined,
  ) {
    const s = this.state,
      distance = gap(p.p, goal)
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
    const track = hasTrack(this.blocks)
    const outside = wing && track && !carrier && p.p.z * side > 4 && goal.z * side < -12
    const dest = board ? vehicle.p : outside ? pt(-side * circuit(s.radius).x, 0, 0) : goal
    if (board) {
      i.take = boarding(p, s, this.blocks)?.index === assigned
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
    const waypoint = !board && this.detour(p, dest, m)
    if (waypoint) course = toward(p.p, waypoint)
    // On the racetrack, follow the route through the underpass. A lateral
    // flank here steers runners into the tall sides of the ramps.
    else if (!board && !s.systems && !track && Math.abs(p.p.z - dest.z) > 12 && distance > 14) {
      const flank = (p.id % 4 < 2 ? 1 : -1) * (p.team ? 1 : -1)
      const x = flank * (s.radius * 0.48 + (p.id >= 4 ? 6 : 0))
      course = toward(p.p, pt(x, 0, p.p.z + Math.sign(dest.z - p.p.z) * 15))
    }
    if (!enemy) i.yaw = course
    const move = gap(p.p, dest) > 0.7 ? 1 : 0
    i.forward = Math.cos(course - i.yaw) * move
    i.right = Math.sin(course - i.yaw) * move
    if (!board) {
      const obstruction = trace(add(p.p, pt(0, 0.7)), aim(course, 0), this.blocks, 2, 0.4) < 2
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
}

function driverNeedsHelp(s: State, p: Pilot, goal: Point) {
  const driver = crew(s, p.ride, 'driver')
  return driver && !driver.bot && gap(p.p, goal) < 7
}
