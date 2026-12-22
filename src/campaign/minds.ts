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
  type Block,
  type Input,
  type Pilot,
  type Point,
  type State,
} from '../arena.ts'
import type { Terrain } from '../basinLayout.ts'
import { gear } from '../equipment.ts'
import { GroundNavigation } from '../navigation.ts'
import { around } from '../spatial.ts'
import { angle, gap, Routes, toward } from '../sim/bots/routes.ts'
import {
  advanceGesture,
  boltPace,
  breeds,
  enlist,
  halfView,
  muzzleHeight,
  paceFor,
  perform,
  promote,
  rooted,
  type Action,
  type Alien,
} from './alien.ts'
import {
  bash,
  crusher,
  martyr,
  nibbler,
  overcharge,
  stalker,
  type Hands,
  type Turn,
} from './beasts.ts'
import { decide } from './brain.ts'
import { inside, squadOf, stances, type Campaign, type Member, type Stance } from './mission.ts'

// Distances in arena units, times in simulation seconds.
const senses = {
  sight: 36,
  hearing: 28,
  muffled: 13,
  footsteps: 9,
  halfView,
  memory: 9,
  shout: 24,
}
const grenadeAlarm = 5.5
const planned = 0.57
/** Metres between firing positions. Dense enough that there is always a next move. */
const spacing = 1.9
const personalSpace = 4.4
/** An Alpha steps back from anyone closer than this. */
const crowding = 5.2
/** Time from raising the arm to letting go. The player has to be able to read it. */
const release = 0.45
/** The roar before a charge. Long enough to raise a weapon or step aside. */
const windup = 0.55
const lines: Partial<Record<Alien['kind'], Partial<Record<Action, readonly string[]>>>> = {
  squeaker: {
    startle: ['Eep! Fuzzy thing!', 'It’s here! It’s HERE!'],
    cover: ['Don’t aim at ME!', 'Hiding! Hiding!'],
    flee: ['Boss down! RUN!', 'Eeeeeek!', 'Not the face!', 'I quit!'],
    cower: ['Is it gone?', 'Please be gone…'],
    search: ['Where’d it go?'],
    suppress: ['It’s behind there!', 'I saw it! I SAW it!'],
    throw: ['Boom ball away!', 'Catch THIS!'],
    martyr: ['TAKE YOU WITH ME!', 'WAAAAAAH!'],
  },
  alpha: {
    startle: ['GRAAAH!'],
    cover: ['Shield! Shield!'],
    charge: ['ENOUGH! I CRUSH YOU!'],
    search: ['Come out, furball.'],
    suppress: ['Keep it pinned!'],
    throw: ['TASTE FIRE!'],
    taunt: ['You DARE?!'],
  },
  bulwark: {
    startle: ['Shell up!'],
    recover: ['My shell!', 'Guard’s open!'],
    slam: ['Back! BACK!', 'Shell first!'],
    brace: ['Holding…', 'Is that all?'],
    suppress: ['Hold the line.'],
  },
  crusher: {
    startle: ['HRRRNNN.'],
    charge: ['RRRAAAAGH!'],
    slam: ['SMASH!'],
  },
  stalker: { aim: ['Hold still…'], leap: ['Tsk.'] },
  nibbler: { startle: ['Nyam?'] },
}

/** What a bored soldier does between looking around. */
const fidgets = {
  squeaker: ['scratch', 'peer', 'fumble'],
  alpha: ['sniff', 'flex'],
  bulwark: ['polish', 'peer'],
  crusher: ['yawn', 'scratch'],
  stalker: ['scan', 'polish'],
} as const
/** How each one takes the player's fall. */
const gloats = {
  squeaker: 'cheer',
  alpha: 'laugh',
  bulwark: 'bang',
  crusher: 'thump',
  stalker: 'polish',
} as const
/** Metres a stand-in for a crowd keeps between two bodies of average width. */
const elbowRoom = 0.78
/** Where reinforcements appear, high enough to be seen coming. */
const dropHeight = 22
/** How far a guard wanders from its post. */
const beat = 2.6

type Spot = { at: Point; sheltered: boolean }
type Role = 'press' | 'hold' | 'flank'

const isLeading = (p: Pilot) => !p.dead && p.alien?.kind === 'alpha'

export type Mind = {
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
  /** Where it stood before. Firing twice from one place looks lazy. */
  left: Point | undefined
  role: Role
  nerve: number
  shock: number
  thrown: boolean
  exposed: boolean
  peeks: number
  /** Spent its one big attack. */
  spent: boolean
  airborne: boolean
  /** Time until it may hold the trigger for a charged bolt. */
  surge: number
  broken: boolean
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
  /** Time until it does something idle, and where it is wandering meanwhile. */
  bored: number
  stroll: Point | undefined
  tripped: boolean
  gloated: boolean
}
const freshMind = (p: Pilot, nerve: number): Mind => ({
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
  left: undefined,
  role: 'hold',
  nerve,
  shock: 0,
  thrown: false,
  exposed: false,
  peeks: 0,
  spent: false,
  airborne: false,
  surge: 3 + nerve * 3,
  broken: false,
  think: 0,
  burst: -nerve,
  shot: 0,
  sway: pt(),
  strafe: 1,
  planted: true,
  low: false,
  evade: 2,
  bored: 1 + nerve * 4,
  stroll: undefined,
  tripped: false,
  gloated: false,
})

const touches = (b: Block, at: Point, margin: number) =>
  Math.abs(b.x - at.x) < b.w / 2 + margin && Math.abs(b.z - at.z) < b.d / 2 + margin

export class AlienMinds {
  private minds = new Map<number, Mind>()
  private homes = new Map<number, Member & { squad: number }>()
  private fallen = new Set<number>()
  private quiet = 0
  private alarm = 0
  private grenades: number[]
  private reshuffle = 0
  readonly ground: Record<Stance, Spot[]>[]
  private routes: Routes
  constructor(
    private state: State,
    private campaign: Campaign,
    private blocks: Terrain,
    private seed: number,
    private hands: Hands,
  ) {
    this.routes = new Routes(state, blocks)
    let seat = 1
    for (const [squad, { members }] of campaign.mission.squads.entries())
      for (const member of members) this.homes.set(seat++, { ...member, squad })
    this.grenades = campaign.squads.map(() => 5)
    this.ground = campaign.mission.squads.map((_, index) => this.survey(index))
  }

  // Bungie's designers placed hundreds of firing positions by hand. Fill each
  // stage's territory with a grid instead and keep what a body can stand on.
  private survey(squad: number) {
    const { ground, members } = this.campaign.mission.squads[squad]
    const origin = members.find((member) => !member.at.y)?.at
    const navigation = new GroundNavigation(this.state, this.blocks)
    const spots = (stance: Stance) => {
      const found: Spot[] = []
      for (const zone of ground[stance])
        for (let x = zone.x - zone.w / 2; x <= zone.x + zone.w / 2 + 0.01; x += spacing)
          for (let z = zone.z - zone.d / 2; z <= zone.z + zone.d / 2 + 0.01; z += spacing) {
            const at = pt(x, 0, z)
            if (around(this.blocks, at, 0.72).some((b) => touches(b, at, 0.72))) continue
            if (!origin || !navigation.route(origin, at)) continue
            const sheltered = around(this.blocks, at, 1.7).some(
              (b) => b.h > 0.8 && touches(b, at, 1.7),
            )
            found.push({ at, sheltered })
          }
      return found
    }
    return { forward: spots('forward'), fallback: spots('fallback'), laststand: spots('laststand') }
  }

  // Sampled when a decision changes, never per frame.
  private sample(min: number, max: number) {
    this.seed = (1_664_525 * this.seed + 1_013_904_223) >>> 0
    return min + ((max - min) * this.seed) / 4_294_967_296
  }

  private mind(p: Pilot) {
    let mind = this.minds.get(p.id)
    if (!mind) this.minds.set(p.id, (mind = freshMind(p, this.sample(0, 1))))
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
        // Bad news travels. Nobody starts running on exactly the same frame.
        mind.shock = this.sample(0.02, 0.4)
        if (p.alien.kind === 'alpha') mind.leaderFell = true
        else if (friend.alien?.kind === p.alien.kind) mind.friendFell = true
        // Crushers fight as a pair. The survivor stops being careful.
        if (p.alien.kind === 'crusher' && friend.alien?.kind === 'crusher')
          friend.alien.enraged = true
      }
    }
    for (const p of this.state.players) {
      this.guardBroke(p)
      this.plummet(p, dt)
    }
    for (const squad of this.campaign.orders.revive.splice(0)) this.revive(squad)
    for (const squad of this.campaign.orders.summon.splice(0)) this.arrive(squad)
    for (const index of this.grenades.keys()) this.grenades[index] -= dt
    this.reshuffle -= dt
    if (this.reshuffle > 0) return
    this.reshuffle = 1.5
    for (const index of this.campaign.squads.keys()) this.assign(index)
  }

  // The world stops moving the dead, but one shot in mid-air still has to come down.
  private plummet(p: Pilot, dt: number) {
    if (!p.dead || !p.alien || p.alien.waiting || p.p.y < 0.01) return
    const below = trace(add(p.p, pt(0, 0.1)), pt(0, -1), this.blocks, 40) - 0.1
    if (below < 0.02) {
      p.v.y = 0
      return
    }
    p.v.y -= 26 * dt
    p.p.y -= Math.min(below, Math.max(0, -p.v.y * dt))
  }

  // Losing a Bulwark's shield is bad news for everyone standing behind it.
  private guardBroke(p: Pilot) {
    const { alien } = p
    if (!alien?.plateMax || p.dead) return
    const mind = this.mind(p)
    if (mind.broken === !alien.plate) return
    mind.broken = !alien.plate
    if (!mind.broken) return
    for (const friend of squadOf(this.state.players, alien.squad))
      if (friend.alien?.kind === 'squeaker' && !friend.dead && gap(friend.p, p.p) < 7)
        this.mind(friend).exposed = true
  }

  /** Put a whole squad back the way the mission placed it. */
  revive(squad: number) {
    this.grenades[squad] = 5
    for (const p of this.state.players) {
      const home = this.homes.get(p.id)
      if (home?.squad !== squad) continue
      this.fallen.delete(p.id)
      this.minds.delete(p.id)
      this.routes.forget(p)
      p.dead = 0
      p.sinceHit = 99
      p.meleeTime = p.throwTime = p.dash = p.cool = p.broken = 0
      p.p = { ...home.at }
      p.v = pt()
      enlist(p, home.kind, squad, !!home.asleep, home.yaw)
      if (home.boss) promote(p, home.boss)
    }
  }

  /** Reinforcements fall out of the sky and already know where the trouble is. */
  private arrive(squad: number) {
    this.revive(squad)
    for (const p of squadOf(this.state.players, squad)) {
      p.p.y += dropHeight + (p.id % 4) * 2.5
      this.mind(p).known = { ...this.state.players[0].p }
    }
  }

  // One closes in, one swings wide and the rest hold. The player reads that as a plan.
  private assign(squad: number) {
    const threat = this.state.players[0].p
    const alive = squadOf(this.state.players, squad).filter((p) => !p.dead)
    const crew = alive.filter((p) => p.alien?.kind === 'squeaker')
    if (crew.length === 0) return
    const anchor = alive.find((p) => isLeading(p)) ?? crew[0]
    const swing = (p: Pilot) =>
      Math.abs(angle(toward(threat, p.p) - toward(threat, anchor.p))) + this.mind(p).nerve * 0.2
    const wide = crew.length > 1 ? [...crew].sort((a, b) => swing(b) - swing(a))[0] : undefined
    const close = crew
      .filter((p) => p !== wide)
      .sort((a, b) => gap(a.p, threat) - gap(b.p, threat))[0]
    for (const p of crew)
      this.mind(p).role = p === wide ? 'flank' : p === close && crew.length > 2 ? 'press' : 'hold'
    for (const p of crew) if (p.alien) p.alien.role = this.mind(p).role
  }

  /** A fall rewinds the encounter. In a mission the dead stay down. */
  regroup() {
    const station = this.campaign.mission.stations?.[this.campaign.station]
    if (station) {
      this.revive(station.squad)
      return
    }
    for (const p of this.state.players) {
      const { alien } = p
      const home = this.homes.get(p.id)
      if (!alien || !home || p.dead) continue
      this.minds.delete(p.id)
      this.routes.forget(p)
      p.v = pt()
      p.p = { ...home.at }
      enlist(p, alien.kind, alien.squad, !!home.asleep, home.yaw)
      if (home.boss) promote(p, home.boss)
    }
    this.grenades = this.grenades.map(() => 5)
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
    // Folding down to aim must not hide the target it is aiming at.
    const posture = alien.kind === 'stalker' ? { ...p, crouched: false } : p
    const eye = add(p.p, pt(0, pilotCenterHeight(posture) * 1.5))
    const body = add(player.p, pt(0, pilotCenterHeight(player)))
    const distance = gap(p.p, player.p)
    const bearing = Math.abs(angle(toward(p.p, player.p) - p.yaw))
    const clear = distance < senses.sight && this.sightline(eye, add(player.p, pt(0, 2.3)))
    const calm = alien.action === 'guard' || alien.action === 'sleep'
    if (
      calm &&
      p.sinceHit > 0.05 &&
      !this.visited(alien.squad, player.p, !!this.homes.get(p.id)?.reserve)
    )
      return { seen: false, distance }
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

  // A bay in the proving grounds stays calm until someone walks in, so passing
  // one gate never spoils the test behind it.
  private visited(squad: number, at: Point, reserve: boolean) {
    const station = this.campaign.mission.stations?.find((bay) => bay.squad === squad)
    if (station && !inside(at, station.zone, 1.5)) return false
    const { zone } = this.campaign.mission.squads[squad]
    if (zone && !inside(at, zone, 3)) return false
    // Reserves join once the front line has taken losses.
    return !reserve || this.campaign.squads[squad].stance !== stances[0]
  }

  private say(alien: Alien, action: Action) {
    const options = lines[alien.kind]?.[action]
    if (!options) return
    // Panic has its own timer, so chatter can never swallow the line that explains it.
    const speaks = action === 'flee' ? !this.alarm : !this.quiet || alien.kind === 'alpha'
    // Everyone still squeals, but one legible line beats four overlapping ones.
    if (!speaks) {
      if (action === 'flee' || !this.isSoldier(alien)) alien.barks++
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

  private isSoldier({ kind }: Alien) {
    return kind === 'squeaker' || kind === 'alpha'
  }

  // One set of positions, ranked differently by every action.
  private choose(p: Pilot, alien: Alien, mind: Mind) {
    const player = this.state.players[0]
    const threat = mind.known ?? player.p
    const ground = this.ground[alien.squad]
    const { stance } = this.campaign.squads[alien.squad]
    const { action } = alien
    const fighting =
      action === 'fight' || action === 'suppress' || action === 'throw' || action === 'peek'
    // A shield wall gives no ground until the shield is gone.
    const line = alien.plate ? stances[0] : stance
    const spots = fighting || action === 'cover' ? ground[line] : ground.laststand
    const friends = squadOf(this.state.players, alien.squad).filter((q) => q !== p && !q.dead)
    const anchor = friends.find((q) => isLeading(q)) ?? friends[0]
    const axis = anchor ? toward(threat, anchor.p) : 0
    // Weakness invites pressure. A broken shield brings the leader forward.
    const eager = alien.kind === 'alpha' && player.shield <= 0 ? 4 : 0
    const range = breeds[alien.kind].range - (mind.role === 'press' ? 2.5 : eager)
    const shells = friends.filter((q) => q.alien?.plate && alien.kind === 'squeaker')
    let best = Infinity
    let choice: Point | undefined
    for (const { at: spot, sheltered } of spots) {
      const travel = gap(p.p, spot),
        distance = gap(spot, threat)
      let cost = 0
      if (fighting) cost = Math.abs(distance - range) * 1.1 + travel * 0.35 - (sheltered ? 1.2 : 0)
      else if (action === 'cover') cost = travel + Math.max(0, 7 - distance) * 2
      else cost = travel * 0.1 - distance * 1.2
      for (const q of friends) {
        const room = gap(this.mind(q).spot ?? q.p, spot)
        if (room < 3.4) cost += (3.4 - room) * 3
      }
      if (fighting && mind.role === 'flank' && anchor)
        cost += Math.max(0, 1.1 - Math.abs(angle(toward(threat, spot) - axis))) * 7
      if (action === 'peek') cost = travel * 2.5
      else if (mind.left && gap(mind.left, spot) < 2.6) cost += 3.5
      // A walking shield beats a crate. Tuck in behind it.
      for (const q of shells)
        if (gap(q.p, spot) < 3.6 && distance > gap(q.p, threat) + 0.8) cost -= 7
      // Rays cost far more than arithmetic. Only test spots that could still win.
      if (cost >= best) continue
      const exposed = this.sightline(add(threat, pt(0, 2)), add(spot, pt(0, 1.4)))
      if (fighting && !exposed) cost += 14
      if (!fighting && exposed) cost += action === 'cover' ? 30 : 8
      if (cost >= best) continue
      best = cost
      choice = spot
    }
    mind.left = mind.spot
    mind.spot = choice
  }

  private destination(p: Pilot, alien: Alien, mind: Mind) {
    switch (alien.action) {
      case 'sleep':
      case 'startle':
      case 'taunt':
      case 'throw':
      case 'recover':
      case 'aim':
      case 'leap':
      case 'swarm':
      case 'martyr':
      case 'slam':
      case 'brace':
      case 'suppress': {
        return
      }
      case 'guard': {
        return this.campaign.squads[alien.squad].stance === stances[0]
          ? (mind.stroll ?? this.homes.get(p.id)?.at)
          : mind.spot
      }
      case 'charge': {
        return alien.held < windup ? undefined : mind.known
      }
      case 'search': {
        return mind.known
      }
      case 'fight':
      case 'peek':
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
    const pinning = alien.action === 'suppress' && mind.known
    const at = pinning || player.p
    const distance = gap(p.p, at)
    const speed = (alien.kind === 'alpha' ? 43 : 38) * boltPace
    // Lead part of the way, so changing direction still beats the shot.
    const aimAt = pinning ? at : add(at, player.v, (distance / speed) * 0.5)
    const line = sub(add(aimAt, pt(0, pilotCenterHeight(player))), add(p.p, pt(0, muzzleHeight(p))))
    const yaw = Math.atan2(line.x, -line.z)
    // Blind fire is noise and pressure, not a punishment for hiding.
    const spread = pinning ? 2.2 : 1
    const turn = angle(yaw + mind.sway.x * spread - p.yaw)
    i.yaw = this.face(p, yaw + mind.sway.x * spread, 12, dt)
    i.pitch = Math.atan2(line.y, Math.hypot(line.x, line.z)) + mind.sway.y * spread
    // A hit knocks a small body off its aim.
    if (alien.kind === 'squeaker' && p.sinceHit < 0.05) mind.burst = Math.min(mind.burst, -0.6)
    if (alien.action !== 'charge' && Math.abs(turn) < 0.3 && !i.fire) this.shoot(i, alien, mind, dt)
    if (alien.kind === 'alpha' && !pinning) i.melee = distance < 2.7 && !p.meleeTime
  }

  // Aim just short of the target. The bounce covers the rest.
  private lob(p: Pilot, i: Input, alien: Alien, mind: Mind, dt: number) {
    const at = mind.known ?? this.state.players[0].p
    i.yaw = this.face(p, toward(p.p, at), 14, dt)
    if (alien.held < release || mind.thrown) return
    mind.thrown = true
    const range = Math.max(2, gap(p.p, at) - 1.2)
    let error = Infinity
    for (let pitch = -0.4; pitch < 0.62; pitch += 0.04) {
      const rise = 5 + 16 * Math.sin(pitch)
      const time = (rise + Math.sqrt(rise ** 2 + 36 * pilotCenterHeight(p))) / 18
      const miss = Math.abs(16 * Math.cos(pitch) * time - range)
      if (miss >= error) continue
      error = miss
      i.pitch = pitch
    }
    p.bombs.pop = 2
    i.grenade = true
  }

  // Bodies swing round at a limited rate, so running behind one buys real time.
  private face(p: Pilot, yaw: number, response: number, dt: number) {
    const limit = breeds[p.alien?.kind ?? 'squeaker'].turn * dt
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
      const near = gap(p.p, this.state.players[0].p) < crowding
      // The Alpha circles, and gives ground step by step when crowded. Squeakers hop.
      alien.move = tall ? (near ? 'backpedal' : 'sidestep') : 'scoot'
      if (!tall) alien.pace *= 1.2
      i.right = mind.strafe * (tall ? (near ? 0.45 : 1) : 0.8)
      i.forward = tall ? (near ? -0.8 : 0.25) : 0
    }
  }

  // Everything here is for show. It never changes what the brain decided, but
  // the feet wait for it, so each performance has to be worth the time.
  private emote(alien: Alien, mind: Mind, before: Action) {
    const { kind, action } = alien
    if (kind === 'nibbler') return
    const small = kind === 'squeaker'
    // Stay reeling from a hit, but drop anything lighter.
    const urgent =
      before === 'guard' ||
      action === 'charge' ||
      action === 'cover' ||
      action === 'throw' ||
      action === 'slam' ||
      action === 'brace'
    if (urgent && alien.gesture !== 'stun' && action !== 'recover') alien.gesture = undefined
    if (kind === 'bulwark' || kind === 'crusher') {
      if (action === 'startle') perform(alien, kind === 'bulwark' ? 'bang' : 'thump')
      return
    }
    if (kind === 'stalker') return
    if (action === 'startle')
      perform(alien, small ? (before === 'sleep' ? 'wake' : 'alarm') : 'roar')
    else if (action === 'taunt') {
      perform(alien, 'roar')
      alien.gestureAge = 0.2
    } else if (before === 'startle' && action === 'fight') {
      if (!small) perform(alien, 'order')
      else if (mind.nerve < 0.35) perform(alien, 'point')
    }
    if (action === 'flee') mind.tripped = false
  }

  private idle(p: Pilot, alien: Alien, mind: Mind, player: Pilot, dt: number) {
    const { kind, action } = alien
    if (kind === 'nibbler') return
    if (action === 'flee' && !mind.tripped && alien.held > 0.9) {
      // Decide once per panic. A second fall in a row stops being funny.
      mind.tripped = true
      if (kind === 'squeaker' && this.sample(0, 1) < 0.4) perform(alien, 'stumble')
    }
    if (!player.dead) mind.gloated = false
    else if (!mind.gloated && action !== 'sleep' && gap(p.p, player.p) < senses.sight) {
      mind.gloated = true
      if (action !== 'flee' && action !== 'cower' && action !== 'leap') perform(alien, gloats[kind])
    }
    if (action !== 'guard') {
      mind.stroll = undefined
      return
    }
    mind.bored -= dt
    if (mind.bored > 0 || alien.gesture) return
    mind.bored = this.sample(2.2, 5)
    const home = this.homes.get(p.id)?.at
    // A Stalker stays on its perch.
    if (home && kind !== 'stalker' && this.sample(0, 1) < 0.5) {
      const way = aim(this.sample(-Math.PI, Math.PI), 0)
      const to = this.standable(add(home, way, this.sample(1, beat)))
      if (this.sightline(add(home, pt(0, 0.6)), add(to, pt(0, 0.6)))) mind.stroll = to
      return
    }
    const options = fidgets[kind]
    perform(
      alien,
      options[Math.min(options.length - 1, Math.floor(this.sample(0, options.length)))],
    )
  }

  private mend(alien: Alien, dt: number) {
    alien.stun = Math.max(0, alien.stun - dt)
    alien.plateHit += dt
    if (!alien.plateMax || alien.plateHit < (alien.plate ? 4 : 7)) return
    alien.plate = Math.min(alien.plateMax, alien.plate + dt * 60)
  }

  /** Aliens that do not fight like soldiers. Returns true once it has decided everything. */
  private beast(
    p: Pilot,
    i: Input,
    alien: Alien,
    mind: Mind,
    player: Pilot,
    sensed: Pick<Turn, 'dt' | 'seen' | 'distance' | 'squad' | 'claims'>,
  ) {
    const { dt } = sensed
    const turn: Turn = {
      p,
      i,
      alien,
      mind,
      player,
      ...sensed,
      hands: this.hands,
      sample: (min, max) => this.sample(min, max),
      face: (yaw, response) => {
        i.yaw = this.face(p, yaw, response, dt)
      },
      go: (goal, look = true) => {
        const heading = this.heading(p, goal, dt)
        if (look) i.yaw = this.face(p, heading, 9, dt)
        this.walk(p, i, goal, heading)
      },
      sightline: (from, to) => this.sightline(from, to),
    }
    if (alien.action === 'recover') return true
    if (alien.action === 'martyr') {
      martyr(turn)
      return true
    }
    switch (alien.kind) {
      case 'crusher': {
        crusher(turn)
        return true
      }
      case 'stalker': {
        stalker(turn, this.campaign.mission.squads[alien.squad].perches ?? [])
        return true
      }
      case 'nibbler': {
        nibbler(turn)
        return true
      }
      case 'bulwark': {
        if (alien.action === 'slam') {
          bash(turn)
          return true
        }
        overcharge(turn)
        if (alien.action !== 'brace') return false
        i.fire = false
        i.crouch = true
        turn.face(toward(p.p, mind.known ?? player.p), 8)
        return true
      }
      case 'squeaker':
      case 'alpha': {
        alien.heat = 0
        return false
      }
    }
  }

  // Two big bodies in one spot read as a glitch, and hide each other's tells.
  private spread(p: Pilot, i: Input, alien: Alien, squad: Pilot[]) {
    if (p.v.y || alien.kind === 'nibbler' || alien.kind === 'stalker') return
    for (const q of squad) {
      if (q === p || q.dead || !q.alien) continue
      const room = elbowRoom * (alien.girth + q.alien.girth),
        apart = gap(p.p, q.p)
      if (apart >= room || Math.abs(p.p.y - q.p.y) > 1.5) continue
      // The heavier one keeps its line. Two of a kind both give way.
      const yields = q.alien.girth >= alien.girth ? 1 : 0.25
      const push = Math.min(1, ((room - apart) / room) * 2.5) * yields
      const away = (apart > 0.01 ? toward(q.p, p.p) : p.id) - i.yaw
      i.forward += Math.cos(away) * push
      i.right += Math.sin(away) * push
    }
  }

  private settle(p: Pilot, i: Input, alien: Alien, squad: Pilot[]) {
    if (!rooted(alien) || i.dash) {
      this.spread(p, i, alien, squad)
      return i
    }
    i.forward = i.right = 0
    i.fire = i.melee = false
    return i
  }

  drive(p: Pilot, dt: number): Input {
    const i = { ...input(), yaw: p.yaw, pitch: 0 }
    const { alien } = p
    if (!alien || this.campaign.orders.freeze) return i
    const mind = this.mind(p)
    const player = this.state.players[0]
    const slot = p.slots[p.slot]
    if (breeds[alien.kind].armed) slot.reserve = gear[slot.kind].reserve
    // Reinforcements hold their fire until they hit the ground.
    if (p.v.y < -9 && alien.kind !== 'stalker' && alien.kind !== 'nibbler') return i
    this.mend(alien, dt)
    advanceGesture(alien, dt)
    alien.barkAge += dt
    alien.held += dt
    mind.rest -= dt
    mind.think -= dt
    const { seen, distance } = this.perceive(p, alien, mind, player, dt)
    const squad = squadOf(this.state.players, alien.squad)
    mind.shock -= dt
    const hidden = squad.filter((q) => q !== p && !q.dead && q.alien?.action === 'cover')
    const hiding = hidden.length
    const allies = squad.filter((q) => q !== p && !q.dead).length
    // Flush a hidden player, or break up a long stand-off in the open.
    const flush = !seen && mind.known && mind.hidden > 0.5 && mind.hidden < 3.5
    const stalemate = seen && mind.exposure > 5
    const lob =
      this.grenades[alien.squad] <= 0 &&
      (flush || stalemate) &&
      distance > 6 &&
      distance < 17 &&
      !p.throwTime
    const next = decide(alien.kind, {
      action: alien.action,
      held: alien.held,
      seen,
      lead: !!mind.known,
      hidden: mind.hidden,
      firstSight: seen && !mind.met && mind.exposure > mind.nerve * 0.35,
      noticing: seen && !mind.met && mind.exposure <= mind.nerve * 0.35,
      leaderAlive: squad.some((q) => isLeading(q)),
      leaderFell: mind.leaderFell && mind.shock <= 0,
      friendFell: mind.friendFell && mind.shock <= 0,
      aimed: mind.aimed,
      rested: mind.rest <= 0,
      near: seen && distance < (alien.kind === 'stalker' ? 9 : personalSpace),
      distance,
      exposed: mind.exposed,
      hurt: p.sinceHit < 0.06,
      waiting: hidden.some((q) => (q.alien?.held ?? 9) < 0.8),
      peeks: mind.peeks,
      defensive: this.campaign.squads[alien.squad].stance !== stances[0],
      desperate: allies === 0 || mind.nerve > 0.7,
      spent: mind.spent,
      stunned: alien.stun > 0,
      enraged: alien.enraged,
      plate: alien.plate,
      pressed: alien.plate > 0 && alien.plate < alien.plateMax * 0.7 && alien.plateHit < 0.3,
      yielding: !alien.enraged && squad.some((q) => q !== p && this.committed(q, alien.kind)),
      crowded: hiding > 0,
      nerve: mind.nerve,
      proud: mind.nerve > 0.4,
      lob: !!lob,
      arrived:
        alien.kind === 'stalker'
          ? !mind.airborne && alien.held > 0.1
          : !!mind.spot && gap(p.p, mind.spot) < 1.2,
      // A boss keeps its head until the last phase. Only then does it start to charge.
      life: p.life / alien.life + (alien.boss ? 0.27 : 0),
      shield: alien.shield ? p.shield / alien.shield : 1,
      shieldBroke: mind.shield > 0 && p.shield === 0,
    })
    mind.shield = p.shield
    mind.met ||= seen && next === 'startle'
    if (next === 'flee') mind.leaderFell = mind.friendFell = false
    if (next === 'startle') mind.exposed = false
    if (next === 'peek' && alien.action !== 'peek') mind.peeks++
    if (next === 'fight' || next === 'flee') mind.peeks = 0
    const before = alien.action
    if (next !== alien.action) {
      if (alien.action === 'cover' || (alien.action === 'brace' && next !== 'slam')) {
        mind.rest = this.sample(3, 6)
        mind.nerve = this.sample(0, 1)
      }
      alien.action = next
      alien.held = mind.think = 0
      if (next === 'throw') {
        mind.thrown = false
        this.grenades[alien.squad] = this.sample(7, 10)
      }
      this.say(alien, next)
      this.emote(alien, mind, before)
    }
    this.idle(p, alien, mind, player, dt)
    alien.pace = paceFor(alien.kind, next)
    alien.move = 'walk'
    alien.gaze = next === 'sleep' ? undefined : mind.known
    alien.goal = undefined
    i.crouch = breeds[alien.kind].short
    const claims = squad.flatMap((q) => (q === p || q.dead ? [] : [q.p, this.mind(q).spot ?? q.p]))
    const beast = this.beast(p, i, alien, mind, player, { dt, seen, distance, squad, claims })
    if (beast) return this.settle(p, i, alien, squad)
    if (mind.think <= 0) {
      this.choose(p, alien, mind)
      // How long a position stays good. Then it finds another one.
      mind.think = alien.kind === 'alpha' ? this.sample(1.7, 3.2) : this.sample(2.2, 4.4)
    }
    const goal = this.destination(p, alien, mind)
    alien.goal = goal
    const slack = next === 'fight' && seen ? (alien.kind === 'alpha' ? 1.6 : 1) : 0.7
    const heading = goal && gap(p.p, goal) > slack ? this.heading(p, goal, dt) : undefined
    if (next === 'throw') this.lob(p, i, alien, mind, dt)
    else if (
      next === 'suppress' ||
      (seen && (next === 'fight' || next === 'charge' || next === 'cover' || next === 'peek'))
    )
      this.attack(p, i, alien, mind, player, dt)
    else if (next === 'startle' || next === 'taunt')
      i.yaw = this.face(p, toward(p.p, player.p), 14, dt)
    else if (heading !== undefined) i.yaw = this.face(p, heading, 9, dt)
    else if (mind.known && next !== 'cower') i.yaw = this.face(p, toward(p.p, mind.known), 7, dt)
    if (goal && heading !== undefined) this.walk(p, i, goal, heading)
    if (next === 'search' && goal && gap(p.p, goal) < 1.5 && !seen) mind.known = undefined
    if (next === 'suppress') i.crouch = true
    if (next === 'fight' && seen && alien.kind !== 'bulwark') this.footwork(p, i, alien, mind, dt)
    if (next !== 'sleep' && next !== 'throw' && this.evade(p, i) && alien.barkAge > 3) {
      alien.bark = alien.kind === 'alpha' ? 'Hrrk! Grenade!' : 'BOOM ball! BOOM ball!'
      alien.barkAge = 0
      alien.barks++
    }
    return this.settle(p, i, alien, squad)
  }

  /** In the middle of a rush, a slam or the opening after it. */
  private committed({ alien, dead }: Pilot, kind: Alien['kind']) {
    if (dead || alien?.kind !== kind) return false
    return alien.action === 'charge' || alien.action === 'slam' || alien.action === 'recover'
  }
}
