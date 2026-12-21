import {
  add,
  aim,
  clamp,
  input,
  len,
  pilotCenterHeight,
  pt,
  sub,
  trace,
  type Input,
  type Pilot,
  type Point,
  type State,
} from '../arena.ts'
import type { Terrain } from '../basinLayout.ts'
import { gear } from '../equipment.ts'
import { around } from '../spatial.ts'
import { angle, gap, Routes, toward } from '../sim/bots/routes.ts'
import { grenadeOpportunity } from '../sim/bots/weapons.ts'
import { breeds, muzzleHeight, paceFor, type Action, type Alien } from './alien.ts'
import { decide } from './brain.ts'
import { squadOf, type Campaign } from './mission.ts'

// Distances in arena units, times in simulation seconds.
const senses = {
  sight: 36,
  hearing: 28,
  muffled: 13,
  footsteps: 9,
  halfView: 1.25,
  memory: 9,
  shout: 24,
}
const grenadeAlarm = 5.5
const planned = 0.57
/** The roar before a charge. Long enough to raise a weapon or step aside. */
const windup = 0.55
const lines: Partial<Record<Alien['kind'], Partial<Record<Action, readonly string[]>>>> = {
  squeaker: {
    startle: ['Eep! Fuzzy thing!', 'It’s here! It’s HERE!'],
    cover: ['Don’t aim at ME!', 'Hiding! Hiding!'],
    flee: ['Boss down! RUN!', 'Eeeeeek!', 'Not the face!', 'I quit!'],
    cower: ['Is it gone?', 'Please be gone…'],
    search: ['Where’d it go?'],
  },
  alpha: {
    startle: ['GRAAAH!'],
    cover: ['Shield! Shield!'],
    charge: ['ENOUGH! I CRUSH YOU!'],
    search: ['Come out, furball.'],
  },
}

const isLeading = (p: Pilot) => !p.dead && p.alien?.kind === 'alpha'

type Mind = {
  known: Point | undefined
  /** Age of the remembered position. */
  age: number
  hidden: number
  exposure: number
  aimed: number
  met: boolean
  rest: number
  leaderFell: boolean
  friendFell: boolean
  shield: number
  spot: Point | undefined
  think: number
  burst: number
  shot: number
  sway: Point
  strafe: number
  /** Stand still for this burst instead of firing on the move. */
  planted: boolean
  /** Drop low for it. */
  low: boolean
  evade: number
  grenade: number
}
const freshMind = (p: Pilot): Mind => ({
  known: undefined,
  age: 0,
  hidden: Infinity,
  exposure: 0,
  aimed: 0,
  met: false,
  rest: 0,
  leaderFell: false,
  friendFell: false,
  shield: p.shield,
  spot: undefined,
  think: 0,
  burst: 0,
  shot: 0,
  sway: pt(),
  strafe: 1,
  planted: true,
  low: false,
  evade: 2,
  grenade: 4,
})

export class AlienMinds {
  private minds = new Map<number, Mind>()
  private homes = new Map<number, Point>()
  private fallen = new Set<number>()
  private quiet = 0
  private alarm = 0
  private routes: Routes
  constructor(
    private state: State,
    private campaign: Campaign,
    private blocks: Terrain,
    private seed: number,
  ) {
    this.routes = new Routes(state, blocks)
    for (const p of state.players) if (p.alien) this.homes.set(p.id, { ...p.p })
  }

  // Sampled when a decision changes, never per frame.
  private sample(min: number, max: number) {
    this.seed = (1_664_525 * this.seed + 1_013_904_223) >>> 0
    return min + ((max - min) * this.seed) / 4_294_967_296
  }

  private mind(p: Pilot) {
    let mind = this.minds.get(p.id)
    if (!mind) this.minds.set(p.id, (mind = freshMind(p)))
    return mind
  }

  /** Tell each squad about its losses once per tick, before anyone acts. */
  observe(dt: number) {
    this.quiet = Math.max(0, this.quiet - dt)
    this.alarm = Math.max(0, this.alarm - dt)
    for (const p of this.state.players) {
      if (!p.alien || !p.dead || this.fallen.has(p.id)) continue
      this.fallen.add(p.id)
      for (const friend of squadOf(this.state.players, p.alien.squad)) {
        if (friend.dead) continue
        const mind = this.mind(friend)
        if (p.alien.kind === 'alpha') mind.leaderFell = true
        else mind.friendFell = true
      }
    }
  }

  /** A fall rewinds the encounter. The survivors reset and the dead stay down. */
  regroup() {
    for (const p of this.state.players) {
      const { alien } = p
      const home = this.homes.get(p.id)
      if (!alien || !home || p.dead) continue
      this.minds.delete(p.id)
      this.routes.forget(p)
      p.p = { ...home }
      p.v = pt()
      p.life = alien.life
      p.shield = alien.shield
      alien.action = 'guard'
      alien.held = 0
    }
  }

  private sightline(from: Point, to: Point) {
    const line = sub(to, from),
      distance = len(line)
    return (
      distance < 0.01 ||
      trace(from, add(pt(), line, 1 / distance), this.blocks, distance) >= distance - 0.02
    )
  }

  private perceive(p: Pilot, alien: Alien, mind: Mind, player: Pilot, dt: number) {
    const eye = add(p.p, pt(0, pilotCenterHeight(p) * 1.5))
    const body = add(player.p, pt(0, pilotCenterHeight(player)))
    const distance = gap(p.p, player.p)
    const bearing = Math.abs(angle(toward(p.p, player.p) - p.yaw))
    const clear = distance < senses.sight && this.sightline(eye, add(player.p, pt(0, 2.3)))
    const seen =
      !player.dead &&
      alien.action !== 'sleep' &&
      distance < senses.sight &&
      (bearing < senses.halfView || distance < 2.5) &&
      (clear || this.sightline(eye, body))
    const fired = player.cool > 0 && distance < (clear ? senses.hearing : senses.muffled)
    const steps = (player.sprint || player.jet) && distance < senses.footsteps
    const heard = !player.dead && (fired || steps || p.sinceHit < 0.05)
    mind.age += dt
    if (seen || heard) {
      mind.known = { ...player.p }
      mind.age = 0
    } else if (mind.age > senses.memory || player.dead) mind.known = undefined
    mind.hidden = seen ? 0 : mind.hidden + dt
    mind.exposure = seen ? mind.exposure + dt : Math.max(0, mind.exposure - dt)
    const sights = aim(player.yaw, player.pitch)
    const line = sub(add(p.p, pt(0, pilotCenterHeight(p))), add(player.p, pt(0, 2)))
    const facing = (sights.x * line.x + sights.y * line.y + sights.z * line.z) / (len(line) || 1)
    mind.aimed = seen && facing > 0.996 ? mind.aimed + dt : 0
    // Shouts carry a sighting to friends nearby. They still have to look for themselves.
    if (seen && mind.exposure > 0.5)
      for (const friend of squadOf(this.state.players, alien.squad)) {
        if (friend === p || friend.dead || gap(friend.p, p.p) > senses.shout) continue
        const other = this.mind(friend)
        if (!other.known || other.age > 1) {
          other.known = { ...player.p }
          other.age = 0
        }
      }
    return { seen, distance }
  }

  private say(alien: Alien, action: Action) {
    const options = lines[alien.kind]?.[action]
    if (!options) return
    // Panic has its own timer, so chatter can never swallow the line that explains it.
    const speaks = action === 'flee' ? !this.alarm : !this.quiet || alien.kind === 'alpha'
    // Everyone still squeals, but one legible line beats four overlapping ones.
    if (!speaks) {
      if (action === 'flee') alien.barks++
      return
    }
    // The runner names the cause when there is one. Hidden reasons read as bugs.
    const orphaned = squadOf(this.state.players, alien.squad).some(
      (p) => p.dead && p.alien?.kind === 'alpha',
    )
    const choices = action === 'flee' ? options.slice(1) : options
    alien.bark =
      action === 'flee' && orphaned
        ? options[0]
        : choices[Math.min(choices.length - 1, Math.floor(this.sample(0, choices.length)))]
    alien.barkAge = 0
    alien.barks++
    this.quiet = 1.6
    if (action === 'flee') this.alarm = 1.6
  }

  // Designers place the spots. Each action ranks the same spots differently.
  private choose(p: Pilot, alien: Alien, mind: Mind) {
    const threat = mind.known ?? this.state.players[0].p
    const ground = this.campaign.mission.squads[alien.squad]
    const { stance } = this.campaign.squads[alien.squad]
    const { action } = alien
    const spots =
      action === 'fight'
        ? ground[stance]
        : action === 'cover'
          ? [...ground.attack, ...ground.defend]
          : ground.defend
    const { range } = breeds[alien.kind]
    const claimed = new Set<Point | undefined>()
    for (const q of squadOf(this.state.players, alien.squad))
      if (q !== p && !q.dead) claimed.add(this.mind(q).spot)
    let best = Infinity
    let choice: Point | undefined
    for (const spot of spots) {
      if (claimed.has(spot)) continue
      const travel = gap(p.p, spot),
        distance = gap(spot, threat)
      const exposed = this.sightline(add(threat, pt(0, 2)), add(spot, pt(0, 1.4)))
      let cost: number
      if (action === 'fight')
        cost = (exposed ? 0 : 12) + Math.abs(distance - range) * 0.8 + travel * 0.3
      else if (action === 'cover')
        cost = (exposed ? 30 : 0) + travel + Math.max(0, 8 - distance) * 2
      else cost = (exposed ? 8 : 0) - distance * 1.2 + travel * 0.1
      if (spot === mind.spot) cost -= 3
      if (cost >= best) continue
      best = cost
      choice = spot
    }
    mind.spot = choice
  }

  private destination(p: Pilot, alien: Alien, mind: Mind) {
    switch (alien.action) {
      case 'sleep':
      case 'startle': {
        return
      }
      case 'guard': {
        return this.campaign.squads[alien.squad].stance === 'defend'
          ? mind.spot
          : this.homes.get(p.id)
      }
      case 'charge': {
        return alien.held < windup ? undefined : mind.known
      }
      case 'search': {
        return mind.known
      }
      case 'fight':
      case 'cover':
      case 'flee':
      case 'cower': {
        return mind.spot
      }
    }
  }

  // Pilots can touch a wall more closely than the route planner allows. Step a
  // position off the wall first, or hugging cover would hide it from a pursuer.
  private standable(at: Point) {
    const spot = { ...at }
    for (const b of around(this.blocks, at, planned)) {
      if (b.bottom || b.h <= at.y + 0.25) continue
      const x = b.w / 2 + planned - Math.abs(spot.x - b.x),
        z = b.d / 2 + planned - Math.abs(spot.z - b.z)
      if (x <= 0 || z <= 0) continue
      if (x < z) spot.x += Math.sign(spot.x - b.x || 1) * x
      else spot.z += Math.sign(spot.z - b.z || 1) * z
    }
    const { radius, depth } = this.state
    spot.x = clamp(spot.x, planned - radius, radius - planned)
    spot.z = clamp(spot.z, planned - depth, depth - planned)
    return spot
  }

  private heading(p: Pilot, goal: Point, dt: number) {
    const footing = this.standable(p.p)
    const next =
      gap(footing, p.p) > 0.005
        ? footing
        : (this.routes.waypoint(p, this.standable(goal), dt) ?? goal)
    return toward(p.p, next)
  }

  private walk(p: Pilot, i: Input, goal: Point, heading: number) {
    const step = Math.min(1, gap(p.p, goal))
    i.forward = Math.cos(heading - i.yaw) * step
    i.right = Math.sin(heading - i.yaw) * step
  }

  private evade(p: Pilot, i: Input) {
    const bomb = this.state.orbs.find(
      (o) =>
        (o.kind === 'pop' || o.kind === 'jelly') &&
        !this.state.players[o.owner].alien &&
        gap(o.p, p.p) < grenadeAlarm,
    )
    if (!bomb || bomb.attached === p.id) return false
    const heading = toward(bomb.p, p.p) - i.yaw
    i.forward = Math.cos(heading)
    i.right = Math.sin(heading)
    // A Squeaker has no dive. It can only run, which is half the joke.
    i.dash = !p.dash && p.alien?.kind === 'alpha'
    i.fire = false
    return true
  }

  private shoot(i: Input, alien: Alien, mind: Mind, dt: number) {
    mind.burst -= dt
    mind.shot -= dt
    if (mind.burst < (alien.kind === 'alpha' ? -0.95 : -1.4)) {
      mind.burst = alien.kind === 'alpha' ? this.sample(0.7, 1.1) : 1
      // Standing in the open is punished a little more with every burst.
      const spread = Math.max(0.018, 0.1 - mind.exposure * 0.02)
      mind.sway = pt(this.sample(-spread, spread), this.sample(-spread, spread) * 0.4)
      // Move, stop, drop, fire. The pause is what makes the movement readable.
      mind.strafe = this.sample(0, 1) < 0.8 ? -mind.strafe : mind.strafe
      mind.planted = alien.kind === 'squeaker' || this.sample(0, 1) < 0.78
      mind.low = alien.kind === 'alpha' && this.sample(0, 1) < 0.65
    }
    if (mind.burst <= 0) return
    if (alien.kind === 'alpha') i.fire = true
    else if (mind.shot <= 0) {
      // A flux trigger fires on release. Hold it for a single tick.
      i.fire = true
      mind.shot = 0.42
    }
  }

  private attack(p: Pilot, i: Input, alien: Alien, mind: Mind, player: Pilot, dt: number) {
    const distance = gap(p.p, player.p)
    const speed = alien.kind === 'alpha' ? 43 : 38
    // Lead part of the way, so changing direction still beats the shot.
    const aimAt = add(player.p, player.v, (distance / speed) * 0.55)
    const line = sub(add(aimAt, pt(0, pilotCenterHeight(player))), add(p.p, pt(0, muzzleHeight(p))))
    const yaw = Math.atan2(line.x, -line.z)
    const turn = angle(yaw + mind.sway.x - p.yaw)
    i.yaw = this.face(p, yaw + mind.sway.x, 12, dt)
    i.pitch = Math.atan2(line.y, Math.hypot(line.x, line.z)) + mind.sway.y
    const rushing = alien.action === 'charge'
    if (!rushing && Math.abs(turn) < 0.3) this.shoot(i, alien, mind, dt)
    if (alien.kind !== 'alpha') return
    i.melee = distance < 2.5 && !p.meleeTime
    mind.grenade -= dt
    if (rushing || mind.grenade > 0) return
    if (grenadeOpportunity(p, { pilot: player, distance }, mind.exposure)) {
      i.grenade = true
      i.fire = false
      mind.grenade = 9
    }
  }

  // Bodies swing round at a limited rate, so running behind one buys real time.
  private face(p: Pilot, yaw: number, response: number, dt: number) {
    const limit = (p.alien?.kind === 'alpha' ? 5.5 : 4.2) * dt
    const turn = angle(yaw - p.yaw) * (1 - Math.exp(-response * dt))
    return p.yaw + clamp(turn, -limit, limit)
  }

  // Short hops between firing stances around the chosen spot.
  private footwork(p: Pilot, i: Input, alien: Alien, mind: Mind, dt: number) {
    const tall = alien.kind === 'alpha'
    mind.evade -= dt
    if (tall && p.sinceHit < 0.04 && mind.evade <= 0 && !p.dash) {
      const side = toward(p.p, this.state.players[0].p) + (mind.strafe * Math.PI) / 2
      const from = add(p.p, pt(0, 0.6))
      if (this.sightline(from, add(from, aim(side, 0), 3.2))) {
        i.forward = Math.cos(side - i.yaw)
        i.right = Math.sin(side - i.yaw)
        i.dash = true
        mind.evade = 4.5
        mind.burst = 0
        return
      }
      mind.strafe *= -1
    }
    if (p.dash > 1.7) return
    if (mind.burst > 0 && mind.planted) {
      i.forward = i.right = 0
      i.crouch ||= mind.low
    } else if (!i.forward && !i.right) {
      i.right = mind.strafe * (tall ? 1 : 0.8)
      i.forward = tall ? 0.25 : 0
    }
  }

  drive(p: Pilot, dt: number): Input {
    const i = { ...input(), yaw: p.yaw, pitch: 0 }
    const { alien } = p
    if (!alien) return i
    const mind = this.mind(p)
    const player = this.state.players[0]
    const slot = p.slots[p.slot]
    slot.reserve = gear[slot.kind].reserve
    alien.barkAge += dt
    alien.held += dt
    mind.rest -= dt
    mind.think -= dt
    const { seen } = this.perceive(p, alien, mind, player, dt)
    const squad = squadOf(this.state.players, alien.squad)
    const next = decide(alien.kind, {
      action: alien.action,
      held: alien.held,
      seen,
      lead: !!mind.known,
      hidden: mind.hidden,
      firstSight: seen && !mind.met,
      leaderAlive: squad.some((q) => isLeading(q)),
      leaderFell: mind.leaderFell,
      friendFell: mind.friendFell,
      aimed: mind.aimed,
      rested: mind.rest <= 0,
      arrived: !!mind.spot && gap(p.p, mind.spot) < 1.2,
      life: p.life / alien.life,
      shield: alien.shield ? p.shield / alien.shield : 1,
      shieldBroke: mind.shield > 0 && p.shield === 0,
    })
    mind.shield = p.shield
    mind.met ||= seen
    if (next === 'flee') mind.leaderFell = mind.friendFell = false
    if (next !== alien.action) {
      if (alien.action === 'cover') mind.rest = 3.5
      alien.action = next
      alien.held = mind.think = 0
      this.say(alien, next)
    }
    if (mind.think <= 0) {
      this.choose(p, alien, mind)
      mind.think = this.sample(1.3, 1.8)
    }
    alien.pace = paceFor(alien.kind, next)
    i.crouch = breeds[alien.kind].short
    const goal = this.destination(p, alien, mind)
    const slack = next === 'fight' && seen ? (alien.kind === 'alpha' ? 2.6 : 1.3) : 0.7
    const heading = goal && gap(p.p, goal) > slack ? this.heading(p, goal, dt) : undefined
    if (seen && (next === 'fight' || next === 'charge' || (next === 'cover' && mind.hidden === 0)))
      this.attack(p, i, alien, mind, player, dt)
    else if (next === 'startle') i.yaw = this.face(p, toward(p.p, player.p), 14, dt)
    else if (heading !== undefined) i.yaw = this.face(p, heading, 9, dt)
    else if (mind.known && next !== 'cower') i.yaw = this.face(p, toward(p.p, mind.known), 7, dt)
    if (goal && heading !== undefined) this.walk(p, i, goal, heading)
    if (next === 'search' && goal && gap(p.p, goal) < 1.5 && !seen) mind.known = undefined
    if (next === 'fight' && seen) this.footwork(p, i, alien, mind, dt)
    if (next !== 'sleep' && this.evade(p, i) && alien.barkAge > 3) {
      alien.bark = alien.kind === 'alpha' ? 'Hrrk! Grenade!' : 'BOOM ball! BOOM ball!'
      alien.barkAge = 0
      alien.barks++
    }
    return i
  }
}
