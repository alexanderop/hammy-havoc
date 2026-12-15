import { floorHeight } from './basinLayout.ts'
import {
  ship,
  syncHatches,
  doorDuration,
  layouts,
  relayHealth,
  dropTime,
  relays,
} from './shipLayout.ts'
import {
  add,
  aim,
  input,
  len,
  pilot,
  pt,
  sub,
  trace,
  type Block,
  type Pilot,
  type Point,
  type Shot,
  type State,
} from './arena.ts'
import { Starfall, type Strike, type Core } from './starfall.ts'
import { SquadMember } from './squad.ts'
import { missions, type Species } from './encounters.ts'
import type { Combat } from './combat.ts'
import type { Options } from './catalog.ts'
import { equip } from './equipment.ts'
import { fleet, hurtVehicle } from './vehicles.ts'

export const alienStats = {
  skitter: {
    name: 'Skitter',
    color: '#b1ff45',
    life: 48,
    shield: 0,
    speed: 14,
    harm: 10,
    windup: 0.55,
    rest: 1.55,
  },
  wraith: {
    name: 'Wraith',
    color: '#56e5ff',
    life: 68,
    shield: 42,
    speed: 19,
    harm: 14,
    windup: 0.76,
    rest: 1.95,
  },
  titan: {
    name: 'Titan',
    color: '#ff883f',
    life: 390,
    shield: 120,
    speed: 14,
    harm: 22,
    windup: 1.12,
    rest: 2.1,
  },
} as const

export const pulseSpeed = 14
export type Pulse = { source: Point; age: number; passed: boolean }
type Bolt = { owner: number; kind: Species; p: Point; v: Point; start: Point; life: number }
export type CampaignState = {
  core: Core | undefined
  launched?: boolean
  strike?: Strike
  reward?: { text: string; until: number }
  pulse?: Pulse
  mission: number
  stage: number
  elapsed: number
  retries: number
  roomTime: number
  pending: number
  relays: number[]
  openTime: number
  rescued: number
  bolts: Bolt[]
  target: Point
  remaining: number
  checkpointKills: number
  checkpointTime: number
}
function normal(v: Point) {
  return add(pt(), v, 1 / (len(v) || 1))
}
export class Campaign {
  run: CampaignState
  private shipActions?: Starfall
  private nextPulse = 0
  private minds: SquadMember[] = []
  private lost = new Set<number>()
  private baseKills = 0
  private data
  constructor(
    private s: State,
    private blocks: Block[],
    private options: Options,
    private combat: Combat,
  ) {
    const { mission, stage } = options.campaign!
    this.data = missions[mission]
    this.baseKills =
      this.data.map === ship
        ? (options.campaign?.kos ?? 0)
        : this.data.stages.slice(0, stage).reduce((sum, stage) => sum + stage.enemies.length, 0)
    this.run = {
      mission,
      stage,
      core: this.data.map === ship && stage > 1 ? options.campaign?.core : undefined,
      elapsed: 0,
      retries: 0,
      roomTime: 0,
      pending: 0,
      relays: [],
      openTime: 0,
      rescued: 0,
      bolts: [],
      target: pt(),
      remaining: 0,
      checkpointKills: this.baseKills,
      checkpointTime: 0,
    }
    s.campaign = this.run
    this.deploy(true)
  }
  private deploy(reset: boolean) {
    const s = this.s,
      c = this.run,
      stage = this.data.stages[c.stage]
    const old = s.players[0]
    const point = c.stage === 0 ? this.data.start : this.data.stages[c.stage - 1].target
    const player = pilot(0, this.options.skin, this.options.name, false, s.radius, s.depth)
    if (reset) {
      player.p = { ...point }
      player.yaw = Math.atan2(stage.target.x - point.x, point.z - stage.target.z)
      if (!c.stage || (this.data.map === ship && c.stage === 1)) player.yaw = 0
      player.pitch = -0.06
      player.first = true
      player.kos = player.score = this.baseKills
      s.vehicles = this.data.map === ship ? [] : fleet(s.depth, this.data.map)
      for (const pad of s.pads) pad.wait = 0
    } else {
      this.baseKills = old.kos
      Object.assign(old, {
        life: player.life,
        shield: player.shield,
        bombs: player.bombs,
        immune: 1.2,
        broken: 0,
        sinceHit: player.sinceHit,
        reload: 0,
      })
      old.slots = [equip(old.slots[0].kind), equip(old.slots[1].kind)]
    }
    c.checkpointKills = this.baseKills
    const hero = reset ? player : old
    this.minds = []
    this.lost.clear()
    s.orbs = []
    s.feedTime = 0
    c.bolts = []
    delete c.pulse
    if (this.data.map === ship) {
      if (c.stage <= 1) c.core = undefined
      delete c.reward
      delete c.strike
      c.launched = false
      this.shipActions = new Starfall(s, this.blocks, this.combat)
    }
    this.nextPulse = 0
    c.roomTime = 0
    c.pending = this.data.map === ship && c.stage === 5 ? 3 : 0
    c.relays = this.data.map === ship && c.stage === 2 ? relays.map(() => relayHealth) : []
    c.openTime = 0
    c.rescued = 0
    if (this.data.map === ship) syncHatches(this.blocks, c)
    c.remaining = stage.enemies.length
    c.target = stage.target
    c.checkpointTime = c.stage || c.retries ? 2.3 : 0
    s.players = [hero]
    this.spawn(stage.enemies.length - c.pending)
  }
  private spawn(count: number) {
    const c = this.run,
      s = this.s,
      hero = s.players[0]
    const start = s.players.length - 1
    const squad = this.data.stages[c.stage].enemies
    for (let i = start; i < start + count; i++) {
      const { kind, p } = squad[i]
      const stats = alienStats[kind]
      const a = pilot(i + 1, 0, stats.name, true, s.radius, s.depth)
      const flying = kind === 'wraith'
      a.p = add(p, pt(0, flying ? 2.45 : 0))
      a.jet = flying
      a.species = kind
      a.life = stats.life
      a.shield = stats.shield
      a.yaw = Math.atan2(hero.p.x - p.x, p.z - hero.p.z)
      a.immune = 0
      a.cool = 0.92 + i * 0.32
      if (this.data.map === ship && c.stage === 5 && start > 0) {
        a.p.y = kind === 'wraith' ? 7 : 5.6
        a.cool = 1.1
      }
      this.minds[a.id] = new SquadMember(a, hero, c.elapsed)
      s.players.push(a)
    }
  }
  // Encounter enemies never use the arena bot's instant aim or target one another.
  // Fire is telegraphed, then the plasma travels on its own and can be dodged.
  steer(a: Pilot, dt: number) {
    const c = this.run,
      hero = this.s.players[0],
      kind = a.species!,
      stats = alienStats[kind]
    const titan = kind === 'titan',
      furious = titan && a.life < stats.life * 0.5
    const i = input(),
      t = c.elapsed + 2.4 * a.id
    const from = add(a.p, pt(0, titan ? 2.1 : 1.2)),
      to = add(hero.p, pt(0, 1.05))
    const delta = sub(to, from),
      range = len(delta),
      direction = normal(delta)
    const visible = range < 48 && trace(from, direction, this.blocks, range) >= range - 0.02
    const ready = this.minds[a.id].move(
      i,
      this.s,
      this.blocks,
      this.data.map === ship,
      visible,
      range,
      dt,
    )
    if (titan && c.pulse && c.pulse.age < 0) {
      a.charge = 1 + c.pulse.age / 1.35
      return i
    }
    if (!ready || a.cool || hero.dead) {
      a.charge = 0
      return i
    }
    a.charge += dt / (stats.windup * (furious ? 0.67 : 1))
    if (a.charge >= 1) {
      a.charge = 0
      const difficulty = [1.28, 1, 0.76][this.options.level]
      a.cool = stats.rest * difficulty * (furious ? 0.62 : 1)
      const arc = titan ? (furious ? 2 : 1) : 0
      for (let j = -arc; j <= arc; j++) {
        const yaw = i.yaw + j * 0.19 + Math.sin(t * 3.1) * (titan ? 0.008 : 0.027) * difficulty
        const v = add(pt(), aim(yaw, i.pitch), stats.speed)
        c.bolts.push({ owner: a.id, kind, p: { ...from }, start: from, v, life: 4 })
      }
    }
    return i
  }
  // When the Titan loses its shield, its core winds up a single expanding
  // shockwave. Crossing the front in the air counts as a successful dodge.
  private shockwave(dt: number) {
    const c = this.run,
      s = this.s,
      hero = s.players[0]
    const titan = s.players.find((p) => p.species === 'titan' && !p.dead)
    if (!titan || hero.dead) {
      delete c.pulse
      return
    }
    if (
      !c.pulse &&
      !titan.shield &&
      c.elapsed >= this.nextPulse &&
      len(sub(hero.p, titan.p)) < 24
    ) {
      c.pulse = { source: { ...titan.p }, age: -1.35, passed: false }
      this.nextPulse = c.elapsed + 7
      titan.cool = 2
    }
    const wave = c.pulse
    if (!wave) return
    wave.age += dt
    if (wave.age < 0) return
    const d = sub(hero.p, wave.source)
    const radius = wave.age * pulseSpeed
    if (!wave.passed && Math.hypot(d.x, d.z) <= radius) {
      wave.passed = true
      if (this.shipActions?.parry(titan)) return
      const floor = floorHeight(this.blocks, hero.p.x, hero.p.z)
      const vehicle = s.vehicles[hero.ride]
      if (vehicle) hurtVehicle(s, this.blocks, vehicle, 38)
      else if (!hero.immune && hero.p.y < floor + 1.15) {
        const shot: Shot = {
          kind: 'pulse',
          plasma: 'titan',
          start: wave.source,
          end: { ...hero.p },
          id: titan.id,
          hit: -1,
          ko: false,
        }
        this.combat.damage(titan, hero, 34, shot)
        this.combat.shots.push(shot)
      }
    }
    if (radius >= 26) delete c.pulse
  }
  private plasma(dt: number) {
    const s = this.s,
      hero = s.players[0],
      c = this.run
    c.bolts = c.bolts.filter((b) => {
      if (hero.dead) return false
      b.life -= dt
      const d = len(b.v) * dt,
        dir = normal(b.v)
      const reach = trace(b.p, dir, this.blocks, d, 0.12)
      b.p = add(b.p, dir, reach)
      const collision = (p: Point, r: number) => len(sub(b.p, p)) < r
      const vehicle = s.vehicles.find((v) => !v.wait && collision(add(v.p, pt(0, 1)), 1.64))
      const hit =
        !hero.immune && collision(add(hero.p, pt(0, 1.04)), b.kind === 'titan' ? 1.06 : 0.86)
      if (!hit && !vehicle && reach >= d && b.life > 0) return true
      const event: Shot = {
        kind: 'pulse',
        plasma: b.kind,
        id: b.owner,
        hit: -1,
        start: b.start,
        end: b.p,
        ko: false,
      }
      if (vehicle) hurtVehicle(s, this.blocks, vehicle, alienStats[b.kind].harm * 1.6)
      else if (hit) this.combat.damage(s.players[b.owner], hero, alienStats[b.kind].harm, event)
      this.combat.shots.push(event)
      return false
    })
  }
  update(dt: number) {
    const c = this.run,
      s = this.s,
      hero = s.players[0]
    c.elapsed += dt
    c.checkpointTime = Math.max(0, c.checkpointTime - dt)
    this.shipActions?.update()
    if (!this.shipActions || c.stage !== 5) this.shockwave(dt)
    this.plasma(dt)
    if (hero.dead) {
      hero.dead -= dt
      if (hero.dead <= 0) {
        c.retries++
        this.deploy(true)
      }
      return
    }
    c.roomTime += dt
    if (c.pending && c.roomTime >= dropTime) {
      this.spawn(c.pending)
      c.pending = 0
    }
    const living = s.players.filter((p) => p.species && !p.dead)
    for (const fallen of s.players) {
      if (!fallen.species || !fallen.dead || this.lost.has(fallen.id)) continue
      this.lost.add(fallen.id)
      const leader = fallen.species !== 'skitter'
      for (const mate of living) {
        if (len(sub(mate.p, fallen.p)) < (leader ? 26 : 9))
          this.minds[mate.id].alarm(c.elapsed, leader)
      }
    }
    c.remaining = living.length + c.pending
    if (!c.remaining) c.bolts = []
    if (this.data.map === ship) {
      switch (layouts[c.stage]) {
        case 'clear':
        case 'rescue': {
          if (c.remaining) return
          break
        }
        case 'commander': {
          if (living.some((p) => p.species === 'titan')) return
          break
        }
        case 'reactor': {
          if (c.relays.some((hp) => hp > 0)) return
          break
        }
        case 'escape':
        case 'cross': {
          // These exits open under fire. The crew can leave enemies behind.
          break
        }
      }
    } else if (c.remaining) return
    c.openTime += dt
    if (this.data.map === ship) {
      syncHatches(this.blocks, c)
      if (c.stage === this.data.stages.length - 1) {
        // Release the pod on approach, even if the player is moving.
        if (!c.rescued) {
          if (len(sub(hero.p, c.target)) > 2.25) return
          s.orbs = []
          hero.v = pt()
          hero.zoom = hero.jet = false
          hero.reload = 0
        }
        c.rescued += dt
        if (c.rescued >= 3.65) s.winner = 0
        return
      }
      if (c.openTime < doorDuration || hero.p.z > c.target.z) return
    }
    if (this.data.map !== ship && c.openTime < 0.8) return
    if (c.stage === this.data.stages.length - 1) {
      s.winner = 0
      return
    }
    c.stage++
    this.deploy(false)
  }
}
