import { clamp, pt, type Point } from '../arena'
import { clear, ground } from '../marigold/mission'
import type { Chapter } from './chapters'
import type { Line } from './dialogue'
import { Panel } from './panel'
import {
  airborne,
  cards,
  heading,
  mix,
  offset,
  origin,
  project,
  range,
  route,
  trainPosition,
  type Route,
} from './routes'

export type Input = {
  forward: number
  side: number
  turn: number
  rise: boolean
  boost: boolean
  guide: boolean
  fire: boolean
}
export const idle: Input = {
  forward: 0,
  side: 0,
  turn: 0,
  rise: false,
  boost: false,
  guide: false,
  fire: false,
}
type Drone = Point & { hp: number; phase: number; next: number }
type Pulse = Point & { target: Point; age: number }
export type Effect =
  | 'step'
  | 'latch'
  | 'shield'
  | 'hit'
  | 'pop'
  | 'splash'
  | 'boost'
  | 'pulse'
  | 'crack'
  | 'impact'
  | 'jelly'
const pace = { walk: 4.7, buggy: 13, rail: 10, jet: 6.7, drift: 5, river: 6.3, shuttle: 17 }
export class Journey {
  p = pt()
  yaw = 0
  pitch = 0
  clock = 0
  age = 0
  side = 1
  forked = false
  route: Route
  postcards: ReturnType<typeof cards>
  speed = 0
  velocity = pt()
  altitude = 0
  climb = 0
  gate = 0
  warmth = 100
  shield = 100
  hurt = 0
  rest = 0
  shots: Pulse[] = []
  drones: Drone[] = []
  wave = 0
  private ambush = pt()
  cooldown = 0
  beam: Point | undefined
  people: number[] = []
  panel: Panel | undefined
  voice: Line | undefined
  voiceAt = 0
  private cue(line: Line) {
    this.voice = line
    this.voiceAt = this.clock
    this.noticeUntil = 0
  }
  notice = ''
  noticeUntil = 0
  finished = false
  sceneTime = 0
  sequence = false
  effects: Effect[] = []
  saves = 0
  steps = 0
  recoveries = 0
  constructor(
    readonly chapter: Chapter,
    public stage = 0,
    public bits = 0,
    public seconds = 0,
  ) {
    this.postcards = cards(chapter)
    this.route = route(chapter, stage)
    this.enter()
  }
  get goal() {
    return this.chapter.stops[this.stage]
  }
  parked: Point | undefined
  get mode() {
    return this.parked ? 'walk' : this.route.mode
  }
  get near() {
    return range(this.p, this.goal)
  }
  get radius() {
    return this.mode === 'shuttle' ? 10 : this.mode === 'buggy' ? 6 : 4
  }
  get flying() {
    return airborne(this.mode)
  }
  get riding() {
    return this.mode === 'buggy' || this.mode === 'shuttle'
  }
  get home() {
    return this.goal.port && (this.chapter.id !== 8 || this.stage < 2)
  }
  get activeCrew() {
    return this.goal.task === 'rescue' && this.people.length < 3
  }
  get inArena() {
    return this.near < 45
  }
  get danger() {
    return this.goal.task === 'ward' && (this.wave < 3 || this.drones.length > 0)
  }
  get card() {
    return this.postcards.findIndex(
      (card, i) =>
        !(this.bits & (1 << i)) && this.stage === card.stage && range(this.p, card) < 3.6,
    )
  }
  get gateTarget() {
    return this.route.gates[this.gate]
  }
  get person() {
    return this.route.crew.findIndex((q, i) => !this.people.includes(i) && range(this.p, q) < 4.4)
  }
  get target() {
    if (this.gateTarget) return this.gateTarget
    if (this.activeCrew && this.near < 65) {
      let best = Infinity,
        point: Point = this.goal
      for (const [i, p] of this.route.crew.entries()) {
        if (!this.people.includes(i) && range(this.p, p) < best) {
          best = range(this.p, p)
          point = p
        }
      }
      return point
    }
    if (this.drones.length > 0) return this.nearestDrone()
    if (this.goal.hazard === 'frost' && this.warmth < 58) {
      const next = this.route.shelters.find((s) => range(s, this.goal) < this.near - 1)
      if (next) return next
    }
    if (this.near < 43 || this.goal.port) return this.goal
    const { at } = project(this.p, this.route.points)
    return this.route.points[Math.min(this.route.points.length - 1, Math.floor(at + 0.2) + 1)]
  }
  get train() {
    const chase = this.goal.hazard === 'train'
    return trainPosition(
      this.route.points,
      chase ? 1.35 + this.age * 0.27 : project(this.p, this.route.points).at,
      chase,
    )
  }
  get wading() {
    return this.side === 0 && this.p.y < -2
  }
  get prompt() {
    if (this.finished || this.sequence || this.panel) return ''
    if (this.card >= 0) return 'Read postcard'
    if (this.activeCrew && this.person >= 0)
      return this.chapter.id === 10
        ? 'Hear their story'
        : this.chapter.id === 8 && this.goal.port
          ? 'Gather hatchlings'
          : 'Rescue crew'
    if (this.goal.hazard === 'train' && this.progress > 0.5 && range(this.p, this.train.p) < 18)
      return this.goal.action
    if (this.danger || this.activeCrew || this.gateTarget || this.near > this.radius) return ''
    return this.goal.action
  }
  get hint() {
    if (this.goal.fork && !this.forked) return 'Choose a route'
    if (this.drones.length > 0) return 'Pulse the collectors · ' + this.wave + ' / 3'
    if (this.activeCrew && this.near < 65)
      return (this.chapter.id === 10 ? 'Families' : 'Groups') + ' · ' + this.people.length + ' / 3'
    if (this.gateTarget) {
      const diff = this.gateTarget.y - this.p.y - 1
      const aim = diff > 2 ? '↑ Climb' : diff < -2 ? '↓ Release thrust' : 'On course'
      return aim + ' · Hoops ' + this.gate + ' / ' + this.route.gates.length
    }
    if (this.goal.hazard === 'frost') return 'Warm up beside orange heaters'
    if (this.goal.hazard === 'surge' || this.goal.hazard === 'tide') return 'Jump the moving pulses'
    if (this.goal.hazard === 'wrecks' || this.goal.hazard === 'storm') return 'Dodge the debris'
    if (this.goal.hazard === 'train') return 'Boost alongside the engine or meet it at the siding'
    if (this.mode === 'rail' && !this.inArena) return 'Riding the railway'
    if (this.mode === 'drift') return 'Coast between thruster burns'
    return this.goal.note ?? ''
  }
  get progress() {
    return project(this.p, this.route.points).at / (this.route.points.length - 1)
  }
  private enter() {
    this.p = { ...origin(this.chapter, this.stage) }
    this.voice = this.goal.voice
    this.voiceAt = this.clock
    this.parked = undefined
    this.side = 1
    this.forked = false
    this.route = route(this.chapter, this.stage)
    this.age =
      this.altitude =
      this.climb =
      this.speed =
      this.gate =
      this.wave =
      this.cooldown =
      this.rest =
      this.hurt =
      this.sceneTime =
        0
    this.sequence = false
    this.shield = this.warmth = 100
    this.velocity = pt()
    this.shots = []
    this.drones = []
    this.people = []
    this.beam = undefined
    this.panel = undefined
    this.noticeUntil = 0
    this.pitch = -0.08
    this.face()
    if (this.chapter.id === 2 && this.stage === 8) this.pitch = 0.19
  }
  face() {
    this.yaw = heading(this.p, this.target)
    this.pitch = clamp(
      Math.atan2(this.target.y - this.p.y, range(this.p, this.target)) - 0.07,
      -0.5,
      0.42,
    )
  }
  choose(side: number) {
    if (!this.goal.fork || this.forked || (side === 0 && !this.goal.fork.middle)) return
    this.side = side
    this.route = route(this.chapter, this.stage, side)
    this.forked = true
    this.face()
    this.show(
      side === 0 && this.goal.fork.middle
        ? this.goal.fork.middle
        : side < 0
          ? this.goal.fork.left
          : this.goal.fork.right,
    )
  }
  show(message: string) {
    this.notice = message
    this.noticeUntil = this.clock + 4.8
  }
  private advance() {
    const loop = this.goal.task === 'loop'
    this.saves++
    this.effects.push('latch')
    if (this.stage === this.chapter.stops.length - 1) {
      this.finished = true
      return
    }
    this.stage++
    this.enter()
    if (loop)
      this.show(
        this.stage === 2
          ? '07:12 · The same cup falls. The same gull turns.'
          : '07:12 · Catch the cup before you go outside.',
      )
  }
  restartLeg() {
    this.enter()
    this.recoveries++
    this.show('Tether restored · Back at the last safe landing')
  }
  interact() {
    if (this.panel) {
      this.press()
      return
    }
    if (!this.prompt) return
    const i = this.card
    if (i >= 0) {
      this.bits |= 1 << i
      this.saves++
      this.effects.push('jelly')
      this.show(this.postcards[i].story)
      return
    }
    if (this.activeCrew) {
      const first = this.people.length === 0
      const j = this.person
      this.people.push(j)
      if (this.chapter.id === 10) this.cue((['orchard', 'paint', 'seed'] as const)[j])
      else if (this.people.length === 3) this.cue('finish')
      else if (this.chapter.id === 8 && this.goal.port) {
        if (first) this.cue('cubs')
        else this.show('Four of six hatchlings safe.')
      } else if (first) this.cue((['west', 'east', 'lookout'] as const)[j])
      else this.show('One group still needs help.')
      this.effects.push('shield')
      return
    }
    const task = this.goal.task
    if (task === 'power' || task === 'echo' || task === 'align') {
      this.panel = new Panel(task, this.chapter.id * 7 + this.stage)
      this.effects.push('latch')
    } else if (task === 'airlock' || task === 'ending') {
      this.sequence = true
      this.sceneTime = 0
      this.speed = 0
    } else this.advance()
  }
  press(index?: number) {
    if (!this.panel) return
    if (this.panel.press(index)) this.advance()
    else this.effects.push(this.panel.error ? 'hit' : 'latch')
  }
  private damage(n: number) {
    if (this.hurt > 0) return
    this.hurt = 0.8
    this.rest = 4
    this.shield = Math.max(0, this.shield - n)
    this.effects.push('hit')
  }
  obstacle(i: number) {
    const pos = this.route.danger[i],
      stage = this.goal.hazard
    const radius = this.mode === 'shuttle' ? 7 : this.mode === 'buggy' ? 3.5 : 2.1
    const sweep = stage === 'surge' || stage === 'tide'
    const shift = Math.sin(this.age * 1.35 + i * 2.7)
    const angle = heading(this.route.points[i], this.route.points[i + 2])
    const p = offset(pos, angle, sweep ? 0 : shift * this.route.wide * 0.75, sweep ? shift * 5 : 0)
    return { p, radius, sweep, angle }
  }
  private hazards(dt: number) {
    const g = this.gateTarget
    if (g) {
      const gap = range(this.p, g)
      const radius = this.mode === 'shuttle' ? 8 : 4
      if (gap < radius && Math.abs(this.p.y + 1 - g.y) < radius) {
        this.gate++
        this.effects.push('boost')
        this.shield = Math.min(100, this.shield + 12)
      } else if (gap < radius)
        this.show(this.p.y < g.y ? 'Climb · Hold thrust' : 'Descend · Release thrust')
    }
    if (this.goal.hazard === 'frost') {
      const warm = this.route.shelters.some((s) => range(this.p, s) < 7)
      this.warmth = clamp(this.warmth + (warm ? 53 : -5.3) * dt, 0, 100)
      if (!this.warmth) this.damage(18)
    }
    for (let i = 0; i < this.route.danger.length; i++) {
      const { p, radius, sweep, angle } = this.obstacle(i)
      const lateral = (this.p.x - p.x) * Math.cos(angle) + (this.p.z - p.z) * Math.sin(angle)
      const hit = sweep
        ? Math.abs((this.p.x - p.x) * Math.sin(angle) - (this.p.z - p.z) * Math.cos(angle)) < 0.7 &&
          Math.abs(lateral) < this.route.wide
        : range(p, this.p) < radius + 1
      if (hit && this.altitude < (sweep ? 1.15 : radius * 1.9)) this.damage(34)
    }
  }
  nearestDrone() {
    let best = this.drones[0]
    for (const d of this.drones) if (range(this.p, d) < range(this.p, best)) best = d
    return best
  }
  private encounter(dt: number, fire: boolean) {
    if (!this.danger) return
    const railway = this.mode === 'rail'
    const ready = railway ? this.progress >= 0.19 + this.wave * 0.35 : this.near < 42
    if (ready && this.drones.length === 0) {
      this.ambush = railway ? { ...this.p } : this.goal
      this.wave++
      if (this.wave === 1 && this.chapter.id === 2) this.cue('collector')
      this.effects.push('crack')
      for (let i = 0; i <= this.wave; i++) {
        const phase = (i * Math.PI * 2) / (this.wave + 1)
        this.drones.push({
          ...offset(this.ambush, phase, 14),
          phase,
          hp: this.wave === 3 ? 4 : 3,
          next: this.age + 2.7 + i * 0.75,
        })
      }
    }
    for (const d of this.drones) {
      const a = d.phase + this.age * 0.36
      const p = offset(this.ambush, a, 13 + Math.sin(d.phase + this.age) * 4)
      d.x = p.x
      d.z = p.z
      d.y = this.ambush.y + 3.1 + Math.sin(a * 4)
      if (this.age >= d.next && range(this.p, d) < 48) {
        d.next = this.age + 3.5
        this.shots.push({ x: d.x, y: d.y, z: d.z, target: { ...this.p }, age: 0 })
      }
    }
    this.cooldown = Math.max(this.cooldown - dt, 0)
    if (fire && this.cooldown === 0 && this.drones.length > 0) {
      this.cooldown = 0.29
      const d = this.nearestDrone()
      if (range(this.p, d) < 55) {
        this.beam = { ...d }
        this.effects.push('pulse')
        const aligned = Math.cos(heading(this.p, d) - this.yaw) > 0.985
        d.hp -= aligned ? 2 : 1
        if (d.hp <= 0) {
          this.drones.splice(this.drones.indexOf(d), 1)
          this.effects.push('pop')
          if (railway && this.drones.length === 0) {
            this.shots = []
            this.show(this.danger ? 'Track clear · Train moving again' : 'Last carriage secure')
            this.face()
          } else if (!this.danger) {
            this.shots = []
            this.show('Air clear · Return to the gold marker')
          }
        }
      }
    }
    for (const s of this.shots) {
      s.age += dt
      if (s.age >= 1.55 && range(this.p, s.target) < 3.4 && this.altitude < 2) this.damage(22)
    }
    this.shots = this.shots.filter((s) => s.age < 1.55)
  }
  private move(dt: number, c: Input) {
    const r = this.route
    const rail = this.mode === 'rail' && this.progress < 0.995 && this.drones.length === 0
    if (rail) {
      const { at } = project(this.p, r.points)
      const i = Math.min(r.points.length - 2, Math.floor(at + 0.001))
      const a = r.points[i],
        b = r.points[i + 1]
      this.p = mix(a, b, clamp(at - i + (dt * pace.rail) / range(a, b), 0, 1))
      this.speed = pace.rail
      this.yaw += c.turn * dt * 1.9
      if (c.guide) this.face()
      return
    }
    if (c.guide) this.face()
    this.yaw += (c.turn * 1.95 + (this.mode === 'buggy' ? c.side * 1.64 : 0)) * dt
    const side = this.mode === 'buggy' ? 0 : c.side
    const speed =
      ((this.inArena && !this.riding ? 4.7 : pace[this.mode]) * (c.boost ? 1.52 : 1)) /
      Math.max(1, Math.hypot(c.forward, side))
    const desired = offset(pt(), this.yaw, side * speed, c.forward * speed)
    const accel =
      1 -
      Math.exp(
        -dt * (this.mode === 'drift' ? (c.forward || side ? 1.7 : 0.43) : this.riding ? 4.3 : 16),
      )
    this.velocity = mix(this.velocity, desired, accel)
    this.speed = Math.hypot(this.velocity.x, this.velocity.z)
    const p = pt(this.p.x + dt * this.velocity.x, 0, this.p.z + dt * this.velocity.z)
    const { gap, base } = project(p, r.points)
    const onPad = range(p, this.goal) < (this.goal.port ? 14 : 44) || range(p, r.points[0]) < 13
    const allowed = gap <= r.wide || onPad
    const atPort = this.home && !(this.chapter.id === 11 && this.stage === 4)
    if (atPort && !this.flying) {
      if (ground(p.x, p.z) && clear(p.x, p.z, 0.28)) {
        this.p.x = p.x
        this.p.z = p.z
      }
    } else if (allowed || this.flying || this.altitude > 0.1) {
      this.p.x = p.x
      this.p.z = p.z
    } else {
      this.p.x = base.x + ((p.x - base.x) * r.wide) / gap
      this.p.z = base.z + ((p.z - base.z) * r.wide) / gap
    }
    if (this.flying) {
      const fast = this.mode === 'shuttle'
      this.altitude = clamp(
        this.altitude + dt * (c.rise ? 1 : -1) * (fast ? 11 : 5.7),
        0,
        fast ? 15 : 7,
      )
      if (
        this.goal.hazard === 'tide' &&
        !this.altitude &&
        gap < r.wide &&
        range(this.p, this.goal) > 25 &&
        range(this.p, r.points[0]) > 25
      )
        this.damage(14)
    } else {
      if (c.rise && this.altitude <= 0 && this.mode !== 'buggy') {
        this.climb = 8
        this.effects.push('boost')
      }
      this.climb -= dt * 16
      this.altitude = Math.max(0, this.altitude + this.climb * dt)
      if (!this.altitude) this.climb = 0
    }
    const settle = this.goal.port
      ? this.activeCrew
        ? clamp((23 - this.near) / 9, 0, 1)
        : 0
      : clamp((50 - this.near) / 19, 0, 1)
    this.p.y = base.y + (this.goal.y - base.y) * settle + this.altitude
    if (this.chapter.id === 8 && this.stage === 1)
      this.p.y = 9 * this.progress * clamp((this.p.z + 21) / 50, 0, 1)
    if (!onPad && gap > r.wide * (this.flying ? 2.45 : 1.75) && !atPort) {
      this.recover()
      return
    }
    if (!this.riding && !this.altitude && this.speed > 0.6) {
      this.steps += dt * this.speed
      if (this.steps > 2.65) {
        this.steps = 0
        this.effects.push(this.mode === 'river' || this.wading ? 'splash' : 'step')
      }
    }
  }
  private recover() {
    const { at } = project(this.p, this.route.points)
    const index = Math.max(0, Math.floor(at) - 1)
    this.p = { ...this.route.points[index] }
    this.shield = this.warmth = 100
    this.shots = []
    this.velocity = pt()
    this.hurt = 0
    this.altitude = 0
    this.recoveries++
    this.effects.push('splash')
    this.face()
    this.show('Tether engaged · Back on the route')
  }
  tick(dt: number, c: Input) {
    if (this.finished) return
    this.clock += dt
    this.seconds += dt
    if (this.sequence) {
      this.sceneTime += dt
      if (this.goal.task === 'airlock' && this.sceneTime >= 3.1 && this.sceneTime - dt < 3.1)
        this.effects.push('impact')
      if (this.sceneTime >= (this.goal.task === 'airlock' ? 5.4 : 10)) this.advance()
      return
    }
    if (this.panel) {
      this.panel.tick(dt)
      return
    }
    if (this.goal.fork && !this.forked) return
    const prev = this.age
    this.age += dt
    if (prev < 10 && this.age >= 10) {
      if (this.goal.hazard === 'train') this.cue('slide')
      if (this.chapter.id === 7 && this.stage === 1) this.cue('frozen')
      if (this.chapter.id === 2 && this.goal.fork && this.side !== 0)
        this.cue(this.side < 0 ? 'quick' : 'fallpath')
    }
    this.rest = Math.max(0, this.rest - dt)
    this.hurt = Math.max(0, this.hurt - dt)
    if (!this.rest) this.shield = Math.min(100, this.shield + dt * 8)
    this.move(dt, c)
    if (this.mode === 'buggy' && this.activeCrew && this.near < 43) {
      this.parked = offset(this.p, this.yaw, -3, -5)
      this.velocity = pt()
      this.show('Buggy parked · Find the three signals on foot')
    }
    this.hazards(dt)
    this.encounter(dt, c.fire)
    if (!this.shield) this.recover()
  }
}
