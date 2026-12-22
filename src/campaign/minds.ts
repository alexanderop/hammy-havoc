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
  type Shot,
  type State,
} from '../arena.ts'
import type { Terrain } from '../basinLayout.ts'
import { gear } from '../equipment.ts'
import { GroundNavigation } from '../navigation.ts'
import { around } from '../spatial.ts'
import { angle, gap, Routes, toward } from '../sim/bots/routes.ts'
import { bodyInWay, crossesBody, blasts, finishers } from './husks.ts'
import {
  advanceGesture,
  boltPace,
  breeds,
  halfView,
  isSmall,
  muzzleHeight,
  paceFor,
  perform,
  rooted,
  type Action,
  type Alien,
  type Entrance,
} from './alien.ts'
import {
  bash,
  crusher,
  infected,
  martyr,
  nibbler,
  overcharge,
  stalker,
  type Hands,
  type Turn,
} from './beasts.ts'
import { decide } from './brain.ts'
import { rides, speedOf } from '../vehicles.ts'
import {
  bury,
  inside,
  recruit,
  squadOf,
  stances,
  type Campaign,
  type Member,
  type Stance,
} from './mission.ts'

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
  infected: { startle: ['Khh… khhh…', 'W-warm…'], swarm: ['HHHRRAAAA!'] },
}

/** What a bored soldier does between looking around. */
const fidgets = {
  squeaker: ['scratch', 'peer', 'fumble'],
  alpha: ['sniff', 'flex'],
  bulwark: ['polish', 'peer'],
  crusher: ['yawn', 'scratch'],
  stalker: ['scan', 'polish'],
  infected: ['twitch'],
} as const
/** How each one takes the player's fall. */
const gloats = {
  squeaker: 'cheer',
  alpha: 'laugh',
  bulwark: 'bang',
  crusher: 'thump',
  stalker: 'polish',
  infected: 'twitch',
} as const
/** Metres a stand-in for a crowd keeps between two bodies of average width. */
const elbowRoom = 0.78
/** Where reinforcements appear, high enough to be seen coming. */
const dropHeight = 22
/** From the driver's seat to the outside of the buggy. */
const bonnet = 1.3
/** An engine carries further than boots do. */
const engineNoise = 26
/** A buggy slower than this pushes people aside instead of running them over. */
const ramSpeed = 6
/** How far one side notices the other. The player still counts from further away. */
const feudRange = 22
/** How far a Nibbler goes out of its way for a body, and how long one stays fresh. */
const scent = 15
const huskLife = 24
const huskTime = 26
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
  /** Seat of whoever it is fighting, and seconds until it looks for someone better. */
  target: number
  scan: number
  /** Seconds until a buggy can hit it again. */
  bumped: number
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
  target: 0,
  scan: 0,
  bumped: 0,
})

const touches = (b: Block, at: Point, margin: number) =>
  Math.abs(b.x - at.x) < b.w / 2 + margin && Math.abs(b.z - at.z) < b.d / 2 + margin

/** A roof over a position does not stop anyone from standing there. */
const inTheWay = ({ bottom = 0 }: Block) => bottom < headroom
const headroom = 2.8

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
  /** Only a map with a wild brood has aliens that fight each other. */
  private readonly feud: boolean
  /** Which Nibbler is on its way to which body, and how old each body is. */
  private meals = new Map<number, number>()
  private husks = new Map<number, number>()
  constructor(
    private state: State,
    private campaign: Campaign,
    private blocks: Terrain,
    private seed: number,
    private hands: Hands,
  ) {
    this.routes = new Routes(state, blocks)
    this.feud = campaign.mission.squads.some(({ faction }) => faction === 'brood')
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
            if (around(this.blocks, at, 0.72).some((b) => inTheWay(b) && touches(b, at, 0.72)))
              continue
            if (!origin || !navigation.route(origin, at)) continue
            const sheltered = around(this.blocks, at, 1.7).some(
              (b) => b.h > 0.8 && inTheWay(b) && touches(b, at, 1.7),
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
      if (!p.alien || !p.dead || p.alien.waiting || this.fallen.has(p.id)) continue
      this.fallen.add(p.id)
      if (p.alien.kind === 'infected' && !p.alien.buried) {
        p.alien.husk = huskLife
        this.husks.set(p.id, 0)
      }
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
    for (const squad of this.campaign.orders.fill.splice(0)) this.fill(squad)
    for (const p of this.state.players) if (p.alien?.waiting) this.comeIn(p, p.alien, dt)
    this.cool(dt)
    if (this.state.vehicles.length > 0) this.traffic(dt)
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
      recruit(p, home, squad, this.factionOf(squad))
      this.husks.delete(p.id)
      if (!home.body) continue
      p.dead = 1
      bury(p)
    }
  }
  private factionOf(squad: number) {
    return this.campaign.mission.squads[squad].faction
  }

  /** Reinforcements come in and already know where the trouble is. */
  private arrive(squad: number) {
    this.revive(squad)
    for (const p of squadOf(this.state.players, squad)) {
      const { enter: entrance, body } = this.homes.get(p.id) ?? {}
      if (body) continue
      if (entrance && p.alien) {
        p.alien.waiting = true
        p.alien.due = entrance.delay
        p.dead = 1
        continue
      }
      p.p.y += dropHeight + (p.id % 4) * 2.5
      if (p.alien) p.alien.since = 0
      this.mind(p).known = { ...this.state.players[0].p }
    }
  }

  // Out of a vent or a door, one after the other.
  private comeIn(p: Pilot, alien: Alien, dt: number) {
    if (alien.due === Infinity || (alien.due -= dt) > 0) return
    const entrance = this.homes.get(p.id)?.enter
    if (!entrance) return
    // Somebody is standing right on top of it. Wait for them to move.
    if (this.blocked(entrance)) return
    alien.waiting = false
    alien.due = Infinity
    alien.way = entrance.way
    alien.since = 0
    alien.action = 'guard'
    p.dead = 0
    p.p = { ...entrance.at }
    p.v = pt()
    if (entrance.way === 'vent' && entrance.at.y < 1) p.v.y = 7
    p.yaw = entrance.yaw
    this.mind(p).known = { ...this.state.players[0].p }
  }
  private blocked({ at }: Entrance) {
    return this.state.vehicles.some((v) => !v.wait && gap(v.p, at) < 2.4)
  }

  /** A room fills up again behind the player's back. Someone already inside sees them come in. */
  private fill(squad: number) {
    const { zone, members } = this.campaign.mission.squads[squad]
    const watched = zone && inside(this.state.players[0].p, zone)
    if (watched && members.some(({ enter }) => enter)) this.arrive(squad)
    else this.revive(squad)
  }

  // A body stays warm for a while. After that nothing can use it any more.
  private cool(dt: number) {
    for (const [id, age] of this.husks) {
      const body = this.state.players[id]
      if (!body.alien?.husk) {
        this.husks.delete(id)
        this.meals.delete(id)
      } else if (age + dt > huskTime) bury(body)
      else this.husks.set(id, age + dt)
    }
  }

  /** Bodies on the floor take hits too. That is how the player keeps them down. */
  aftermath(shots: readonly Shot[]) {
    for (const shot of shots) {
      const victim = this.state.players[shot.hit]
      const messy = blasts.has(shot.kind) || finishers.has(shot.kind)
      // A blast, a blade or a point-blank shell leaves nothing behind to get up.
      if (shot.ko && messy && victim?.alien?.kind === 'infected') bury(victim)
      if (this.husks.size === 0 || shot.ko) continue
      for (const id of this.husks.keys()) {
        const body = this.state.players[id]
        if (!body.alien?.husk || !crossesBody(shot, body.p)) continue
        body.alien.husk = messy ? 0 : Math.max(0, body.alien.husk - 13)
        if (!body.alien.husk) bury(body)
      }
    }
  }

  // Nibblers would rather have a body than a fight. One each, and the body gets up again.
  private feed(p: Pilot, turn: Turn) {
    const { action } = turn.alien
    if (this.husks.size === 0 || action === 'sleep' || action === 'startle' || action === 'leap')
      return false
    let meal: Pilot | undefined
    let far = Math.min(scent, turn.seen ? turn.distance + 4 : scent)
    for (const id of this.husks.keys()) {
      const eater = this.state.players[this.meals.get(id) ?? p.id]
      const body = this.state.players[id]
      const away = gap(p.p, body.p)
      if ((eater !== p && !eater.dead) || body.team !== p.team || away >= far) continue
      meal = body
      far = away
    }
    if (!meal) return false
    this.meals.set(meal.id, p.id)
    turn.alien.action = 'swarm'
    if (far > 1) {
      turn.go(meal.p)
      return true
    }
    this.raise(meal)
    this.hands.strike(p, p, 999)
    return true
  }
  private raise(p: Pilot) {
    const { alien } = p
    if (!alien) return
    this.husks.delete(p.id)
    this.meals.delete(p.id)
    this.fallen.delete(p.id)
    this.minds.delete(p.id)
    this.routes.forget(p)
    alien.husk = 0
    alien.action = 'startle'
    alien.held = 0
    p.dead = 0
    p.life = alien.life * 0.6
    p.sinceHit = 99
    p.v = pt()
    perform(alien, 'rise')
    this.mind(p).known = { ...this.state.players[0].p }
    this.mind(p).met = true
    alien.barks++
  }

  /** What a moving buggy does to everyone in front of it. */
  private traffic(dt: number) {
    for (const p of this.state.players) {
      if (p.alien) this.mind(p).bumped -= dt
      if (!p.alien?.husk) continue
      if (this.state.vehicles.some((v) => !v.wait && speedOf(v) > 3 && gap(v.p, p.p) < 1.8)) bury(p)
    }
    for (const [index, v] of this.state.vehicles.entries()) {
      const speed = speedOf(v)
      const driver = this.state.players.find((q) => q.ride === index && q.seat === 'driver')
      if (v.wait || !driver || speed < ramSpeed) continue
      for (const p of this.state.players) {
        const { alien } = p
        if (!alien || p.dead || alien.waiting || this.mind(p).bumped > 0) continue
        if (gap(p.p, v.p) > rides[v.kind].radius + 0.5 * alien.girth + 0.25) continue
        if (Math.abs(p.p.y - v.p.y) > 1.8 || !bodyInWay(v, p.p)) continue
        this.mind(p).bumped = 0.6
        this.hands.strike(driver, p, Math.min(140, speed * 6.5))
        if (alien.kind !== 'crusher') {
          this.hands.shove(driver, p, speed * 0.8, 4.5)
          v.v.x *= 0.94
          v.v.z *= 0.94
          continue
        }
        // It does not move. The buggy does.
        v.v.x *= -0.35
        v.v.z *= -0.35
        this.hands.dent(v, 45)
      }
    }
  }

  // Jumping aside is instinct. Heavies stand their ground and the brood does not care.
  private jumpAside(p: Pilot, i: Input, alien: Alien) {
    if (alien.kind !== 'alpha' && alien.kind !== 'squeaker' && alien.kind !== 'bulwark')
      return false
    for (const v of this.state.vehicles) {
      const speed = speedOf(v)
      if (v.wait || speed < ramSpeed) continue
      const x = p.p.x - v.p.x,
        z = p.p.z - v.p.z
      const ahead = (x * v.v.x + z * v.v.z) / speed
      const side = (x * -v.v.z + z * v.v.x) / speed
      if (ahead < 0 || ahead > speed * 0.8 || Math.abs(side) > 3) continue
      const way = Math.atan2(v.v.x, -v.v.z) + (side < 0 ? -1 : 1) * (Math.PI / 2) - i.yaw
      i.forward = Math.cos(way)
      i.right = Math.sin(way)
      i.dash = alien.kind === 'alpha' && !p.dash
      i.fire = i.crouch = false
      alien.pace = Math.max(alien.pace, 1.7)
      return true
    }
    return false
  }

  // One closes in, one swings wide and the rest hold. The player reads that as a plan.
  private assign(squad: number) {
    const alive = squadOf(this.state.players, squad).filter((p) => !p.dead)
    const crew = alive.filter((p) => p.alien?.kind === 'squeaker')
    if (crew.length === 0) return
    const anchor = alive.find((p) => isLeading(p)) ?? crew[0]
    const threat = this.prey(anchor).p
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
      if (station.squad !== undefined) this.revive(station.squad)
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
      const { squad } = alien
      recruit(p, home, squad, this.factionOf(squad))
    }
    // Whoever was lying around when the player fell is no use to anyone now.
    for (const id of this.husks.keys()) bury(this.state.players[id])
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
      !this.visited(alien.squad, this.state.players[0].p, !!this.homes.get(p.id)?.reserve)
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
    const engine = player.ride >= 0 && len(player.v) > 2 && distance < engineNoise
    const heard = !player.dead && (fired || steps || engine || p.sinceHit < 0.05)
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
        // Someone busy with an enemy of its own has no use for this one.
        if (other.known && other.target !== mind.target) continue
        if (!other.known || other.age > 1) {
          other.target = mind.target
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
    const player = this.prey(p)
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
        this.state.players[o.owner].team !== p.team &&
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
    const at = mind.known ?? this.prey(p).p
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
      const side = toward(p.p, this.prey(p).p) + (mind.strafe * Math.PI) / 2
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
      const near = gap(p.p, this.prey(p).p) < crowding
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
    const small = isSmall(kind)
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
    if (kind === 'infected') {
      if (action === 'startle') perform(alien, before === 'sleep' ? 'wake' : 'screech')
      return
    }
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
        if (!this.feed(p, turn)) nibbler(turn)
        return true
      }
      case 'infected': {
        infected(turn)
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

  /** Whoever this alien is after. */
  private prey(p: Pilot) {
    return this.state.players[this.mind(p).target]
  }
  // With two sides on the map it takes the closest enemy it can see, and sticks with it.
  private pick(p: Pilot, alien: Alien, mind: Mind, dt: number) {
    const [player] = this.state.players
    if (!this.feud) return player
    const current = this.prey(p)
    mind.scan -= dt
    const gone = current.dead > 0 || !!current.alien?.waiting
    if (mind.scan > 0 && !(gone && current.alien)) return current
    mind.scan = this.sample(0.4, 0.8)
    const calm = alien.action === 'guard' || alien.action === 'sleep'
    let choice = player
    if (!calm || this.visited(alien.squad, player.p, false)) {
      let best = player.dead ? Infinity : gap(p.p, player.p)
      const eye = add(p.p, pt(0, 1.4))
      for (const q of this.state.players) {
        if (!q.alien || q.dead || q.team === p.team || q.alien.waiting) continue
        const cost = gap(p.p, q.p) - (q === current ? 2 : 0) + (q.alien.action === 'sleep' ? 8 : 0)
        if (cost >= best || cost > feudRange) continue
        if (!this.sightline(eye, add(q.p, pt(0, 1)))) continue
        best = cost
        choice = q
      }
    }
    if (choice !== current) {
      mind.target = choice.id
      mind.exposure = mind.aimed = 0
      mind.known = choice.alien ? { ...choice.p } : undefined
      mind.age = 0
    }
    return choice
  }

  drive(p: Pilot, dt: number): Input {
    const i = { ...input(), yaw: p.yaw, pitch: 0 }
    const { alien } = p
    if (!alien || this.campaign.orders.freeze) return i
    const mind = this.mind(p)
    alien.since += dt
    const player = this.pick(p, alien, mind, dt)
    const slot = p.slots[p.slot]
    if (breeds[alien.kind].armed) slot.reserve = gear[slot.kind].reserve
    // Reinforcements hold their fire until they hit the ground.
    if (p.v.y < -9 && alien.kind !== 'stalker' && alien.kind !== 'nibbler' && alien.way === 'sky')
      return i
    this.mend(alien, dt)
    advanceGesture(alien, dt)
    alien.barkAge += dt
    alien.held += dt
    mind.rest -= dt
    mind.think -= dt
    const sensed = this.perceive(p, alien, mind, player, dt)
    const { seen } = sensed
    // A driver sits behind a bonnet. Teeth and claws only have to reach the metal.
    const distance = Math.max(0, sensed.distance - (player.ride < 0 ? 0 : bonnet))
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
      meek: alien.meek,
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
    if (this.jumpAside(p, i, alien)) return this.settle(p, i, alien, squad)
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
