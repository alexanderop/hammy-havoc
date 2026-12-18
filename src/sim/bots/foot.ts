import { len, pt, sub, type Input, type Pilot, type Point, type State } from '../../arena.ts'
import { nearestPad } from '../../combat.ts'
import { moveOnFoot } from './movement.ts'
import type { Awareness, Situation } from './perception.ts'
import { tactics } from './tuning.ts'
import { chooseWeapon, grenadeOpportunity } from './weapons.ts'

function pickup(p: Pilot, s: State) {
  if (!p.slots.every((slot) => slot.kind === 'pulse' || slot.kind === 'pistol')) return
  let nearest: Point | undefined
  let best = tactics.pickupRange
  for (const pad of s.pads) {
    if (pad.wait || pad.kind === 'refill') continue
    const distance = len(sub(pad.p, p.p))
    if (distance < best) {
      nearest = pad.p
      best = distance
    }
  }
  return nearest
}

export class BotMind {
  readonly awareness: Awareness = { focus: -1, watching: 0, lastKnown: undefined, remaining: 0 }
  private patrol: Point | undefined
  private search = 0
  private sweeping = false
  private side = 0
  private strafe = 0
  private burst = 0
  private lift = 0
  private grenade = 0
  private yawError = 0
  private pitchError = 0

  constructor(
    private seed: number,
    p: Pilot,
  ) {
    // Separate the streams for different seats and lives without consuming
    // another bot's random choices when a human takes over.
    this.seed += p.id * 7919 + p.report.deaths * 104_729
  }

  // Independent per seat, sampled only when a decision changes.
  private sample(min: number, max: number) {
    this.seed = (1_664_525 * this.seed + 1_013_904_223) >>> 0
    return min + ((max - min) * this.seed) / 4_294_967_296
  }

  searchGoal(p: Pilot, starts: readonly Point[], count: number, dt: number) {
    if (this.awareness.lastKnown) return this.awareness.lastKnown
    if (this.patrol) {
      this.search -= dt
      if (
        this.search > 0 &&
        Math.hypot(p.p.x - this.patrol.x, p.p.z - this.patrol.z) >= tactics.searchRadius
      )
        return this.patrol
      // Return through midfield after checking a spawn. In a duel there
      // is only one rival spawn, so picking another would loop in place.
      this.sweeping = !this.sweeping
      this.patrol = this.sweeping
        ? starts[(p.id + 1 + Math.floor(this.sample(0, count - 1))) % count]
        : pt()
    } else {
      const spread = Math.min(tactics.openingSpread, Math.hypot(p.p.x, p.p.z) * 0.1)
      this.patrol = pt(this.sample(-spread, spread), 0, this.sample(-spread, spread))
    }
    this.search = Math.max(tactics.searchSeconds, len(sub(this.patrol, p.p)) / 3)
    return this.patrol
  }

  private maneuver({ pilot: p, visible, dt }: Situation) {
    this.grenade = Math.max(0, this.grenade - dt)
    this.lift = Math.max(0, this.lift - dt)
    if (!visible || !this.awareness.watching) {
      this.strafe = this.burst = this.lift = 0
      this.side = 0
    }
    if (!visible) return
    this.strafe -= dt
    this.burst -= dt
    if (this.strafe <= 0) {
      this.strafe = this.sample(tactics.strafeMin, tactics.strafeMax)
      this.side = this.side ? -this.side : this.sample(0, 1) < 0.5 ? -1 : 1
      if (p.fuel > 55 && !p.jet && visible.distance < tactics.near && !p.reload)
        this.lift = tactics.lift
    }
    if (this.burst <= -tactics.pause || !this.awareness.watching) {
      this.burst = this.sample(tactics.burstMin, tactics.burstMax)
      this.yawError = this.sample(-1, 1)
      this.pitchError = this.sample(-0.7, 0.7)
    }
  }

  onFoot(situation: Situation, i: Input, goal: Point) {
    const { state: s, pilot: p, visible, target, skill, zone, dt } = situation
    this.maneuver(situation)
    const capture = zone && (Math.hypot(p.p.x, p.p.z) > 3.7 || !target)
    i.take = !!nearestPad(p, s.pads)
    const pad =
      !capture && !i.take && !this.awareness.lastKnown && !s.ctf && !s.escort
        ? pickup(p, s)
        : undefined
    const diff = sub(situation.lead ?? pad ?? goal, p.p)
    const error = visible ? skill.error : 0
    const yaw = Math.atan2(diff.x, -diff.z) + this.yawError * error
    const pitch = Math.atan2(diff.y, Math.hypot(diff.x, diff.z)) + this.pitchError * error
    const follow = 1 - Math.exp(-skill.tracking * dt)
    const turn = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw))
    i.yaw = p.yaw + turn * follow
    i.pitch = p.pitch + (pitch - p.pitch) * follow
    i.fire = !!target && Math.abs(turn) < 0.32 && this.burst > 0 && !p.immune
    chooseWeapon(p, i, target, follow)
    if (
      target &&
      i.fire &&
      !i.swap &&
      !p.swapTime &&
      !p.reload &&
      !this.grenade &&
      grenadeOpportunity(p, target, this.awareness.watching)
    ) {
      i.grenade = true
      this.grenade = tactics.grenadeCooldown
    }
    moveOnFoot(situation, i, capture, this.side * skill.strafe, this.lift > 0)
    if (
      !zone &&
      !s.ctf &&
      !s.escort &&
      !situation.lead &&
      !p.dash &&
      i.forward > 0 &&
      !i.fly &&
      Math.abs(turn) < 0.2 &&
      len(diff) > tactics.travelDash
    )
      i.dash = true
  }
}
