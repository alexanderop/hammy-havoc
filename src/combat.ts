import { crownHeight, diveRadius, sweepRadius } from './crownwing.ts'
import { around } from './spatial.ts'
import { novaContact, novaReach, novaRecovery } from './novaMotion.ts'
import { rangerFit } from './rangerFit.ts'
import { saucerRay, tagSaucer } from './saucers.ts'
import { chompCenter, chompRay, hurtChomp, tickChomp, type Chomp } from './chomp.ts'
import { allied } from './flags.ts'
import { type Terrain, floorHeight } from './basinLayout.ts'
import { canShoot, hurtVehicle, rocketReload, type Vehicle } from './vehicles.ts'
import { applyHit, maxHealth, zoomLock } from './vitals.ts'
import { bash, bloom, coolFlux, directDamage, flux, gear, equip, type Slot } from './equipment.ts'
import {
  aim,
  pilotCenterHeight,
  standingRanger,
  pt,
  trace,
  camera,
  len,
  sub,
  add,
  clamp,
  type Input,
  type Pilot,
  type State,
  type Shot,
  type Block,
  type Point,
  type Orb,
  type Pad,
} from './arena.ts'

// The tall hull protects its seated pilot, from the ankles to the crown.
function hullPoint(v: Vehicle, at: Point) {
  return add(v.p, pt(0, v.mech ? clamp(at.y - v.p.y, 1, crownHeight - 1) : 1))
}

const center = (p: Pilot) => add(p.p, pt(0, pilotCenterHeight(p)))
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y + a.z * b.z
const unit = (v: Point) => add(pt(), v, 1 / (len(v) || 1))
// Starter and mounted fire spend the entire hit on even a sliver of shield.
function shieldedDamage(target: Pilot, shield: number, health: number) {
  return target.shield > 0 ? Math.min(target.shield, shield) : health
}

function clear(from: Point, to: Point, blocks: Block[]) {
  const delta = sub(to, from)
  return trace(from, unit(delta), blocks, len(delta)) >= len(delta) - 0.03
}
// The sight tests the same unobstructed center ray as the combat simulation.
function cast(
  p: Pilot,
  players: Pilot[],
  blocks: Terrain,
  source: Point,
  focus: Point,
  v: Point,
  chomp?: Chomp,
) {
  const kind = p.slots[p.slot].kind
  const tracking = (kind === 'bloom' || kind === 'flux') && p.ride < 0
  let distance = trace(
    source,
    v,
    blocks,
    tracking
      ? (kind === 'flux' ? flux.range : bloom.range) + len(sub(source, focus))
      : kind === 'shotgun' && p.ride < 0
        ? 13
        : kind === 'sniper' && p.ride < 0 && blocks.basinRadius
          ? 250
          : 80,
  )
  let hit: Pilot | undefined,
    critical = false
  for (const q of players) {
    if (tracking && q.ride >= 0) continue
    if (q.id === p.id || allied(p, q) || q.dead || q.immune || (p.ride >= 0 && q.ride === p.ride))
      continue
    const delta = sub(center(q), source),
      d = dot(delta, v)
    if (d < 0 || d > distance + 0.05) continue
    const off = sub(add(source, v, d), center(q))
    const width = tracking
      ? 0.85 + d * 0.033
      : (p.ride >= 0 || kind === 'pulse') && !p.bot
        ? 0.88 + d * 0.009
        : 0.77
    const ranger = standingRanger(q)
    // Horizontal aim assistance must not extend the hit volume above the helmet.
    const vertical = ranger ? (off.y * width) / (rangerFit.height / 2) : off.y * 0.77
    if (Math.hypot(off.x, vertical, off.z) > width || !clear(focus, center(q), blocks)) continue
    hit = q
    distance = d
    critical = off.y > (ranger ? rangerFit.collar - rangerFit.height / 2 : 0.32)
  }
  if (chomp && !chomp.wait) {
    const near = chompRay(chomp, source, v, distance)
    if (near < distance && clear(focus, add(source, v, near), blocks))
      return { distance: near, hit: undefined, critical: false, dinosaur: true }
  }
  return { hit, distance, critical, dinosaur: false }
}
function originFor(p: Pilot, eye: Point, focus: Point, dir: Point) {
  if (p.ride >= 0) return eye
  if (p.bot) return center(p)
  return p.slots[p.slot].kind === 'shotgun' ? add(eye, dir, len(sub(eye, focus))) : eye
}
// The reticle and the launch share one eligibility check. At contact we
// check the shorter physical reach again, so a dodge can still succeed.
function swingTarget(p: Pilot, players: Pilot[], blocks: Block[], range: number, chomp?: Chomp) {
  const from = center(p),
    dir = aim(p.yaw, p.pitch)
  let target: Pilot | undefined
  for (const q of players) {
    if (q.id === p.id || allied(p, q) || q.dead || q.immune) continue
    const diff = sub(center(q), from),
      distance = len(diff)
    // Keep the broad close swing, but only leap at opponents near the reticle.
    const facing = distance > 2.55 ? 0.91 : 0.45
    if (distance > range || dot(diff, dir) < distance * facing || !clear(from, center(q), blocks))
      continue
    target = q
    range = distance
  }
  if (chomp && !chomp.wait) {
    const near = chompRay(chomp, from, dir, range)
    const point = add(from, dir, near)
    if (near < range && clear(from, point, blocks)) return { point, target: undefined }
  }
  return target ? { target, point: center(target) } : undefined
}

export function sightTarget(p: Pilot, players: Pilot[], blocks: Block[], chomp?: Chomp) {
  if (p.dead) return
  const { eye, dir, focus } = camera(p, blocks)
  const target = cast(p, players, blocks, originFor(p, eye, focus, dir), focus, dir, chomp)
  return target.dinosaur ? -2 : target.hit?.id
}
export function underSight(p: Pilot, players: Pilot[], blocks: Block[], chomp?: Chomp) {
  if (p.dead) return false
  if (p.ride < 0 && p.slots[p.slot].kind === 'sword') {
    if (!p.slots[p.slot].ammo || p.swapTime || p.cool || p.nova) return false
    return !!swingTarget(p, players, blocks, novaReach, chomp)
  }
  return sightTarget(p, players, blocks, chomp) !== undefined
}
export function nearestPad(p: Pilot, pads: Pad[]) {
  return pads.find((pad) => !pad.wait && len(sub(p.p, pad.p)) < 2.1)
}
function reload(p: Pilot, s: Slot) {
  if (!p.reload && s.reserve && s.ammo < gear[s.kind].size) p.reload = gear[s.kind].reload
}
export class Combat {
  nextId = 0
  private chains = new WeakMap<Pilot, { count: number; remaining: number }>()
  constructor(
    public state: State,
    public shots: Shot[],
    public objectiveMode: boolean,
  ) {}
  damage(p: Pilot | undefined, q: Pilot, damage: number, shot: Shot) {
    if (p && p !== q && allied(p, q)) return
    shot.hit = q.id
    shot.crack = applyHit(q, damage)
    if (q.life > 0) return
    q.flux.charge = 0
    q.nova = undefined
    q.dead = 2.7
    q.ride = -1
    q.cockpit = false
    q.seat = 'driver'
    q.jet = false
    shot.ko = true
    this.chains.delete(q)
    if (!p) {
      this.state.feed = 'Major Chomp scrambled ' + q.name + '!'
      this.state.feedTime = 2.6
      return
    }
    if (p !== q) {
      // Use the simulation countdown, so pausing solo or receiving a batch of
      // online hits doesn't change the five-second window between KOs.
      const last = this.chains.get(p)
      const remaining = this.state.time
      shot.chain = last && last.remaining - remaining <= 5 + 1e-8 ? last.count + 1 : 1
      if (!p.dead) this.chains.set(p, { count: shot.chain, remaining })
      p.kos++
      if (!this.objectiveMode) p.score++
    }
    this.state.feed = p === q ? q.name + ' popped!' : p.name + '  KO  ' + q.name
    this.state.feedTime = 2.6
  }

  private take(p: Pilot) {
    const pad = nearestPad(p, this.state.pads)
    if (!pad) return
    if (pad.kind === 'refill') {
      p.bombs = { pop: 2, jelly: 1 }
      for (const s of p.slots) s.reserve = gear[s.kind].reserve
    } else {
      const duplicate = p.slots.findIndex((s) => s.kind === pad.kind)
      if (duplicate !== -1) p.slot = duplicate
      if (pad.kind === 'flux') p.flux = coolFlux()
      p.slots[p.slot] = equip(pad.kind)
      p.swapTime = 0.28
      p.reload = 0
      p.zoom = false
    }
    pad.wait = pad.kind === 'sword' ? 25 : 16
  }
  act(p: Pilot, i: Input, dt: number, blocks: Block[]) {
    const previousMelee = p.meleeTime
    const interrupted = i.swap || i.take || i.reload || i.melee || i.grenade
    if (interrupted || p.slots[p.slot].kind !== 'flux') p.flux.charge = 0
    for (const key of ['reload', 'swapTime', 'meleeTime', 'throwTime'] as const) {
      if (!p[key]) continue
      p[key] = Math.max(0, p[key] - dt)
      if (key === 'reload' && !p.reload) {
        const s = p.slots[p.slot],
          n = Math.min(s.reserve, gear[s.kind].size - s.ammo)
        s.ammo += n
        s.reserve -= n
      }
    }
    // Accept a fresh tap during the final 80 ms of recovery. Releasing
    // continuous fire must never enqueue another shot.
    p.bufferedFire = Math.max(0, p.bufferedFire - dt)
    // A rapid release and re-press can fit entirely between two room snapshots.
    const tapped = i.fireTap || (i.fire && !p.triggerDown)
    if (!p.bot && tapped && p.cool > 0 && p.cool <= 0.08) p.bufferedFire = 0.1
    // Keep an unspent press alive while a swap or throw finishes. A held
    // Pip press is consumed only when the simulation accepts its shot.
    if (!i.fire || i.fireTap) p.triggerDown = false
    if (p.slots[p.slot].kind !== 'pistol') p.triggerDown = i.fire
    if (interrupted || p.reload || p.swapTime) p.bufferedFire = 0
    p.first = i.first
    if (p.nova) {
      const swing = p.nova
      const previous = swing.age
      swing.age += dt
      if (previous < novaContact && swing.age >= novaContact - 1e-8 && !swing.clash) {
        swing.age = Math.max(novaContact, swing.age)
        this.slash(p, 'sword', blocks)
      }
      if (swing.age < novaRecovery) return
      p.nova = undefined
    }
    const contact = bash.duration - bash.contact
    if (previousMelee > contact && p.meleeTime <= contact) this.slash(p, 'melee', blocks)
    if (p.meleeTime > bash.duration - bash.recover) {
      p.zoom = false
      return
    }
    if (i.changeBomb) p.bomb = p.bomb === 'pop' ? 'jelly' : 'pop'
    if (!p.swapTime) {
      if (i.take) this.take(p)
      else if (i.swap) {
        p.slot = 1 - p.slot
        p.reload = 0
        p.swapTime = 0.23
      }
    }
    const s = p.slots[p.slot]
    p.zoom = i.zoom && s.kind !== 'sword' && !p.reload && !p.swapTime && p.sinceHit >= zoomLock
    if (i.melee && !p.meleeTime && !p.swapTime) {
      p.reload = 0
      p.immune = 0
      p.zoom = false
      p.meleeTime = bash.duration
      p.cool = Math.max(bash.recover, p.cool)
    } else if (i.grenade && !p.throwTime && p.bombs[p.bomb]) {
      this.toss(p)
    } else if (!p.swapTime && !p.reload) {
      if (i.reload || !s.ammo) reload(p, s)
      if (p.reload) p.zoom = false
      if (s.kind === 'flux') {
        const cell = p.flux
        if (interrupted || p.reload || cell.vent || p.cool || !s.ammo) return
        // A short tap can arrive entirely between server ticks. Longer
        // presses spend energy only on release, so a swap cancels cleanly.
        const full = cell.charge >= 1 && s.ammo >= flux.cost
        if (i.fire && s.ammo >= flux.cost && !(p.bot && full)) {
          cell.charge = Math.min(1, cell.charge + dt / flux.chargeTime + 1e-10)
        } else if (cell.charge || tapped || p.bufferedFire || (p.bot && i.fire)) {
          this.fire(p, blocks, full)
        }
        p.bufferedFire = 0
        return
      }
      const fire = s.kind === 'pistol' && !p.bot ? tapped : i.fire
      if ((fire || p.bufferedFire) && !p.cool && !p.reload && s.ammo) {
        p.bufferedFire = 0
        p.triggerDown = i.fire
        this.fire(p, blocks)
      }
    }
  }
  private slash(p: Pilot, kind: 'sword' | 'melee', blocks: Block[]) {
    const from = center(p),
      dir = aim(p.yaw, p.pitch),
      sword = kind === 'sword'
    const range = 2.55
    const contact = swingTarget(p, this.state.players, blocks, range, this.state.chomp)
    const target = contact?.target
    const shot: Shot = {
      kind,
      id: p.id,
      start: from,
      end: contact?.point ?? add(from, dir, 1.7),
      hit: -1,
      ko: false,
    }
    this.shots.push(shot)
    if (!contact) return
    // Clashing Novas rebound once, regardless of which pilot ticks first.
    if (
      sword &&
      p.nova &&
      target?.nova &&
      !target.nova.clash &&
      target.nova.age < novaContact &&
      target.nova.age > novaContact - 0.09 &&
      dot(aim(target.yaw, target.pitch), unit(sub(from, contact.point))) > 0.45
    ) {
      p.nova.clash = target.nova.clash = true
      target.nova.age = novaContact
      shot.clash = true
      return
    }
    if (sword) p.slots[p.slot].ammo--
    if (!target) {
      hurtChomp(this.state, p, sword ? 160 : 78, shot)
      return
    }
    this.damage(p, target, sword ? 160 : 78, shot)
  }
  private friendlyRide(p: Pilot, index: number) {
    return p.team >= 0 && this.state.players.some((q) => q.ride === index && allied(p, q))
  }
  private hullHit(p: Pilot, source: Point, dir: Point, distance: number, blocks: Block[]) {
    let target: Vehicle | undefined
    for (const [index, v] of this.state.vehicles.entries()) {
      if (v.wait || p.ride === index || this.friendlyRide(p, index)) continue
      if (v.mech) {
        const { x, y, z } = v.p
        const near = trace(
          source,
          dir,
          [{ x, z, w: 3.9, d: 3.9, bottom: y, h: y + crownHeight }],
          distance,
        )
        if (near < distance && clear(source, add(source, dir, near), blocks)) {
          target = v
          distance = near
        }
        continue
      }
      const center = add(v.p, pt(0, 0.98))
      const delta = sub(center, source),
        along = dot(delta, dir)
      if (along < 0 || along >= distance) continue
      const offset = sub(add(source, dir, along), center)
      if (Math.hypot(offset.x, offset.y * 1.6, offset.z) > 1.55 || !clear(source, center, blocks))
        continue
      target = v
      distance = along
    }
    return { target, distance }
  }
  private crownStrike(p: Pilot, ride: Vehicle, blocks: Block[]) {
    const m = ride.mech!
    if (!m.contact && !m.impact) return
    const radial = m.impact || m.combo === 3
    const reach = m.impact ? diveRadius : sweepRadius
    const from = add(ride.p, pt(0, m.impact ? 0.85 : 3.2))
    const dir = aim(ride.yaw, 0)
    const event: Shot = {
      id: p.id,
      mount: 'mech',
      kind: m.impact ? 'pop' : radial ? 'sword' : 'melee',
      start: from,
      end: add(from, dir, reach),
      hit: -1,
      ko: false,
    }
    this.shots.push(event)
    const strength = (to: Point) => {
      const delta = sub(to, from)
      const gap = Math.hypot(delta.x, delta.z)
      if (
        gap > reach ||
        Math.abs(delta.y) > (m.impact ? 5 : 6) ||
        (!radial && dot(dir, delta) < gap * 0.18) ||
        !clear(from, to, blocks)
      )
        return 0
      return m.impact ? Math.round(170 - gap * 6) : radial ? 96 : 72
    }
    for (const q of this.state.players) {
      if (q === p || q.dead || q.immune || q.ride >= 0 || allied(p, q)) continue
      const end = center(q),
        damage = strength(end)
      if (!damage) continue
      const shot = { ...event, end, extra: true }
      this.damage(p, q, damage, shot)
      this.shots.push(shot)
      q.v.y = m.impact ? 17 : radial ? 11 : 6
    }
    for (const [index, v] of this.state.vehicles.entries()) {
      if (v.wait || index === p.ride || this.friendlyRide(p, index)) continue
      const damage = strength(hullPoint(v, from))
      if (damage) hurtVehicle(this.state, blocks, v, damage)
    }
    for (const u of this.state.valley?.wave ?? []) {
      const damage = u.hp && strength(u.p)
      if (damage) tagSaucer(this.state, p, u, damage)
    }
    const chomp = this.state.chomp
    if (chomp && !chomp.wait) {
      const damage = strength(chompCenter(chomp))
      if (damage) hurtChomp(this.state, p, damage, event)
    }
  }
  mounted(p: Pilot, i: Input, blocks: Block[]) {
    const ride = this.state.vehicles[p.ride]
    if (ride.mech) return this.crownStrike(p, ride, blocks)
    if (!canShoot(p, ride) || (ride.boost && p.seat !== 'gunner')) return
    const rocket = ride.kind === 'plane' && i.rocket && !ride.rocketCooldown
    const primary = i.fire && !p.cool && !ride.locked
    if (!rocket && !primary) return
    const hover = ride.kind !== 'buggy'
    const { eye, focus, dir } = camera(p, blocks)
    const result = cast(p, this.state.players, blocks, eye, focus, dir, this.state.chomp)
    const hull = this.hullHit(p, eye, dir, result.distance, blocks)
    const alien = saucerRay(this.state.valley?.wave, eye, dir, hull.distance)
    const goal = add(eye, dir, alien?.distance ?? hull.distance)
    if (rocket) {
      const nose = add(add(ride.p, pt(0, 0.9)), aim(ride.yaw, 0), 2.35)
      this.launchRocket(p, nose, goal, nose)
      ride.rocketCooldown = rocketReload
    }
    if (!primary) return
    const side = aim(p.yaw + Math.PI / 2, 0)
    ride.port *= -1
    const start = hover
      ? add(add(add(ride.p, pt(0, 1.08)), aim(ride.yaw, 0), 1.25), side, ride.port * 1.21)
      : add(add(add(focus, pt(0, 0.04)), dir, 1.95), side, ride.port * 0.61)
    const path = sub(goal, start),
      length = len(path)
    const reach = trace(start, unit(path), blocks, length)
    const shot: Shot = {
      kind: 'pulse',
      mount: ride.kind,
      id: p.id,
      hit: -1,
      start,
      end: add(start, unit(path), reach),
      ko: false,
    }
    this.shots.push(shot)
    if (reach >= length - 0.01) {
      const amount = hover ? 22 : 17
      if (alien) tagSaucer(this.state, p, alien.target, amount)
      else if (hull.target) hurtVehicle(this.state, blocks, hull.target, amount)
      else if (result.dinosaur) hurtChomp(this.state, p, amount, shot)
      else if (result.hit) {
        const shieldDamage = hover ? 15 : 9
        this.damage(p, result.hit, shieldedDamage(result.hit, shieldDamage, amount), shot)
      }
    }
    p.cool = hover ? 0.17 : 0.095
    ride.heat = Math.min(1, ride.heat + (hover ? 0.11 : 0.066))
    if (ride.heat >= 1) ride.locked = true
  }
  private launchRocket(p: Pilot, origin: Point, goal: Point, start: Point) {
    const airborne = p.ride >= 0
    this.state.orbs.push({
      id: this.nextId++,
      kind: 'rocket',
      owner: p.id,
      ...(airborne && { launchRide: p.ride }),
      p: origin,
      v: add(pt(), unit(sub(goal, origin)), airborne ? 54 : 37),
      time: 3,
      attached: -1,
    })
    this.shots.push({ kind: 'rocket', start, end: start, id: p.id, hit: -1, ko: false })
  }
  fire(p: Pilot, blocks: Block[], charged = false) {
    const s = p.slots[p.slot],
      kind = s.kind
    if (!s.ammo) return
    p.immune = 0
    p.cool = gear[kind].delay
    if (kind === 'sword') {
      const contact = swingTarget(p, this.state.players, blocks, novaReach, this.state.chomp)
      const delta = contact ? sub(contact.point, center(p)) : pt()
      const distance = Math.hypot(delta.x, delta.z)
      const travel = distance > 1.45 ? 1 - 1.45 / distance : 0
      p.nova = {
        age: 0,
        x: delta.x * travel,
        z: delta.z * travel,
        ...(contact?.target && { opponent: contact.target.id }),
      }
      p.zoom = false
      return
    }
    if (kind === 'flux') {
      const cell = p.flux
      cell.charge = 0
      cell.heat = charged ? 1 : Math.min(1, cell.heat + 0.22)
      if (cell.heat >= 1) cell.vent = flux.ventTime
    }
    s.ammo -= charged ? flux.cost : 1
    const { eye, dir, focus } = camera(p, blocks)
    const side = aim(p.yaw + Math.PI / 2, 0),
      up = aim(p.yaw, p.pitch + Math.PI / 2)
    // Spread originates at the pilot even when the reticle is behind their shoulder.
    const source = originFor(p, eye, focus, dir)
    const start = add(add(add(focus, side, 0.53), up, -0.36), dir, 0.75)
    if (kind === 'bloom' || kind === 'flux') {
      const lock = cast(p, this.state.players, blocks, source, focus, dir, this.state.chomp)
      const seek = kind === 'flux' && !charged ? undefined : lock.dinosaur ? -2 : lock.hit?.id
      const origin = p.bot ? source : focus
      const goal = lock.hit ? center(lock.hit) : add(source, dir, lock.distance)
      const fan = kind === 'flux' || seek === undefined ? 0 : s.ammo % 2 ? 0.19 : -0.19
      const direction = unit(sub(goal, origin))
      const flight = unit(add(add(direction, side, fan), up, Math.abs(fan) * 0.45))
      this.state.orbs.push({
        id: this.nextId++,
        kind,
        owner: p.id,
        ...(seek !== undefined && { seek }),
        p: origin,
        ...(charged && { charged }),
        v: add(
          pt(),
          flight,
          kind === 'bloom' ? bloom.speed : charged ? flux.chargedSpeed : flux.speed,
        ),
        time: kind === 'flux' ? flux.flight : bloom.flight,
        attached: -1,
      })
      this.shots.push({
        kind,
        ...(charged && { charged }),
        start,
        end: start,
        id: p.id,
        hit: -1,
        ko: false,
      })
      return
    }
    if (kind === 'rocket') {
      const aimed = cast(p, this.state.players, blocks, eye, focus, dir, this.state.chomp)
      const goal = add(eye, dir, aimed.distance)
      this.launchRocket(p, focus, goal, start)
      return
    }
    const profile = directDamage[kind]
    const count = kind === 'shotgun' ? 9 : 1
    for (let n = 0; n < count; n++) {
      const angle = n * 2.4,
        r = Math.sqrt(n / 8) * 0.178
      const v = unit(add(add(dir, side, r * Math.sin(angle)), up, r * Math.cos(angle)))
      const { distance, hit, critical, dinosaur } = cast(
        p,
        this.state.players,
        blocks,
        source,
        focus,
        v,
        this.state.chomp,
      )
      const shot: Shot = {
        kind,
        id: p.id,
        start,
        end: add(source, v, distance),
        hit: -1,
        ko: false,
        extra: n > 0,
      }
      this.shots.push(shot)
      const hull = this.hullHit(p, source, v, distance, blocks)
      const alien = saucerRay(this.state.valley?.wave, source, v, hull.distance)
      if (alien) {
        shot.end = add(source, v, alien.distance)
        tagSaucer(this.state, p, alien.target, profile.saucer)
        continue
      }
      if (hull.target) {
        shot.end = add(source, v, hull.distance)
        hurtVehicle(this.state, blocks, hull.target, profile.hull)
        continue
      }
      if (!hit && !dinosaur) continue
      shot.critical = critical && (kind === 'sniper' || (kind === 'pistol' && !hit?.shield))
      const amount = shot.critical ? (kind === 'sniper' ? 160 : maxHealth) : profile.pilot
      if (hit) {
        const damage = 'shield' in profile ? shieldedDamage(hit, profile.shield, amount) : amount
        this.damage(p, hit, damage, shot)
      } else hurtChomp(this.state, p, amount, shot)
    }
  }
  private toss(p: Pilot) {
    const kind = p.bomb
    p.bombs[kind]--
    if (!p.bombs[kind]) p.bomb = kind === 'pop' ? 'jelly' : 'pop'
    p.throwTime = 1.05
    p.cool = Math.max(0.4, p.cool)
    p.immune = 0
    const v = add(pt(0, 5), aim(p.yaw, p.pitch), 16)
    this.state.orbs.push({
      id: this.nextId++,
      owner: p.id,
      p: center(p),
      v,
      time: 1.55,
      attached: -1,
      kind,
    })
  }
  private bounce(o: Orb, dt: number, blocks: Block[]) {
    if (o.attached >= 0) {
      const q = this.state.players[o.attached]
      if (!q.dead) o.p = center(q)
      return
    }
    if (o.attached === -2) return
    o.v.y -= 18 * dt
    for (const a of ['x', 'z', 'y'] as const) {
      const pos = { ...o.p, [a]: o.p[a] + o.v[a] * dt }
      const blocked =
        pos.y < floorHeight(blocks, pos.x, pos.z) + 0.18 ||
        Math.abs(pos.x) > this.state.radius ||
        Math.abs(pos.z) > this.state.depth ||
        around(blocks, pos, 0.16).some(
          (b) =>
            (!b.bottom || pos.y > b.bottom - 0.16) &&
            pos.y < b.h + 0.16 &&
            Math.abs(pos.x - b.x) < b.w / 2 + 0.16 &&
            Math.abs(pos.z - b.z) < b.d / 2 + 0.16,
        )
      if (!blocked) {
        o.p = pos
        continue
      }
      if (o.kind === 'jelly') {
        o.attached = -2
        return
      }
      o.v[a] *= -0.45
      if (a === 'y') {
        o.v.x *= 0.76
        o.v.z *= 0.76
      }
    }
    if (o.kind === 'jelly') {
      const q = this.state.players.find(
        (q) =>
          q.id !== o.owner &&
          !allied(q, this.state.players[o.owner]) &&
          !q.dead &&
          !q.immune &&
          len(sub(center(q), o.p)) < 1 &&
          clear(o.p, center(q), blocks),
      )
      if (q) {
        o.attached = q.id
        o.time = Math.min(0.72, o.time)
      }
    }
  }
  private bolt(o: Orb, dt: number, blocks: Block[]) {
    const plasma = o.kind === 'flux'
    const impact = plasma ? (o.charged ? 52 : 12) : bloom.impact
    const speed = len(o.v)
    const { players, chomp, vehicles, valley, orbs } = this.state
    const owner = players[o.owner]
    const eligible = (q: Pilot) =>
      q !== owner && !q.dead && !q.immune && q.ride < 0 && !allied(q, owner)
    const position = (id: number) => {
      if (id === -2) return chomp && !chomp.wait ? chompCenter(chomp) : undefined
      const q = players[id]
      return q && eligible(q) ? center(q) : undefined
    }
    o.time -= dt
    if (o.time <= 0) return
    if (o.attached !== -1) {
      const anchor = position(o.attached)
      if (anchor) o.p = anchor
      else o.time = 0
      return
    }
    // A shard gets one lock at launch. Breaking sight or passing the target
    // leaves it flying straight, even if a different opponent crosses its path.
    let dir = unit(o.v)
    if (o.seek !== undefined) {
      const target = position(o.seek)
      const toward = target && unit(sub(target, o.p))
      if (target && toward && dot(dir, toward) > 0.45 && clear(o.p, target, blocks)) {
        dir = unit(add(dir, sub(toward, dir), Math.min(1, dt * (plasma ? 6 : 11))))
        o.v = add(pt(), dir, speed)
      } else delete o.seek
    }
    const distance = dt * speed
    const wall = trace(o.p, dir, blocks, distance, 0.035)
    const reach = chomp && !chomp.wait ? chompRay(chomp, o.p, dir, wall) : wall
    o.p = add(o.p, dir, reach)
    // The dinosaur has no roster slot. -1 stays reserved for free flight.
    let target = -1
    if (reach < wall) target = -2
    else if (wall >= distance) {
      const hull = vehicles.find(
        (v, i) =>
          !v.wait && !this.friendlyRide(owner, i) && len(sub(hullPoint(v, o.p), o.p)) < 1.55,
      )
      const craft = valley?.wave.find((v) => v.hp && len(sub(v.p, o.p)) < 2.6)
      if (hull) {
        if (o.charged) hull.disabled = flux.disableTime
        hurtVehicle(this.state, blocks, hull, impact)
      } else if (craft) tagSaucer(this.state, owner, craft, impact)
      else {
        const q = players.find(
          (q) => eligible(q) && len(sub(center(q), o.p)) < 0.78 && clear(o.p, center(q), blocks),
        )
        if (!q) return
        target = q.id
      }
    }
    const shot: Shot = {
      kind: plasma ? 'flux' : 'bloom',
      ...(o.charged !== undefined && { charged: o.charged }),
      id: o.owner,
      extra: true,
      hit: -1,
      ko: false,
      start: o.p,
      end: o.p,
    }
    this.shots.push(shot)
    if (target === -1) {
      o.time = 0
      return
    }
    if (plasma) {
      o.time = 0
      if (target === -2) hurtChomp(this.state, owner, impact, shot)
      else {
        const q = players[target]
        // A shield absorbs the whole bolt, even with one point left.
        const damage = q.shield
          ? o.charged
            ? q.shield
            : Math.min(q.shield, flux.tapShieldDamage)
          : o.charged
            ? 18
            : 10
        this.damage(owner, q, damage, shot)
      }
      return
    }
    o.attached = target
    o.time = bloom.fuse
    o.p = position(target) ?? o.p
    // The visible embedded shards are the charge. Consuming them here also
    // prevents another hit in the same tick from detonating this set again.
    const cluster = orbs.filter(
      (other) => other.kind === 'bloom' && other.attached === target && other.time > 0,
    )
    shot.crystals = cluster.length
    const burst = cluster.length >= bloom.threshold
    if (burst) {
      shot.end = o.p
      for (const crystal of cluster) crystal.time = 0
    }
    const damage = bloom.impact + (burst ? bloom.bonus : 0)
    if (target === -2) hurtChomp(this.state, owner, damage, shot)
    else this.damage(owner, players[target], damage, shot)
  }
  private rocket(o: Orb, dt: number, blocks: Block[]) {
    const dir = unit(o.v),
      distance = dt * len(o.v)
    const c = this.state.chomp
    const limit = trace(o.p, dir, blocks, distance, 0.11)
    const reach = c && !c.wait ? chompRay(c, o.p, dir, limit) : limit
    o.p = add(o.p, dir, reach)
    for (const craft of this.state.valley?.wave ?? []) {
      if (craft.hp && len(sub(o.p, craft.p)) < 2.6) {
        tagSaucer(this.state, this.state.players[o.owner], craft, 70)
        o.time = 0
        return
      }
    }
    if (
      reach < distance ||
      Math.abs(o.p.x) >= this.state.radius ||
      Math.abs(o.p.z) >= this.state.depth ||
      this.state.players.some(
        (p) =>
          p.id !== o.owner &&
          !allied(p, this.state.players[o.owner]) &&
          !p.dead &&
          !p.immune &&
          len(sub(center(p), o.p)) < 0.92,
      ) ||
      this.state.vehicles.some(
        (v, index) =>
          !v.wait &&
          index !== o.launchRide &&
          !this.friendlyRide(this.state.players[o.owner], index) &&
          len(sub(hullPoint(v, o.p), o.p)) < 1.6,
      )
    )
      o.time = 0
  }
  private burst(o: Orb, blocks: Block[]) {
    const owner = this.state.players[o.owner]
    const rocket = o.kind === 'rocket'
    const event: Shot = {
      kind: o.kind === 'rocket' ? 'pop' : o.kind,
      start: o.p,
      end: o.p,
      id: o.owner,
      hit: -1,
      ko: false,
    }
    this.shots.push(event)
    const c = this.state.chomp
    if (c && !c.wait) {
      const body = chompCenter(c)
      const d = Math.max(0, len(sub(body, o.p)) - 1.35)
      if (d < 6 && clear(o.p, body, blocks))
        hurtChomp(this.state, owner, Math.round((rocket ? 190 : 160) * (1 - d / 6)), event)
    }
    for (const q of this.state.players) {
      if (
        this.state.vehicles[q.ride]?.mech ||
        q.dead ||
        q.immune ||
        (owner !== q && allied(q, owner))
      )
        continue
      const d = len(sub(center(q), o.p))
      if (d > (rocket ? 6.6 : 5.6) || !clear(o.p, center(q), blocks)) continue
      const shot = { ...event, extra: true, end: center(q) }
      this.damage(
        owner,
        q,
        Math.round(clamp(rocket ? 235 - d * 35 : 209 - d * 37, 1, rocket ? 190 : 160)),
        shot,
      )
      this.shots.push(shot)
    }
    for (const [index, v] of this.state.vehicles.entries()) {
      if (this.friendlyRide(owner, index)) continue
      const body = hullPoint(v, o.p),
        d = len(sub(body, o.p))
      if (d < 6 && clear(o.p, body, blocks))
        hurtVehicle(this.state, blocks, v, Math.round((rocket ? 315 : 148) * (1 - d / 6)))
    }
  }
  tick(dt: number, blocks: Block[]) {
    // Heat dissipates while the sidearm is stowed or its user is driving.
    for (const { flux: cell } of this.state.players) {
      if (cell.vent) {
        cell.vent = Math.max(0, cell.vent - dt)
        cell.heat = cell.vent / flux.ventTime
      } else cell.heat = Math.max(0, cell.heat - dt * 0.28)
    }
    for (const pad of this.state.pads) pad.wait = Math.max(0, pad.wait - dt)
    for (const o of this.state.orbs) {
      if (o.kind === 'bloom' || o.kind === 'flux') {
        this.bolt(o, dt, blocks)
        continue
      }
      if (o.kind === 'rocket') this.rocket(o, dt, blocks)
      else this.bounce(o, dt, blocks)
      o.time -= dt
      if (o.time <= 0) this.burst(o, blocks)
    }
    this.state.orbs = this.state.orbs.filter((o) => o.time > 0)
    if (this.state.chomp)
      tickChomp(this.state, blocks, dt, this.shots, (pilot, origin) => {
        const shot: Shot = {
          kind: 'jelly',
          start: origin,
          end: center(pilot),
          id: -1,
          hit: pilot.id,
          ko: false,
          extra: true,
        }
        this.damage(undefined, pilot, 55, shot)
        this.shots.push(shot)
      })
  }
}
