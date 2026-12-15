import {
  add,
  aim,
  clamp,
  len,
  pt,
  sub,
  trace,
  type Block,
  type Input,
  type Pilot,
  type Point,
  type State,
} from './arena.ts'
import { floorHeight } from './basinLayout.ts'
import { overGap } from './shipLayout.ts'

export type Intent =
  | 'sight'
  | 'advance'
  | 'flank'
  | 'search'
  | 'brace'
  | 'coil'
  | 'bound'
  | 'veer'
  | 'panic'
  | 'evade'
  | 'swoop'
  | 'pulse'
  | 'recover'
const heading = (v: Point) => Math.atan2(v.x, -v.z)
const arc = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

// One member owns a maneuver until its beat finishes. Offsets vary by spawn
// slot so members sharing a doorway do not all step out or brake together.
export class SquadMember {
  private side: number
  private beat = 0
  private change = 0
  private lastSeen: Point
  private seenAt = -Infinity
  private avoidUntil = 0
  private detour = 0
  private evadeUntil = 0
  private evadeDir = 0
  private nextDodge = 0
  private lastLife: number
  private fleeUntil = 0
  private alarmAt = Infinity
  private opened = false
  private nextBound = 0
  private launchAt = -Infinity
  private boundAngle = 0
  private lastCharge = 0
  private shotAt = -Infinity

  constructor(
    private actor: Pilot,
    hero: Pilot,
    private born: number,
  ) {
    this.side = actor.id % 2 ? -1 : 1
    this.lastSeen = { ...hero.p }
    this.lastLife = actor.life + actor.shield
  }

  alarm(now: number, leader: boolean) {
    if (this.actor.species !== 'skitter') return
    this.alarmAt = now + 0.06 * (this.actor.id % 4)
    this.fleeUntil = this.alarmAt + (leader ? 1.56 : 0.67) + 0.09 * (this.actor.id % 3)
  }

  // One Skitter takes the open side while a squadmate charges. Commit to
  // a landing lane before the crouch so the player can read and counter it.
  private prepareBound(s: State, blocks: Block[], bearing: number, now: number) {
    const a = this.actor
    const covering = s.players.find(
      (other) =>
        other !== a &&
        other.species &&
        !other.dead &&
        other.charge > 0.15 &&
        (other.species !== 'skitter' || other.id < a.id),
    )
    if (!covering && !s.players[0].reload) return
    if (
      s.players.some(
        (other) => !other.dead && (other.intent === 'coil' || other.intent === 'bound'),
      )
    )
      return
    this.nextBound = now + 0.33
    const from = add(a.p, pt(0, 0.84))
    const offset = covering ? sub(a.p, covering.p) : pt()
    const right = aim(bearing + Math.PI / 2, 0)
    const side = Math.sign(offset.x * right.x + offset.z * right.z) || this.side
    for (const direction of [side, -side]) {
      const angle = bearing + direction * 0.71
      const lane = aim(angle, 0)
      if (overGap(from.z + lane.z * 3.4) || trace(from, lane, blocks, 3.4, 0.54) < 3.4) continue
      this.side = direction
      this.boundAngle = angle
      this.launchAt = now + 0.23
      this.nextBound = now + 4.4 + a.id * 0.27
      return
    }
  }

  move(
    i: Input,
    s: State,
    blocks: Block[],
    aboard: boolean,
    visible: boolean,
    range: number,
    dt: number,
  ) {
    const c = s.campaign!,
      now = c.elapsed,
      a = this.actor,
      hero = s.players[0]
    const flying = a.species === 'wraith',
      heavy = a.species === 'titan'
    const age = now - this.born
    const injured = a.life + a.shield < this.lastLife
    this.lastLife = a.life + a.shield
    if (visible) {
      this.seenAt = now
      this.lastSeen = { ...hero.p }
    }
    // Relay a sighting only when an ally has actually begun a charge.
    // Once the call ends, the search continues toward that last location.
    if (
      aboard &&
      !visible &&
      now - this.seenAt > 0.65 &&
      s.players.some(
        (other) =>
          other !== a &&
          other.species &&
          !other.dead &&
          other.intent === 'brace' &&
          other.charge > 0.4 &&
          len(sub(other.p, a.p)) < 14,
      )
    ) {
      this.lastSeen = { ...hero.p }
      this.seenAt = now
    }
    const goal = sub(this.lastSeen, a.p)
    const bearing = heading(goal)
    const search = !visible && now - this.seenAt > 0.34
    const panic = now >= this.alarmAt && now < this.fleeUntil
    const pulse = heavy && c.pulse && c.pulse.age < 0
    const recovering = heavy && c.pulse && c.pulse.age >= 0 && c.pulse.age < 0.52
    if (this.lastCharge > 0.75 && !a.charge && a.cool) this.shotAt = now
    this.lastCharge = a.charge
    const brace = visible && !a.cool && !panic
    if (now >= this.change) {
      this.beat++
      if (this.beat > 1) this.side *= -1
      this.change =
        now + (heavy ? 2.45 : flying ? 1.86 : 1.04) + ((this.beat * 7 + a.id * 5) % 9) * 0.081
    }
    if (!heavy && now >= this.nextDodge) {
      const danger = s.orbs.find(
        (o) =>
          o.kind !== 'rocket' &&
          o.kind !== 'bloom' &&
          o.kind !== 'flux' &&
          len(sub(o.p, a.p)) < 4.6,
      )
      if (danger || (injured && (flying || a.life < 32) && !panic)) {
        this.evadeDir = danger ? heading(sub(a.p, danger.p)) : bearing - this.side * 1.93
        this.evadeUntil = now + (danger ? 0.65 : 0.42)
        this.nextDodge = now + (danger ? 1.45 : 2.48)
        this.side = arc(this.evadeDir - bearing) > 0 ? 1 : -1
      }
    }

    if (aboard && a.species === 'skitter') {
      if (panic || now < this.evadeUntil || !visible || injured) this.launchAt = -Infinity
      else if (
        age > 0.34 &&
        now >= this.nextBound &&
        !a.charge &&
        !a.v.y &&
        range > 5.5 &&
        range < 18
      )
        this.prepareBound(s, blocks, bearing, now)
    }
    const bounding = now < this.launchAt + 0.5
    let forward = 0,
      right = 0,
      look = bearing
    let intent: Intent
    if (pulse || recovering) {
      intent = pulse ? 'pulse' : 'recover'
    } else if (now < this.evadeUntil) {
      intent = 'evade'
      forward = Math.cos(this.evadeDir - bearing)
      right = Math.sin(this.evadeDir - bearing)
    } else if (panic) {
      intent = 'panic'
      forward = -0.85
      right = this.side * 0.56
      look = bearing + this.side * 2.56
    } else if (!visible) {
      intent = 'search'
      const close = Math.hypot(goal.x, goal.z) < 1.9
      forward = close ? 0.08 : 0.84
      right = close ? this.side * 0.56 : 0
      if (search && close) look += 0.88 * Math.sin((now - this.born) * 3)
    } else if (age < 0.12 + 0.053 * (a.id % 4) && !this.opened) {
      intent = 'sight'
    } else if (bounding) {
      if (now < this.launchAt) intent = 'coil'
      else {
        intent = 'bound'
        if (a.intent === 'coil' && a.v.y === 0) a.v.y = 6
        forward = Math.cos(this.boundAngle - bearing)
        right = Math.sin(this.boundAngle - bearing)
      }
    } else if (brace) {
      intent = 'brace'
      right = flying ? 0.32 * this.side : 0
    } else if (now - this.shotAt < (heavy ? 0.44 : 0.2)) {
      intent = 'recover'
      forward = heavy ? 0 : -0.23
    } else if (flying) {
      // Keep the escort above the current low pass rather than stacking
      // silhouettes on the same horizon. Change altitude via the lift spring.
      const escort = aboard && s.players.some((p) => p !== a && !p.dead && p.intent === 'swoop')
      const diving = !escort && (this.beat + a.id) % 2 === 0
      intent = diving ? 'swoop' : 'veer'
      const desiredRange = diving ? (aboard ? 6 : 10) : 17
      forward = clamp((range - desiredRange) * 0.17, -0.68, 0.78)
      right = (diving ? 0.93 : 0.67) * this.side
    } else if (heavy) {
      intent = 'advance'
      forward = clamp((range - 7.5) * 0.24, -0.26, 1)
      right = this.side * (range > 10 ? 0.08 : 0.32)
    } else {
      const flank = (this.beat + a.id) % 3 === 0 || now - this.shotAt < 0.85
      intent = flank ? 'flank' : 'advance'
      forward = clamp((range - (flank ? 10.6 : 6.4)) * 0.24, -0.61, 0.95)
      right = this.side * (flank ? 0.96 : 0.17)
    }
    a.intent = intent
    if (intent !== 'sight') this.opened = true
    // Resolve travel independently of gaze. Probe both shoulders once and
    // commit to a clear side instead of repeatedly hopping into a wall.
    const facing = aim(bearing, 0)
    const vel = add(add(pt(), facing, forward), aim(bearing + Math.PI / 2, 0), right)
    if (!pulse && !recovering && !brace && !bounding) {
      for (const other of s.players) {
        if (!other.species || other.dead || other === a || Math.abs(other.p.y - a.p.y) > 2) continue
        const apart = sub(a.p, other.p),
          distance = Math.hypot(apart.x, apart.z)
        const gap = heavy || other.species === 'titan' ? 2.9 : 2
        if (distance < gap && distance > 0.001) {
          const push = ((gap - distance) * 0.61) / distance
          vel.x += apart.x * push
          vel.z += apart.z * push
        }
      }
    }
    const speed = Math.min(1, Math.hypot(vel.x, vel.z))
    let travel = heading(vel)
    const origin = add(a.p, pt(0, 0.92))
    function clearance(angle: number) {
      const dir = aim(angle, 0)
      if (aboard && !flying && overGap(origin.z + dir.z * 2.3)) return 0
      return trace(origin, dir, blocks, 2.4, 0.46)
    }
    const obstructed = speed > 0.07 && clearance(travel) < 1.5
    if (obstructed) {
      if (now >= this.avoidUntil || clearance(this.detour) < 0.55) {
        let best = -Infinity
        for (const offset of [0.72, -0.72, 1.39, -1.39, 1.93, -1.93, Math.PI]) {
          const angle = travel + offset * this.side
          const score = clearance(angle) - 0.36 * Math.abs(offset)
          if (score > best) {
            best = score
            this.detour = angle
          }
        }
        this.avoidUntil = now + 0.38
      }
      travel = this.detour
    } else if (now < this.avoidUntil && !bounding && !panic && intent !== 'evade')
      travel = this.detour
    if (panic) look = travel
    // Turn the shoulders at a bounded speed. Don't release a shot backwards.
    const turn = (heavy ? 3.1 : flying ? 5.4 : panic ? 10 : 7.6) * dt
    i.yaw = a.yaw + clamp(arc(look - a.yaw), -turn, turn)
    const pitch = Math.atan2(goal.y + (heavy ? -1.05 : -0.15), Math.hypot(goal.x, goal.z))
    i.pitch = a.pitch + clamp(pitch - a.pitch, -turn, turn)
    i.forward = Math.cos(travel - i.yaw) * speed
    i.right = Math.sin(travel - i.yaw) * speed
    if (flying) {
      // Critically damped height target. Sweeps dip, turns gain altitude.
      const level =
        intent === 'swoop'
          ? 1.65
          : intent === 'evade'
            ? 5.4
            : intent === 'brace'
              ? 2.65
              : aboard && intent === 'veer'
                ? 4.85
                : 3.85
      const floor = floorHeight(blocks, a.p.x, a.p.z)
      const height = clamp(
        Math.max(floor, this.lastSeen.y) +
          level +
          0.22 * Math.sin(age * 3 + a.id) +
          (obstructed ? 1.7 : 0),
        1.5,
        10,
      )
      a.v.y += clamp((height - a.p.y) * 17 - a.v.y * 8, -23, 23) * dt
    }
    return (
      visible &&
      !panic &&
      !bounding &&
      !(aboard && a.species === 'skitter' && Math.abs(a.v.y) > 0.1) &&
      intent !== 'evade' &&
      intent !== 'recover' &&
      Math.abs(arc(bearing - i.yaw)) < 0.09
    )
  }
}
