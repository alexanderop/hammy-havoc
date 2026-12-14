import { clamp } from './arena.ts'

export const sectors = ['Wreckage run', 'Interceptors', 'Blockade']
export const sectorLength = 520
export const gateRadius = 3.85
export const course = [
  [0, 0],
  [6, 2],
  [-3, 4],
  [-8, -2],
  [2, -3],
  [8, 2],
  [-2, 2],
  [0, -3],
  [-7, 1],
  [3, 4],
  [8, -1],
  [-2, -3],
  [-7, 3],
  [2, 1],
  [7, 4],
  [0, 0],
].map(([x, y], i) => ({ x, y, at: 50 + 64 * i, barrier: [1, 3, 5, 7, 10, 14].includes(i) }))

export type XY = { x: number; y: number }
export type Target = XY & { hp: number; distance: number; cooldown: number; aim?: XY; slot: number }
export type Incoming = XY & { from: XY; life: number; distance: number }
export type FlightInput = XY & { roll?: boolean; fire: boolean; target?: XY }
export const hull = 120
export const carrierHP = 28
export const aimRadius = (t: Target) => (t.slot === 0 ? 4.7 : 4)
const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y)
export class Escape {
  x = 0
  y = 0
  vx = 0
  vy = 0
  time = 0
  distance = 0
  sector = 0
  speed = 35
  shield = hull
  rings = 0
  kills = 0
  boost = 0
  flash = 0
  cooldown = 0
  roll = 0
  rollDir = 1
  cooldownRoll = 0
  cleared = 0
  retries = 0
  targets: Target[] = []
  shots: Incoming[] = []
  beam?: XY & { distance: number; hit: boolean }
  burst?: XY & { distance: number; time: number; boss: boolean }
  private checkpoint = { rings: 0, kills: 0 }
  private originTime = 0
  private nextGate = 0
  constructor(sector = 0, rings = 0, kills = 0) {
    this.checkpoint = { rings, kills }
    this.rings = rings
    this.kills = kills
    this.sector = sector
    this.enter()
  }
  private enter() {
    this.originTime = this.time
    this.nextGate = this.sector * 8
    this.distance = this.sector * sectorLength
    this.x = this.y = this.vx = this.vy = this.flash = this.boost = this.cooldown = 0
    this.beam = this.burst = undefined
    this.roll = this.cooldownRoll = 0
    this.speed = 35
    this.shield = hull
    this.shots = []
    this.targets = []
    const spawn = (slot: number) =>
      this.targets.push({
        slot,
        x: 0,
        y: 0,
        distance: 85,
        hp: slot ? 4 : carrierHP,
        cooldown: slot ? 2 + slot * 0.75 : 2,
      })
    if (this.sector === 1) {
      spawn(1)
      spawn(2)
      spawn(3)
    }
    if (this.sector === 2) {
      spawn(0)
      spawn(1)
      spawn(2)
    }
    this.flyTargets(0)
  }
  retry() {
    this.retries++
    this.kills = this.checkpoint.kills
    this.rings = this.checkpoint.rings
    this.enter()
  }
  get gate() {
    return course[this.nextGate]
  }
  get drones() {
    return this.sector === 2 ? this.targets.filter((t) => t.slot && t.hp > 0).length : 0
  }
  get threats() {
    return this.targets.filter((t) => t.hp > 0 && (t.slot || !this.drones))
  }
  get lock() {
    let best: Target | undefined
    for (const t of this.threats) {
      if (dist(t, this) <= aimRadius(t) && (!best || dist(t, this) < dist(best, this))) best = t
    }
    return best
  }
  private damage(amount: number) {
    if (this.flash > 0) return
    this.flash = 0.48
    this.shield = Math.max(0, this.shield - amount)
  }
  private flyTargets(dt: number) {
    const t = this.time - this.originTime
    for (const a of this.targets) {
      const i = a.slot
      if (a.hp <= 0) continue
      if (this.sector === 2 && i) {
        const side = i === 1 ? -1 : 1
        a.distance = 33 + 10 * Math.exp(-t)
        a.x = side * (8 + Math.sin(t * 1.6))
        a.y = side * (1.3 + Math.sin(t * 1.3))
        continue
      }
      a.distance = i
        ? 36 + Math.sin(t * 0.91 + i) * 7 + 70 * Math.exp(-t * 1.35)
        : 57 + 64 * Math.exp(-t)
      a.x = i ? 7.8 * Math.sin(t * 0.83 + i * 2.1) : 7 * Math.sin(t * 0.76)
      a.y = i ? 3.7 * Math.cos(t * 1.24 + i * 2.1) : 3.1 * Math.sin(t * 1.14)
      a.cooldown -= dt
      if (a.cooldown < 0.76 && !a.aim) a.aim = { x: this.x, y: this.y }
      if (a.cooldown <= 0 && a.aim) {
        const offsets = i ? [0] : a.hp > carrierHP / 2 ? [-4, 0, 4] : [-8, -4, 0, 4, 8]
        for (const n of offsets) {
          this.shots.push({
            x: a.aim.x + n,
            y: a.aim.y,
            from: { x: a.x, y: a.y },
            life: 1,
            distance: a.distance,
          })
        }
        a.aim = undefined
        a.cooldown = i ? 3.75 : a.hp > carrierHP / 2 ? 2.45 : 1.75
      }
    }
  }
  step(input: FlightInput, dt: number) {
    if (!this.shield) return
    this.time += dt
    if (this.cleared) {
      this.cleared += dt
      return
    }
    const steer = (target: number | undefined, p: number, key: number) =>
      target === undefined ? key : clamp((target - p) * 0.46, -1, 1)
    this.cooldownRoll = Math.max(0, this.cooldownRoll - dt)
    this.roll = Math.max(0, this.roll - dt)
    if (input.roll && !this.cooldownRoll) {
      this.roll = 0.56
      this.rollDir = (this.vx || input.x) < 0 ? -1 : 1
      this.cooldownRoll = 2.2
    }
    const blend = 1 - Math.exp(-dt * 12)
    this.vx += (steer(input.target?.x, this.x, input.x) * 17 - this.vx) * blend
    this.vy += (steer(input.target?.y, this.y, input.y) * 13 - this.vy) * blend
    this.x = clamp(this.x + this.vx * dt, -11, 11)
    this.y = clamp(this.y + this.vy * dt, -6, 6)
    this.flash = Math.max(0, this.flash - dt)
    this.boost = Math.max(0, this.boost - dt)
    this.speed += ((this.sector === 2 ? 18 : this.boost ? 49 : 35) - this.speed) * blend
    this.distance += this.speed * dt
    const gate = this.gate
    if (gate && this.distance >= gate.at) {
      this.nextGate++
      if (dist(this, gate) <= gateRadius) {
        this.rings++
        this.boost = 0.9
        this.shield = Math.min(hull, this.shield + 18)
      } else if (gate.barrier) this.damage(48)
    }
    if (!this.shield) return
    if (this.sector < 2 && this.distance >= (this.sector + 1) * sectorLength) {
      this.checkpoint = { rings: this.rings, kills: this.kills }
      this.sector++
      const { x, y, vx, vy } = this
      this.enter()
      Object.assign(this, { x, y, vx, vy })
    }
    this.flyTargets(dt)
    this.shots = this.shots.filter((shot) => {
      shot.life -= dt / 1.28
      if (shot.life > 0) return true
      if (!this.roll && dist(shot, this) < 2.65) this.damage(23)
      return false
    })
    if (!this.shield) return
    this.cooldown = Math.max(0, this.cooldown - dt)
    if (input.fire && !this.cooldown) {
      const t = this.lock
      this.cooldown = 0.135
      this.beam = t
        ? { x: t.x, y: t.y, distance: t.distance, hit: true }
        : { x: this.x, y: this.y, distance: 125, hit: false }
      if (t) {
        if (--t.hp === 0) {
          this.kills++
          this.burst = { x: t.x, y: t.y, distance: t.distance, time: this.time, boss: !t.slot }
          if (!t.slot) {
            this.cleared = dt
            this.shots = []
            this.beam = undefined
          }
        }
      }
    }
  }
}
