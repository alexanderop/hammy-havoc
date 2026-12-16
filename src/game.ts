import { abilities, choose, createEscort, updateEscort, spawnEscort } from './escort.ts'
import { escortMode } from './matchRules.ts'
import { garageDoors } from './maps/overdrive/shutters.ts'
import { movePilot } from './prediction/movePilot.ts'
import { rangerFit } from './rangerFit.ts'
import { newValley, tickValley, sandBlocks } from './valley.ts'
import { majorChomp } from './chomp.ts'
import { ArenaBots } from './arenaBots.ts'
import { teamRosterSize, placeTeammate, updateFlags, allied } from './flags.ts'
import { botLooks } from './botLooks.ts'
import { tickSystems, crossSystems } from './basinSystems.ts'
import { crossGate, floorHeight, type RidgeGate } from './basinLayout.ts'
import { moveFleet, separatePilot } from './vehicles.ts'
import { advanceVitals, recover, maxShield } from './vitals.ts'
import { playerCount } from './roster.ts'
import { huntSaucers } from './saucers.ts'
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
  handCell,
  stowOffhand,
  aim,
  add,
  sub,
  len,
  pt,
  input,
  trace,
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
import { Combat, nearestPad, spot } from './combat.ts'
import { actions, gear, meteor, dragon } from './equipment.ts'
export * from './arena.ts'
// Bot difficulty changes decisions and movement, never equipment stats.
const botSkill = [
  { reaction: 0.52, tracking: 4.5, error: 0.21, strafe: 0.43 },
  { reaction: 0.29, tracking: 8, error: 0.105, strafe: 0.68 },
  { reaction: 0.13, tracking: 15, error: 0.05, strafe: 0.86 },
]
// Cosmetic only. Never hold a gameplay input to finish a step.
function updateDance(p: Pilot, i: Input, dt: number) {
  if (
    p.bot ||
    p.dead ||
    p.ride >= 0 ||
    p.jet ||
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
  private readonly syncDoors: ReturnType<typeof garageDoors>
  private arenaBots: ArenaBots
  private focus = new Map<number, { target: number; since: number }>()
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
  constructor(
    public options: Options,
    draft?: ArenaDefinition,
  ) {
    if (draft && options.online) throw new Error('Custom layouts are local only')
    const { mode } = options
    const ctf = mode === ctfMode
    const count = isTeamMode(mode)
      ? teamRosterSize(playerCount(options.players))
      : playerCount(options.players)
    this.options = options = { ...options, players: count }
    this.layout = compileArena(options, draft)
    const { radius, depth, gates, starts, blocks, features, flags, systems, vehicles, pads } =
      this.layout
    this.gates = gates
    this.spawns = starts
    this.blocks = blocks
    this.syncDoors = garageDoors(blocks)
    this.inputs = Array.from({ length: count }, input)
    this.botSkins = botLooks(options.skin)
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
    if (mode === fiestaMode) for (const p of players) dealFiesta(p)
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
      ...(mode === deathmatchMode && { teamScores: [0, 0] }),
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
      orbs: [],
      pads,
    }
    if (this.state.escort)
      for (const p of players) {
        spawnEscort(p, this.state.escort, 'Damage')
        this.inputs[p.id].yaw = p.yaw
        choose(this.state, p, this.inputs[p.id])
      }
    this.arenaBots = new ArenaBots(this.state, this.blocks, options.mode === 1)
    this.combat = new Combat(
      this.state,
      this.shots,
      mode === 1 || ctf || mode === invasionMode || mode === escortMode,
    )
  }
  // Check a few reachable landing spots when a shield breaks. Prefer cover
  // from the visible opponent, then the spot with the most separation.
  private dodge(p: Pilot, foe: Point, i: Input) {
    const origin = add(p.p, pt(0, 0.64))
    const enemyEye = add(foe, pt(0, rangerFit.camera))
    let best = -Infinity
    for (const angle of [2.2, -2.2, 1.4, -1.4, Math.PI, 0.7, -0.7]) {
      const direction = aim(i.yaw + angle, 0)
      const distance = trace(origin, direction, this.blocks, 6, 0.53)
      const landing = add(p.p, direction, distance)
      if (
        distance < 2 ||
        Math.abs(landing.x) > this.state.radius - 0.55 ||
        Math.abs(landing.z) > this.state.depth - 0.55
      )
        continue
      const line = sub(add(landing, pt(0, rangerFit.camera)), enemyEye)
      const gap = len(line)
      if (gap < 1) continue
      const covered = trace(enemyEye, add(pt(), line, 1 / gap), this.blocks, gap) < gap
      const score = gap + (covered ? 15 : 0)
      if (score <= best) continue
      best = score
      i.forward = Math.cos(angle)
      i.right = Math.sin(angle)
      i.fly = false
      i.dash = true
    }
  }
  bot(p: Pilot, dt: number) {
    const skill = botSkill[this.options.rules?.bots ?? this.options.level],
      t =
        (this.state.escort?.elapsed ??
          (this.state.rules?.seconds ?? (this.state.ctf ? 360 : 180)) - this.state.time) +
        p.id * 4
    const i = input(),
      eye = add(p.p, pt(0, rangerFit.camera))
    const foes = this.state.players
      .filter((q) => q !== p && !allied(p, q) && q.dead <= 0 && q.immune <= 0)
      .map((q) => {
        const diff = sub(q.p, p.p),
          dist = len(diff)
        return {
          id: q.id,
          diff,
          dist,
          seen:
            dist < 34 &&
            !sandBlocks(this.state, p.p, q.p) &&
            trace(eye, add(pt(), diff, 1 / (dist || 1)), this.blocks, dist) >= dist - 0.05,
        }
      })
      .sort((a, b) => Number(b.seen) - Number(a.seen) || a.dist - b.dist)
    const foe = foes.at(0)
    const center = Math.hypot(p.p.x, p.p.z)
    // In a long valley, turning back at the edge of the center zone
    // can keep a searching bot out of contact for an entire duel.
    const hunt =
      this.state.depth > 80 &&
      (!this.options.mode || !!this.state.teamScores || !!this.state.fiesta)
    const target = foe && (hunt || foe.dist < 34 || center < 8) ? foe.diff : sub(pt(), p.p)
    const clock = this.state.escort ? -this.state.escort.elapsed : this.state.time
    const lock = this.focus.get(p.id)
    if (!foe?.seen) this.focus.delete(p.id)
    else if (lock?.target !== foe.id) this.focus.set(p.id, { target: foe.id, since: clock })
    const attack =
      foe?.seen === true && lock?.target === foe.id && lock.since - clock >= skill.reaction
    const yaw = Math.atan2(target.x, -target.z) + Math.sin(t * 3.1) * skill.error
    const pitch =
      Math.atan2(target.y, Math.hypot(target.x, target.z)) + Math.cos(t * 2.7) * skill.error * 0.7
    const follow = foe?.seen ? 1 - Math.exp(-skill.tracking * dt) : 1
    const turn = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw))
    i.yaw = p.yaw + turn * follow
    i.pitch = p.pitch + (pitch - p.pitch) * follow
    i.fire = attack && Math.abs(turn) < 0.32 && Math.sin(t * 2.1) > -0.6 && p.immune <= 0
    const capture = this.options.mode === 1 && (center > 3.7 || !attack)
    if (capture) {
      const angle = Math.atan2(-p.p.x, p.p.z) - i.yaw
      i.forward = Math.cos(angle) * 0.85
      i.right = Math.sin(angle) * 0.85
    } else {
      i.forward = !attack || foe.dist > 11 ? 0.76 : foe.dist < 5 ? -0.6 : 0.05
      i.right = Math.sin(t * 1.6) * (attack ? skill.strafe : 0.27)
    }
    const pad = nearestPad(p, this.state.pads)
    i.take = !!pad
    const active = p.slots[p.slot],
      other = p.slots[1 - p.slot]
    if (
      !attack &&
      !capture &&
      !pad &&
      p.slots.every((s) => s.kind === 'pulse' || s.kind === 'pistol')
    ) {
      const nearby = this.state.pads
        .filter((d) => !d.wait && d.kind !== 'refill')
        .map((d) => sub(d.p, p.p))
        .sort((a, b) => len(a) - len(b))[0]
      if (nearby && len(nearby) < 15) {
        const angle = Math.atan2(nearby.x, -nearby.z) - i.yaw
        i.forward = Math.cos(angle)
        i.right = Math.sin(angle)
      }
    }
    // Search on foot. Jet over a nearby obstruction instead of taking off at spawn.
    const travel = add(pt(), aim(i.yaw, 0), i.forward)
    const path = add(travel, aim(i.yaw + Math.PI / 2, 0), i.right)
    const lookAhead = add(p.p, path, 3)
    const rise = Math.max(0, floorHeight(this.blocks, lookAhead.x, lookAhead.z) - p.p.y)
    const blocked = trace(add(p.p, pt(0, 0.35 + rise)), path, this.blocks, 3, 0.28) < 3
    i.fly = (!attack && blocked) || (attack && !capture && t % 7 < 1)

    // Dodge on a break. Once out of sight, stay behind cover long enough
    // to regain some protection before returning to the fight.
    if (!capture && p.broken && foe?.seen && !p.dash) {
      this.dodge(p, this.state.players[foe.id].p, i)
    } else if (!capture && !foe?.seen && p.shield < maxShield * 0.5 && !p.jet && p.v.y === 0) {
      i.forward = i.right = 0
      i.fly = false
      i.reload = active.ammo < gear[active.kind].size
    }
    if (!p.swapTime && !p.reload) {
      if (!active.ammo && !active.reserve) i.swap = !!(other.ammo + other.reserve)
      else if (attack) {
        const score = (slot: typeof active) => {
          if (!slot.ammo && !slot.reserve) return 0
          switch (slot.kind) {
            case 'rocket': {
              return foe.dist > 7 ? 5 : 0
            }
            case 'aurora': {
              return handCell(p, slot.kind, slot === other).vent
                ? 0
                : this.state.players[foe.id].shield
                  ? 4
                  : 2
            }
            case 'meteor': {
              return !p.meteor.vent && foe.dist > 7 ? 5 : 0
            }
            case 'dragon': {
              return !p.dragon.vent && foe.dist < dragon.speed * dragon.flight ? 5 : 0
            }
            case 'bloom': {
              return foe.dist < 24 ? 4 : 1
            }
            case 'flux': {
              return foe.dist < 23 &&
                this.state.players[foe.id].shield &&
                !handCell(p, slot.kind, slot === other).vent
                ? 4
                : 1
            }
            case 'sword': {
              return foe.dist < 5 ? 6 : 1
            }
            case 'shotgun': {
              return foe.dist < 8 ? 5 : 1
            }
            case 'sniper': {
              return foe.dist > 13 ? 5 : 2
            }
            case 'pistol': {
              return foe.dist > 19 ? 3 : 2
            }
            case 'pulse': {
              return 3
            }
          }
        }
        i.swap = score(other) > score(active)
        if (active.kind === 'meteor') {
          if (foe.dist <= 7) i.fire = false
          else
            i.pitch +=
              follow * Math.min(0.26, (meteor.gravity * foe.dist) / (2 * meteor.speed ** 2))
        }
        if (active.kind === 'dragon' && foe.dist >= dragon.speed * dragon.flight) i.fire = false
        i.melee = active.kind !== 'sword' && foe.dist < 2.1 && !p.meleeTime
        i.grenade = foe.dist > 8 && foe.dist < 17 && t % 10 < 0.12 && p.immune <= 0
      }
    }
    return i
  }
  move(p: Pilot, i: Input, dt: number) {
    movePilot(p, i, dt, this.state, this.blocks)
  }
  private escortStep(s: State, dt: number) {
    if (updateEscort(s, dt) && s.escort) {
      s.orbs = []
      s.feedTime = 0
      for (const pad of s.pads) pad.wait = 0
      this.orders.clear()
      this.pingCooldown = new WeakMap()
      this.focus.clear()
      this.combat = new Combat(s, this.shots, true)
      this.arenaBots = new ArenaBots(s, this.blocks, false)
      for (const p of s.players) {
        const fresh = pilot(p.id, p.skin, p.name, p.bot, s.radius, s.depth)
        Object.assign(p, fresh, { team: p.team, kos: p.kos, score: p.score, report: p.report })
        spawnEscort(p, s.escort, p.kit!.next)
        Object.assign(this.inputs[p.id], input(), { yaw: p.yaw })
      }
    }
  }
  step(dt: number) {
    const s = this.state
    if (s.winner !== -1) return
    if (s.escort?.delivered) return this.escortStep(s, dt)
    if (s.escort) {
      for (const p of s.players) choose(s, p, this.inputs[p.id])
      if (s.escort.setup > 0) {
        s.escort.setup = Math.max(0, s.escort.setup - dt)
        for (const i of this.inputs) for (const key of actions) i[key] = false
        return
      }
    }
    for (const [team, order] of this.orders)
      if ((order.remaining -= dt) <= 0) this.orders.delete(team)
    for (const p of s.players) {
      const remaining = this.pingCooldown.get(p)
      if (remaining) this.pingCooldown.set(p, Math.max(0, remaining - dt))
      advanceVitals(p, dt)
      // A disconnected pilot can leave a pair drawn. The bot uses one slot.
      if (p.bot && p.dual) stowOffhand(p)
      if (!p.bot || p.dead) this.focus.delete(p.id)
    }
    this.syncDoors?.(s)
    tickValley(s, this.inputs, this.blocks, this.options.mode, dt)
    tickSystems(s, this.blocks, this.inputs, dt)
    this.combat.tick(dt, this.blocks)
    for (const p of s.players) {
      if (p.bot && !p.dead)
        this.inputs[p.id] = this.arenaBots.drive(
          p,
          p.ride >= 0 ? input() : this.bot(p, dt),
          dt,
          this.orders.get(p.team)?.at,
        )
    }
    if (s.valley?.wave.length)
      for (const p of s.players) if (p.bot && !p.dead) huntSaucers(s, p, this.inputs[p.id])
    if (s.escort) abilities(s, this.inputs, dt, this.blocks)
    moveFleet(s, this.inputs, this.blocks, dt)
    s.time -= dt
    s.feedTime -= dt
    for (const p of s.players) {
      if (p.dead) {
        p.dance = 0
        const blocked = this.inputs[p.id]
        if (blocked) for (const key of actions) blocked[key] = false
      }
      if (p.dead > 0) {
        p.dead -= dt
        if (p.dead <= 0) {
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
          const spawn = positions.sort((a, b) => safety(b) - safety(a))[0]
          Object.assign(p, pilot(p.id, p.skin, p.name, p.bot, s.radius, s.depth), {
            team: p.team,
            p: { ...spawn },
            yaw: Math.atan2(-spawn.x, spawn.z),
            kos: p.kos,
            report: p.report,
            score: p.score,
          })
          if (s.escort) spawnEscort(p, s.escort, p.kit!.next)
          if (s.fiesta) dealFiesta(p, previous)
        }
        continue
      }
      for (const k of ['cool', 'immune', 'dash', 'warp'] as const) p[k] = Math.max(0, p[k] - dt)
      p.offhand.cool = Math.max(0, p.offhand.cool - dt)
      const i = this.inputs[p.id]
      if (p.ride >= 0) this.combat.mounted(p, i, this.blocks)
      else {
        this.move(p, i, dt)
        separatePilot(p, s, this.blocks)
        crossSystems(p, s, this.blocks)
        if (this.gates.length > 0) crossGate(p, this.gates, s.players)
        this.combat.act(p, i, dt, this.blocks)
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
    for (const p of s.players) recover(p, dt)
    if (s.escort) {
      this.escortStep(s, dt)
      return
    }
    if (s.ctf) return updateFlags(s, this.blocks, dt)
    if (s.teamScores) {
      const [red, blue] = s.teamScores
      if (Math.max(red, blue) >= (s.rules?.target ?? targets[deathmatchMode]) || s.time <= 0)
        s.winner = red === blue ? -2 : red > blue ? 0 : 1
      return
    }
    if (this.options.mode === 1) {
      const inZone = s.players.filter(
        (p) => p.dead <= 0 && p.p.y < 3 && Math.hypot(p.p.x, p.p.z) < zone,
      )
      s.owner = inZone.length === 1 ? inZone[0].id : inZone.length > 0 ? -2 : -1
      if (s.owner >= 0) s.players[s.owner].score += dt
    }
    const [first, second] = standings(s)
    if (first.score >= (s.rules?.target ?? targets[this.options.mode]) || s.time <= 0)
      s.winner = first.score === second.score && first.kos === second.kos ? -2 : first.id
  }
}
