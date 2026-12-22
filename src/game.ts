import { AlienMinds } from './campaign/minds.ts'
import { Garage } from './campaign/garage.ts'
import {
  advanceMission,
  jumpToAct,
  rewind,
  checkpoint,
  deploy,
  type Campaign,
  type Mission,
} from './campaign/mission.ts'
import { noMove, standardRules } from './customRules.ts'
import { countdown, snapSecond } from './sim/time.ts'
import { fieldActions, fieldSupplies } from './sim/field.ts'
import { abilities, choose, createEscort, updateEscort, spawnEscort } from './escort.ts'
import { oddballMode, escortMode } from './matchRules.ts'
import { Destruction } from './sim/destruction.ts'
import { missionGates } from './campaign/gates.ts'
import { garageDoors } from './maps/overdrive/shutters.ts'
import { movePilot } from './prediction/movePilot.ts'
import { newValley, tickValley } from './valley.ts'
import { majorChomp } from './chomp.ts'
import { ArenaBots } from './arenaBots.ts'
import {
  createBall,
  updateBall,
  settleFlags,
  teamRosterSize,
  placeTeammate,
  updateFlags,
  allied,
} from './flags.ts'
import { botLooks } from './botLooks.ts'
import { tickSystems, crossSystems } from './basinSystems.ts'
import { crossGate, type RidgeGate } from './basinLayout.ts'
import { hurtVehicle, moveFleet, separatePilot } from './vehicles.ts'
import { advanceVitals, recover } from './vitals.ts'
import { playerCount } from './roster.ts'
import type { ArenaDefinition } from './maps/definition.ts'
import { compileArena, type Layout } from './maps/compiler.ts'
import {
  deathmatchMode,
  fiestaMode,
  isTeamMode,
  invasionMode,
  ctfMode,
  type Options,
} from './catalog.ts'
import {
  dealFiesta,
  stowOffhand,
  practiceTarget,
  sub,
  len,
  input,
  zone,
  targets,
  pilot,
  standings,
  type Block,
  type Input,
  type Point,
  type State,
  type Shot,
  type Pilot,
} from './arena.ts'
import { pingDuration, type TeamPing } from './party.ts'
import { Combat, spot } from './combat.ts'
import { actions } from './equipment.ts'
export * from './arena.ts'
const campaignClock = 3600
const alienGrave = 0.5
// Cosmetic only. Never hold a gameplay input to finish a step.
function updateDance(p: Pilot, i: Input, dt: number) {
  if (
    p.bot ||
    p.dead ||
    p.ride >= 0 ||
    p.jet ||
    p.grapple ||
    p.v.y ||
    p.warp ||
    p.sinceHit === 0 ||
    i.forward ||
    i.right ||
    i.fly ||
    i.dash ||
    i.zoom ||
    i.fire ||
    (p.dual && (i.altFire || p.offhand.reload || p.offhand.cool)) ||
    actions.some((action) => action !== 'dance' && i[action]) ||
    p.reload ||
    p.swapTime ||
    p.meleeTime ||
    p.throwTime ||
    p.cool ||
    p.nova
  )
    p.dance = 0
  else if (i.dance) p.dance = p.dance ? 0 : dt
  else if (p.dance) p.dance += dt
}

export class Game {
  readonly destruction: Destruction
  private readonly syncDoors: ReturnType<typeof garageDoors>
  private readonly syncGates: ReturnType<typeof missionGates>
  private arenaBots: ArenaBots
  private aliens: AlienMinds | undefined
  private garage: Garage | undefined
  blocks: Block[]
  state: State
  inputs: Input[]
  spawns: Point[]
  gates: RidgeGate[]
  shots: Shot[] = []
  combat: Combat
  onPing?: (mark: TeamPing) => void
  private pingCooldown = new WeakMap<Pilot, number>()
  private orders = new Map<number, { at: Point; remaining: number }>()
  fire(p: Pilot) {
    this.combat.fire(p, this.blocks)
  }
  readonly layout: Layout
  readonly botSkins: readonly number[]
  // Live matches vary tactics. Headless scenarios can replay a fixed bot seed.
  static start(options: Options, draft?: ArenaDefinition, mission?: Mission) {
    const seed = Math.floor(Math.random() * 4_294_967_296)
    return new Game(options, draft, seed, Math.random, mission)
  }
  constructor(
    public options: Options,
    draft?: ArenaDefinition,
    readonly botSeed = 1,
    private readonly random = Math.random,
    mission?: Mission,
  ) {
    if (draft && options.online) throw new Error('Custom layouts are local only')
    const { mode } = options
    const ctf = mode === ctfMode
    const count =
      draft?.roster ??
      (isTeamMode(mode)
        ? teamRosterSize(playerCount(options.players))
        : playerCount(options.players))
    if (!options.rules && options.level === noMove)
      options = { ...options, rules: { ...standardRules(mode), bots: noMove } }
    this.options = options = { ...options, players: count }
    this.layout = compileArena(options, draft)
    const { radius, depth, gates, starts, blocks, features, flags, systems, vehicles, pads } =
      this.layout
    this.gates = gates
    this.spawns = starts
    this.blocks = blocks
    this.syncDoors = garageDoors(blocks)
    this.syncGates = missionGates(blocks)
    this.inputs = Array.from({ length: count }, input)
    this.botSkins = botLooks(options.skin, random)
    const names = [options.name, 'Mochi', 'Pip', 'Waffles', 'Bean', 'Peanut', 'Boba', 'Toast']
    const players = Array.from({ length: count }, (_, i) =>
      pilot(
        i,
        i === 0 ? options.skin : this.botSkins[i],
        names[i],
        i !== 0,
        radius,
        depth,
        starts[i],
      ),
    )
    if (mode === fiestaMode) for (const p of players) dealFiesta(p, undefined, random)
    if (isTeamMode(mode))
      for (const p of players) {
        placeTeammate(p, ctf)
        this.inputs[p.id].yaw = p.yaw
      }
    this.state = {
      ...(features.valley && { valley: newValley(radius, count, options.mode === invasionMode) }),
      ...(features.chomp && { chomp: majorChomp() }),
      ...(systems && { systems }),
      ...(flags && { ctf: flags }),
      ...(mode === escortMode && { escort: createEscort() }),
      ...(mode === oddballMode && { ball: createBall() }),
      ...((mode === deathmatchMode || mode === oddballMode) && { teamScores: [0, 0] }),
      ...(mode === fiestaMode && { fiesta: true }),
      radius,
      depth,
      players,
      ...(options.rules && { rules: options.rules }),
      time: options.rules?.seconds ?? (ctf ? 360 : 180),
      winner: -1,
      owner: -1,
      feed: '',
      feedTime: 0,
      vehicles,
      ...(mode !== escortMode && !draft && { supplies: fieldSupplies(blocks, pads) }),
      orbs: [],
      integrity: this.layout.cover.map(() => 100),
      pads,
    }
    if (this.state.escort)
      for (const p of players) {
        spawnEscort(p, this.state.escort, 'Damage')
        this.inputs[p.id].yaw = p.yaw
        choose(this.state, p, this.inputs[p.id])
      }
    if (mission) {
      const campaign = deploy(mission, players)
      this.state.campaign = campaign
      this.state.time = campaignClock
      const strike = (p: Pilot, q: Pilot, amount: number) => {
        if (q.immune && q !== p) return
        const hull = this.state.vehicles[q.ride]
        if (hull) return hurtVehicle(this.state, blocks, hull, amount * 0.8)
        const shot: Shot = { kind: 'melee', start: p.p, end: q.p, id: p.id, hit: -1, ko: false }
        this.combat.damage(p, q, amount, shot)
        this.shots.push(shot)
      }
      this.aliens = new AlienMinds(this.state, campaign, blocks, botSeed, {
        strike,
        burst: (p) => {
          this.combat.ignite({ ...p.p, y: p.p.y + 1 }, p.id, this.blocks)
          strike(p, p, 9999)
        },
        dent: (vehicle, amount) => hurtVehicle(this.state, blocks, vehicle, amount),
        shove: (p, q, speed, lift) => {
          if (q.immune || q.dead || q.ride >= 0) return
          const way = Math.atan2(q.p.x - p.p.x, p.p.z - q.p.z)
          q.v = { x: Math.sin(way) * speed, y: lift, z: -Math.cos(way) * speed }
          q.dash = 2.2
          q.pushedBy = p.id
          q.pushedTime = 2.5
        },
      })
      if (vehicles.length > 0) this.garage = new Garage(this.state, blocks)
      for (const p of players) this.inputs[p.id].yaw = p.yaw
    }
    this.arenaBots = new ArenaBots(this, botSeed)
    this.destruction = new Destruction(blocks, this.layout.cover, this.state.integrity)
    this.combat = new Combat(
      this.state,
      this.shots,
      mode === oddballMode || mode === 1 || ctf || mode === invasionMode || mode === escortMode,
      this.destruction,
      options.online,
    )
  }
  bot(p: Pilot, dt: number) {
    if (this.aliens && p.alien) return this.aliens.drive(p, dt)
    return this.arenaBots.drive(p, dt, this.orders.get(p.team)?.at)
  }
  private obey(s: State, campaign: Campaign) {
    const { orders, mission } = campaign
    const [player] = s.players
    if (orders.safe && !player.dead) player.immune = Math.max(player.immune, 0.2)
    const station = mission.stations?.[orders.travel]
    if (!station) return
    campaign.station = orders.travel
    orders.travel = -1
    player.p = { ...station.gate }
    player.v = { x: 0, y: 0, z: 0 }
    player.yaw = station.yaw
  }
  /** Opens a mission at one of its acts, for test links. */
  startAct(act: number) {
    if (!this.state.campaign) return
    jumpToAct(this.state.campaign, this.state.players, act)
    this.syncGates(this.state.campaign.open)
    this.garage?.regroup()
  }
  /** For authoring checks. The grid is derived from the map, so a new crate can empty it. */
  firingPositions() {
    return this.aliens?.ground ?? []
  }
  move(p: Pilot, i: Input, dt: number) {
    movePilot(p, i, dt, this.state, this.blocks)
  }
  private escortStep(s: State, dt: number) {
    if (updateEscort(s, dt) && s.escort) {
      s.orbs = []
      s.drops = []
      s.feedTime = 0
      for (const pad of s.pads) pad.wait = 0
      this.orders.clear()
      this.pingCooldown = new WeakMap()
      this.destruction.reset()
      this.combat = new Combat(s, this.shots, true, this.destruction, this.options.online)
      this.arenaBots = new ArenaBots(this, this.botSeed)
      for (const p of s.players) {
        const fresh = pilot(p.id, p.skin, p.name, p.bot, s.radius, s.depth)
        Object.assign(p, fresh, { team: p.team, kos: p.kos, score: p.score, report: p.report })
        spawnEscort(p, s.escort, p.kit!.next)
        Object.assign(this.inputs[p.id], input(), { yaw: p.yaw })
      }
    }
  }
  private respawn(p: Pilot) {
    const s = this.state
    const previous = p.slots[0].kind
    const positions =
      s.ctf || s.teamScores || s.escort
        ? this.spawns.filter((_, slot) => slot % 2 === p.team)
        : this.spawns.slice()
    const safety = (pos: Point) =>
      Math.min(
        ...s.players
          .filter((q) => q !== p && !allied(p, q) && q.dead <= 0)
          .map((q) => len(sub(q.p, pos))),
      )
    const resume = s.campaign && checkpoint(s.campaign)
    const spawn = resume?.at ?? positions.sort((a, b) => safety(b) - safety(a))[0]
    Object.assign(p, pilot(p.id, p.skin, p.name, p.bot, s.radius, s.depth), {
      ...(this.options.online && { bomb: p.bomb }),
      team: p.team,
      p: { ...spawn },
      yaw: Math.atan2(-spawn.x, spawn.z),
      kos: p.kos,
      report: p.report,
      score: p.score,
    })
    if (s.campaign) {
      s.campaign.falls++
      rewind(s.campaign, s.players)
      this.aliens?.regroup()
      this.garage?.regroup()
      p.yaw = resume?.yaw ?? 0
    }
    if (s.escort) spawnEscort(p, s.escort, p.kit!.next)
    if (s.fiesta) dealFiesta(p, previous, this.random)
  }
  step(dt: number) {
    const s = this.state
    if (s.winner !== -1) return
    const before = this.shots.length
    if (s.escort?.delivered) return this.escortStep(s, dt)
    if (s.escort) {
      for (const p of s.players) choose(s, p, this.inputs[p.id])
      if (s.escort.setup > 0) {
        s.escort.setup = countdown(s.escort.setup, dt)
        for (const i of this.inputs) for (const key of actions) i[key] = false
        return
      }
    }
    for (const [team, order] of this.orders) {
      order.remaining = countdown(order.remaining, dt)
      if (!order.remaining) this.orders.delete(team)
    }
    for (const p of s.players) {
      const remaining = this.pingCooldown.get(p)
      if (remaining) this.pingCooldown.set(p, countdown(remaining, dt))
      // Resolve protection and respawns before attacks so seat order cannot
      // spend a tick of a new knockout or extend an opponent's immunity.
      if (p.dead) {
        for (const key of actions) this.inputs[p.id][key] = false
        // A fallen alien stays down for the rest of the mission.
        p.dead = p.alien ? Math.max(alienGrave, p.dead - dt) : countdown(p.dead, dt)
        if (!p.dead) this.respawn(p)
      } else p.immune = countdown(p.immune, dt)
      advanceVitals(p, dt)
      for (const field of ['pushTime', 'wallTime', 'spread', 'pushedTime'] as const)
        p[field] = countdown(p[field], dt)
      // A disconnected pilot can leave a pair drawn. The bot uses one slot.
      if (p.bot && p.dual) stowOffhand(p)
      if (!p.bot || p.dead) this.arenaBots.forget(p)
    }
    this.syncDoors?.(s)
    tickValley(s, this.inputs, this.blocks, this.options.mode, dt)
    tickSystems(s, this.blocks, this.inputs, dt)
    this.combat.tick(dt, this.blocks)
    if (s.campaign) {
      this.obey(s, s.campaign)
      this.syncGates(s.campaign.open)
    }
    this.aliens?.observe(dt)
    for (const p of s.players) {
      if (p.bot && !p.dead) this.inputs[p.id] = this.bot(p, dt)
    }
    if (s.escort) abilities(s, this.inputs, dt, this.blocks)
    moveFleet(s, this.inputs, this.blocks, dt, this.destruction)
    for (const p of s.players)
      if (!practiceTarget(s, p)) fieldActions(s, p, this.inputs[p.id], this.blocks)
    s.time = snapSecond(s.time - dt)
    s.feedTime = countdown(s.feedTime, dt)
    for (const p of s.players) {
      if (p.dead) {
        p.dance = 0
        const blocked = this.inputs[p.id]
        if (blocked) for (const key of actions) blocked[key] = false
        continue
      }
      // Keep practice targets fixed through knockback and launch pads. Damage and respawns still tick.
      if (practiceTarget(s, p)) {
        p.v.x = p.v.y = p.v.z = 0
        p.sprint = p.jet = false
        p.dance = 0
        continue
      }
      for (const k of ['cool', 'dash', 'warp', 'throwTime'] as const) p[k] = countdown(p[k], dt)
      p.offhand.cool = countdown(p.offhand.cool, dt)
      const i = this.inputs[p.id]
      if (p.ride >= 0) {
        p.crouched = false
        p.slideTime = 0
        p.hookCooldown = countdown(p.hookCooldown, dt)
        this.combat.mounted(p, i, this.blocks)
      } else {
        this.move(p, i, dt)
        separatePilot(p, s, this.blocks)
        crossSystems(p, s, this.blocks)
        if (this.gates.length > 0) crossGate(p, this.gates, s.players)
        if (p.warp) p.grapple = undefined
        if (this.layout.blocks.suspended && p.p.y < -8) this.combat.fall(p)
        else {
          this.combat.act(p, i, dt, this.blocks)
        }
      }
      if (i.ping && p.team >= 0 && !p.dead && !p.bot && !this.pingCooldown.get(p)) {
        const mark = spot(p, s, this.blocks)
        this.orders.set(p.team, { at: mark.at, remaining: pingDuration })
        this.onPing?.({ kind: 'ping', from: p.id, ...mark })
        this.pingCooldown.set(p, 1.5)
      }
      if (p.dance || i.dance) updateDance(p, i, dt)
      for (const key of actions) i[key] = false
    }
    if (this.destruction.flush((at, owner) => this.combat.ignite(at, owner, this.blocks)))
      settleFlags(s, this.blocks)
    for (const p of s.players) recover(p, dt)
    if (s.escort) {
      this.escortStep(s, dt)
      return
    }
    if (s.campaign) {
      // The mission has no time limit. The clock only spaces out KO chains.
      if (s.time < 1) s.time = campaignClock
      this.aliens?.aftermath(this.shots.slice(before))
      this.garage?.tick(this.inputs, dt)
      advanceMission(s, dt)
      return
    }
    if (s.ctf) return updateFlags(s, this.blocks, dt)
    if (s.teamScores) {
      if (s.ball) updateBall(s, s.ball, this.blocks, dt)
      const [red, blue] = s.teamScores
      if (Math.max(red, blue) >= (s.rules?.target ?? targets[this.options.mode]) || s.time <= 0)
        s.winner = red === blue ? -2 : red > blue ? 0 : 1
      return
    }
    if (this.options.mode === 1) {
      const inZone = s.players.filter(
        (p) => !practiceTarget(s, p) && p.dead <= 0 && p.p.y < 3 && Math.hypot(p.p.x, p.p.z) < zone,
      )
      s.owner = inZone.length === 1 ? inZone[0].id : inZone.length > 0 ? -2 : -1
      if (s.owner >= 0) {
        const owner = s.players[s.owner]
        owner.score = snapSecond(owner.score + dt)
      }
    }
    const [first, second] = standings(s)
    if (first.score >= (s.rules?.target ?? targets[this.options.mode]) || s.time <= 0)
      s.winner = first.score === second.score && first.kos === second.kos ? -2 : first.id
  }
}
