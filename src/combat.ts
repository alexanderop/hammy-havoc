import { countdown } from './sim/time.ts'
import { retrievable } from './sim/grapple.ts'
import { collectSupply, hitBarrier, barrierContact, nearestItem } from './sim/field.ts'
import type { Destruction } from './sim/destruction.ts'
import { absorb, capsuleHit, regroup, earn } from './escort.ts'
import { sandBlocks } from './valley.ts'
import { scatter, tossWeapon, collectDrop, settleDrops, spillWeapon } from './sim/drops.ts'
import { CombatLog } from './report.ts'
import { crownHeight, diveRadius, sweepRadius } from './crownwing.ts'
import { around } from './spatial.ts'
import { novaContact, novaReach, novaRecovery } from './novaMotion.ts'
import { rangerFit } from './rangerFit.ts'
import { saucerRay, tagSaucer } from './saucers.ts'
import { chompCenter, chompRay, hurtChomp, tickChomp, type Chomp } from './chomp.ts'
import { pass, allied } from './flags.ts'
import { type Terrain, floorHeight } from './basinLayout.ts'
import { canShoot, hurtVehicle, rocketReload, type Vehicle } from './vehicles.ts'
import { boltPace, muzzleHeight, wound } from './campaign/alien.ts'
import { soak } from './campaign/armour.ts'
import { applyHit, maxHealth, shieldLimit, zoomLock } from './vitals.ts'
import {
  aurora,
  bash,
  bloom,
  canPair,
  coolFlux,
  directDamage,
  dragon,
  dualDelay,
  flux,
  gear,
  grenade,
  equip,
  heated,
  heatsUp,
  meteor,
  thorn,
  otherBomb,
} from './equipment.ts'
import { blastPadding, coolCells, heatCell, skipMeteor } from './thermal.ts'
import {
  aim,
  handCell,
  replaceMain,
  duck,
  pilotCenterHeight,
  standingRanger,
  stowOffhand,
  swapSlots,
  pt,
  trace,
  traceImpact,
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

const scorchTicks = (time: number) => Math.ceil((time - 1e-8) / dragon.tick)
const center = (p: Pilot) => add(p.p, pt(0, pilotCenterHeight(p)))
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y + a.z * b.z
const unit = (v: Point) => add(pt(), v, 1 / (len(v) || 1))
// Starter and mounted fire spend the entire hit on even a sliver of shield.
function shieldedDamage(target: Pilot, shield: number, health: number) {
  return target.shield > 0 ? Math.min(target.shield, shield) : health
}

// The source determines falloff and which targets can be damaged. All sources
// share occlusion, team checks and the same knockout attribution.
const blastProfiles = {
  reactor: { radius: 6, pilotRange: 6, pilotMax: 90, peak: 90, falloff: 15, cover: 210, hull: 148 },
  rocket: {
    radius: 6,
    pilotRange: 6.6,
    pilotMax: 190,
    peak: 235,
    falloff: 35,
    cover: 270,
    hull: 315,
  },
  meteor: {
    radius: meteor.radius,
    pilotRange: meteor.radius,
    pilotMax: 112,
    peak: 144,
    falloff: 30,
    cover: 170,
    hull: 175,
  },
  grenade: {
    radius: 6,
    pilotRange: 5.6,
    pilotMax: 160,
    peak: 209,
    falloff: 37,
    cover: 190,
    hull: 148,
  },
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
  kind = p.slots[p.slot].kind,
  mend = false,
) {
  const tracking = (kind === 'bloom' || kind === 'flux') && p.ride < 0
  let range = 80
  if (tracking) range = (kind === 'flux' ? flux.range : bloom.range) + len(sub(source, focus))
  else if (p.ride < 0) {
    if (kind === 'shotgun') range = 13
    else if (kind === 'sniper' && blocks.basinRadius) range = 250
    else if (heatsUp(kind))
      range = heated[kind].speed * heated[kind].flight + len(sub(source, focus))
  }
  const wall = traceImpact(source, v, blocks, range)
  let distance = wall.distance
  let hit: Pilot | undefined,
    critical = false
  for (const q of players) {
    if (tracking && q.ride >= 0) continue
    const injured = mend && (q.life < maxHealth || q.shield < shieldLimit(q))
    if (
      q.id === p.id ||
      (allied(p, q) && !injured) ||
      q.dead ||
      q.immune ||
      (p.ride >= 0 && q.ride === p.ride)
    )
      continue
    const delta = sub(center(q), source),
      d = dot(delta, v)
    if (d < 0 || d > distance + 0.05) continue
    const off = sub(add(source, v, d), center(q))
    const girth = q.alien?.girth ?? 1
    const width =
      girth *
      (tracking
        ? 0.85 + d * 0.033
        : (p.ride >= 0 || kind === 'pulse') && !p.bot
          ? 0.88 + d * 0.009
          : 0.77)
    const ranger = standingRanger(q)
    // Horizontal aim assistance must not extend the hit volume above the helmet.
    const vertical = ranger ? (off.y * width) / pilotCenterHeight(q) : off.y * 0.77
    if (Math.hypot(off.x, vertical, off.z) > width || !clear(focus, center(q), blocks)) continue
    hit = q
    distance = d
    critical =
      off.y >
      (ranger
        ? (rangerFit.collar - (q.crouched ? duck : 0)) * (q.alien?.size ?? 1) - pilotCenterHeight(q)
        : 0.32)
  }
  if (chomp && !chomp.wait) {
    const near = chompRay(chomp, source, v, distance)
    if (near < distance && clear(focus, add(source, v, near), blocks))
      return { distance: near, hit: undefined, critical: false, dinosaur: true, block: undefined }
  }
  return { hit, distance, critical, dinosaur: false, block: wall.block }
}
function originFor(p: Pilot, eye: Point, focus: Point, dir: Point) {
  if (p.ride >= 0) return eye
  if (p.alien) return add(p.p, pt(0, muzzleHeight(p)))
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

export function spot(p: Pilot, state: State, blocks: Block[]) {
  const { eye, dir, focus } = camera(p, blocks)
  const { hit, distance } = cast(p, state.players, blocks, eye, focus, dir, state.chomp, 'pulse')
  if (hit && !sandBlocks(state, p.p, hit.p)) return { at: center(hit), enemy: true }
  const at = add(eye, dir, hit ? trace(eye, dir, blocks, 80) : distance)
  at.x = clamp(at.x, -state.radius, state.radius)
  at.z = clamp(at.z, -state.depth, state.depth)
  return { at, enemy: false }
}
export function scopeReading(p: Pilot, state: State, blocks: Block[]) {
  const { eye, dir, focus } = camera(p, blocks)
  const target = cast(p, state.players, blocks, eye, focus, dir, state.chomp, 'sniper')
  const range = target.distance
  return {
    range: range >= (state.valley ? 250 : 80) ? undefined : Math.round(range),
    tracked: !!(target.hit || target.dinosaur),
  }
}
export function sightTarget(
  p: Pilot,
  players: Pilot[],
  blocks: Block[],
  chomp?: Chomp,
  offhand = false,
) {
  if (p.dead) return
  const { eye, dir, focus } = camera(p, blocks)
  const kind = p.slots[offhand ? 1 - p.slot : p.slot].kind
  const target = cast(
    p,
    players,
    blocks,
    originFor(p, eye, focus, dir),
    focus,
    dir,
    chomp,
    kind,
    p.kit?.role === 'Support' && kind === 'pulse',
  )
  return target.dinosaur ? -2 : target.hit?.id
}
function inSweep(p: Pilot, q: Pilot, blocks: Block[]) {
  if (q.dead || q.immune || allied(p, q)) return false
  const from = center(p),
    end = center(q),
    offset = sub(end, from)
  return len(offset) <= 4.3 && dot(aim(p.yaw, 0), unit(offset)) >= 0.42 && clear(from, end, blocks)
}
export function underSight(p: Pilot, players: Pilot[], blocks: Block[], chomp?: Chomp) {
  if (p.dead) return false
  if (p.ride < 0 && p.slots[p.slot].kind === 'sword') {
    if (!p.slots[p.slot].ammo || p.swapTime || p.cool || p.nova) return false
    if (p.kit?.role === 'Tank')
      return (!p.kit.active || !!p.kit.ultimate) && players.some((q) => inSweep(p, q, blocks))
    return !!swingTarget(p, players, blocks, novaReach, chomp)
  }
  return sightTarget(p, players, blocks, chomp) !== undefined
}
export function nearestPad(p: Pilot, pads: Pad[]) {
  return pads.find((pad) => !pad.wait && len(sub(p.p, pad.p)) < 2.1)
}
const throwRecovery = (p: Pilot) => countdown(p.throwTime, grenade.duration - grenade.recovery)
const meleeRecovery = (p: Pilot) => countdown(p.meleeTime, bash.duration - bash.recover)

export function pairPad(p: Pilot, pads: Pad[]) {
  if (p.dual || p.dead || p.ride >= 0 || p.swapTime || throwRecovery(p) || meleeRecovery(p)) return
  const kind = p.slots[p.slot].kind
  if (!canPair(kind, kind)) return
  const pad = nearestPad(p, pads)
  return pad?.kind === kind ? pad : undefined
}

function togglePair(p: Pilot, pads: Pad[]) {
  if (p.dual) return stowOffhand(p)
  const pad = pairPad(p, pads)
  if (pad) {
    p.vacant = -1
    p.offhand.cool = 0
    p.slots[1 - p.slot] = equip(p.slots[p.slot].kind)
    p.twinCell = coolFlux()
    pad.wait = 16
  }
  p.dual = p.vacant < 0 && canPair(p.slots[0].kind, p.slots[1].kind)
}

function advanceHand(p: Pilot, i: Input, dt: number, interrupted: boolean, left: boolean) {
  const hand = left ? p.offhand : p
  const s = p.slots[left ? 1 - p.slot : p.slot]
  if (hand.reload) {
    hand.reload = countdown(hand.reload, dt)
    if (!hand.reload) {
      const n = Math.min(s.reserve, gear[s.kind].size - s.ammo)
      s.ammo += n
      s.reserve -= n
    }
  }
  // Accept a fresh tap during the final 100 ms of recovery. Releasing
  // continuous fire must never enqueue another shot.
  const held = left ? i.altFire : i.fire
  const tap = left ? i.altTap : i.fireTap
  hand.bufferedFire = countdown(hand.bufferedFire, dt)
  const tapped = tap || (held && !hand.triggerDown)
  const lock = Math.max(hand.cool, p.swapTime, hand.reload, throwRecovery(p))
  if (!p.bot && tapped && lock > 0 && !countdown(lock, 0.1)) hand.bufferedFire = 0.12
  // Keep an unspent Pip press alive while a swap or throw finishes.
  if (!held || tap) hand.triggerDown = false
  if (s.kind !== 'pistol') hand.triggerDown = held
  if (interrupted || (left && !p.dual)) hand.bufferedFire = 0
  return tapped
}
export class Combat {
  private log = new CombatLog()
  nextId = 0
  private chains = new WeakMap<Pilot, { count: number; remaining: number }>()
  constructor(
    public state: State,
    public shots: Shot[],
    public objectiveMode: boolean,
    private destruction: Destruction,
    private readonly unlimitedGrenades: boolean,
  ) {}
  damage(p: Pilot | undefined, q: Pilot, damage: number, shot: Shot) {
    if (q.dead || (p && p !== q && allied(p, q))) return
    if (this.state.escort && p && p !== q && absorb(this.state, q, shot.start, damage)) return
    if (p?.alien) damage *= shot.kind === 'melee' ? p.alien.melee : p.alien.damage
    if (q.alien) {
      damage = soak(q, shot, damage)
      if (!damage) {
        shot.hit = q.id
        return
      }
    }
    const before = q.life + q.shield
    shot.hit = q.id
    shot.crack = applyHit(q, damage)
    this.log.damage(q, p, before - q.life - q.shield)
    if (q.alien) wound(q, q.alien, shot, before - q.life - q.shield)
    if (p && p !== q && p.kit) earn(p, (before - q.life - q.shield) * 0.115)
    if (q.life > 0) return
    spillWeapon(this.state, q, unit(sub(shot.end, shot.start)), this.nextId++)
    this.knockout(q)
    shot.ko = true
    if (!p) {
      this.log.knockout(this.state, q, p, shot)
      this.state.feed = 'Major Chomp scrambled ' + q.name + '!'
      this.state.feedTime = 2.6
      return
    }
    if (p !== q) {
      // Use the simulation countdown, so pausing solo or receiving a batch of
      // online hits doesn't change the five-second window between KOs.
      const last = this.chains.get(p)
      const remaining = this.state.escort ? -this.state.escort.elapsed : this.state.time
      shot.chain = last && last.remaining - remaining <= 5 + 1e-8 ? last.count + 1 : 1
      if (!p.dead) this.chains.set(p, { count: shot.chain, remaining })
      p.kos++
      if (!this.objectiveMode) p.score++
    }
    this.log.knockout(this.state, q, p, shot)
    // Aliens settling something between themselves is not news.
    if (p.alien && q.alien) return
    this.state.feed = p === q ? q.name + ' popped!' : p.name + '  KO  ' + q.name
    this.state.feedTime = 2.6
  }
  fall(q: Pilot) {
    const p = q.pushedTime ? this.state.players[q.pushedBy] : undefined
    if (p && p !== q && !allied(p, q)) {
      const shot: Shot = {
        kind: 'melee',
        start: center(p),
        end: center(q),
        id: p.id,
        hit: q.id,
        ko: false,
      }
      this.damage(p, q, q.shield + q.life, shot)
      this.shots.push(shot)
      return
    }
    this.knockout(q)
    q.shield = q.life = 0
    this.log.knockout(this.state, q, undefined)
    this.state.feed = q.name + ' fell into the clouds'
    this.state.feedTime = 2.6
  }
  private knockout(q: Pilot) {
    stowOffhand(q)
    q.offhand.triggerDown = false
    q.flux.charge = 0
    q.grapple = undefined
    q.nova = undefined
    q.dead = this.state.escort ? regroup(this.state, q) : (this.state.rules?.respawn ?? 2.7)
    q.ride = -1
    q.cockpit = false
    q.seat = 'driver'
    q.jet = false
    this.chains.delete(q)
  }

  private take(p: Pilot, pad = nearestPad(p, this.state.pads)) {
    if (!pad) return
    if (pad.kind === 'refill') {
      p.bombs = { pop: 2, jelly: 1 }
      for (const [index, s] of p.slots.entries())
        if (index !== p.vacant) s.reserve = gear[s.kind].reserve
    } else {
      if (
        p.vacant < 0 &&
        p.slots[p.slot].kind !== pad.kind &&
        p.slots[1 - p.slot].kind === pad.kind
      )
        swapSlots(p)
      replaceMain(p, pad.kind)
    }
    pad.wait = pad.kind === 'sword' ? 25 : 16
  }
  act(p: Pilot, i: Input, dt: number, blocks: Block[]) {
    if (i.drop && !p.kit) {
      if (pass(this.state, p)) return
      if (tossWeapon(this.state, p, this.nextId++)) return
    }
    const hook = p.grapple
    if (hook && retrievable(hook.kind) && !hook.released && hook.age >= hook.flight) {
      let collected = false
      if (hook.kind === 'pad') {
        const pad = this.state.pads[hook.index]
        if (!pad.wait && !p.swapTime) {
          this.take(p, pad)
          collected = true
        }
      } else if (hook.kind === 'drop') {
        const drop = this.state.drops?.find((item) => item.id === hook.index)
        if (drop && !p.swapTime) {
          collectDrop(p, this.state, blocks, drop)
          collected = true
        }
      } else if (hook.kind === 'supply') {
        const item = this.state.supplies?.[hook.index]
        if (item && !item.wait) {
          collectSupply(p, item)
          collected = true
        }
      } else {
        const flag = this.state.ctf?.flags[hook.index]
        if (flag?.dropped) {
          flag.p = { ...p.p }
          flag.v = pt()
          flag.lock = 0
          collected = true
        }
      }
      p.grapple = { ...hook, released: hook.age, ...(collected && { collected: true }) }
    }
    if (this.state.ball?.carrier === p.id) {
      i = {
        ...i,
        fire: false,
        fireTap: false,
        altTap: false,
        altFire: false,
        grenade: false,
        zoom: false,
      }
      p.burstLeft = p.flux.charge = p.twinCell.charge = p.bufferedFire = p.offhand.bufferedFire = 0
    }
    if (!p.kit && p.vacant < 0 && !p.swapTime && i.slot1 !== i.slot2) {
      const swap = p.slot !== (i.slot1 ? 0 : 1)
      if (!swap && p.dual) stowOffhand(p)
      i = { ...i, swap }
    }
    const previousMelee = p.meleeTime
    const interrupted = i.swap || i.take || i.reload || i.melee || i.grenade
    if (p.dual && !canPair(p.slots[0].kind, p.slots[1].kind)) stowOffhand(p)
    if (interrupted || (!p.dual && p.slots[p.slot].kind !== 'flux')) p.flux.charge = 0
    if (interrupted && p.slots[1 - p.slot].kind === 'flux') handCell(p, 'flux', true).charge = 0
    for (const key of ['swapTime', 'meleeTime'] as const) {
      if (p[key]) p[key] = countdown(p[key], dt)
    }
    p.queuedReload = countdown(p.queuedReload, dt)
    if (
      i.swap ||
      i.melee ||
      (i.grenade && !p.throwTime && (this.unlimitedGrenades || p.bombs[p.bomb]))
    ) {
      p.queuedReload = 0
      if (p.burstLeft) p.cool = Math.max(p.cool, gear[p.slots[p.slot].kind].delay)
      p.burstLeft = 0
    } else if (i.reload && ((p.swapTime > 0 && !countdown(p.swapTime, 0.1)) || p.burstLeft))
      p.queuedReload = 0.16
    const tapped = advanceHand(p, i, dt, interrupted, false)
    const altTapped = advanceHand(p, i, dt, interrupted, true)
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
    if (countdown(previousMelee, contact) && !countdown(p.meleeTime, contact))
      this.slash(p, 'melee', blocks)
    if (meleeRecovery(p)) {
      p.zoom = false
      return
    }
    if (i.changeBomb) p.bomb = otherBomb(p.bomb)
    if (!p.swapTime) {
      if (i.take) {
        const pad = nearestPad(p, this.state.pads)
        if (pad) this.take(p, pad)
        else collectDrop(p, this.state, blocks)
      } else if (i.swap && p.vacant < 0) {
        swapSlots(p)
        p.swapTime = 0.23
        this.log.drew(p)
      } else if (i.dual && !i.melee && !i.grenade && !throwRecovery(p))
        togglePair(p, this.state.pads)
    }
    const s = p.slots[p.slot]
    p.zoom =
      !p.dual &&
      (!p.grapple || p.grapple.released > 0) &&
      i.zoom &&
      s.kind !== 'sword' &&
      !p.reload &&
      !p.swapTime &&
      p.sinceHit >= zoomLock
    if (i.melee && !p.meleeTime && !p.swapTime) {
      stowOffhand(p)
      p.reload = 0
      p.immune = 0
      p.zoom = false
      p.meleeTime = bash.duration
      p.cool = Math.max(bash.recover, p.cool)
    } else if (i.grenade && !p.throwTime && (this.unlimitedGrenades || p.bombs[p.bomb])) {
      stowOffhand(p)
      this.toss(p)
    } else if (!p.swapTime && !throwRecovery(p)) {
      this.trigger(p, i, dt, blocks, interrupted, tapped, false)
      if (p.dual) this.trigger(p, i, dt, blocks, interrupted, altTapped, true)
    }
  }
  private trigger(
    p: Pilot,
    i: Input,
    dt: number,
    blocks: Block[],
    interrupted: boolean,
    tapped: boolean,
    left: boolean,
  ) {
    const hand = left ? p.offhand : p
    if (hand.reload) return
    const s = p.slots[left ? 1 - p.slot : p.slot]
    if ((s.kind === 'striker' || s.kind === 'arc') && p.burstLeft && !left) {
      if (!hand.cool) this.fire(p, blocks)
      return
    }
    if (
      (i.reload || (!left && p.queuedReload) || !s.ammo) &&
      s.reserve &&
      s.ammo < gear[s.kind].size
    ) {
      hand.reload = gear[s.kind].reload
      hand.bufferedFire = 0
      if (!left) p.queuedReload = 0
      p.zoom = false
      return
    }
    if (hand.cool || !s.ammo) return
    const held = left ? i.altFire : i.fire
    if (s.kind === 'flux') {
      const cell = handCell(p, 'flux', left)
      if (interrupted || cell.vent) return
      // A short tap can arrive entirely between server ticks. Longer
      // presses spend energy only on release, so a swap cancels cleanly.
      const full = cell.charge >= 1 && s.ammo >= flux.cost
      if (held && s.ammo >= flux.cost && !(p.bot && full)) {
        cell.charge = Math.min(1, cell.charge + dt / flux.chargeTime + 1e-10)
      } else if (cell.charge || tapped || hand.bufferedFire || (p.bot && held)) {
        this.fire(p, blocks, full, left)
      }
      hand.bufferedFire = 0
      return
    }
    if (heatsUp(s.kind) && handCell(p, s.kind, left).vent) return
    const fire =
      (s.kind === 'pistol' || s.kind === 'striker' || s.kind === 'arc' || s.kind === 'thorn') &&
      !p.bot
        ? tapped
        : held || tapped
    if (fire || hand.bufferedFire) {
      hand.bufferedFire = 0
      hand.triggerDown = held
      this.fire(p, blocks, false, left)
    }
  }
  private strikeCover(shot: Shot, dir: Point, blocks: Block[], range: number) {
    const { distance, block } = traceImpact(shot.start, dir, blocks, range)
    if (distance >= range) return
    shot.end = add(shot.start, dir, distance)
    this.destruction.hit(block, shot.kind === 'sword' ? 90 : 48, shot.id)
  }
  private slash(p: Pilot, kind: 'sword' | 'melee', blocks: Block[]) {
    const from = center(p),
      dir = aim(p.yaw, p.pitch),
      sword = kind === 'sword'
    if (sword && p.kit?.role === 'Tank') {
      // The heavy swing covers a horizontal arc. One animation, one contact per opponent.
      let contacts = 0
      for (const q of this.state.players) {
        if (!inSweep(p, q, blocks)) continue
        const end = center(q)
        const hit: Shot = {
          kind,
          id: p.id,
          start: from,
          end,
          hit: -1,
          ko: false,
          extra: contacts++ > 0,
        }
        this.shots.push(hit)
        this.damage(p, q, 64, hit)
      }
      if (!contacts) {
        const swing = { kind, id: p.id, start: from, end: add(from, dir, 3), hit: -1, ko: false }
        this.strikeCover(swing, dir, blocks, 3)
        this.shots.push(swing)
      }
      return
    }
    const range = p.alien?.swing ?? 2.55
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
    if (!contact) {
      this.strikeCover(shot, dir, blocks, range)
      return
    }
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
    const offset = sub(target.p, p.p)
    const behind = dot(aim(target.yaw, 0), offset) > 0.62 * Math.hypot(offset.x, offset.z)
    this.damage(
      p,
      target,
      sword
        ? 160
        : behind
          ? target.shield + target.life
          : p.slots[p.slot].kind === 'thorn'
            ? 100
            : 78,
      shot,
    )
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
    if (radial) this.destruction.blast(from, reach, m.impact ? 260 : 155, p.id)
    else this.strikeCover(event, dir, blocks, reach)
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
    p.report.shots++
    const side = aim(p.yaw + Math.PI / 2, 0)
    ride.port *= -1
    const start = hover
      ? add(add(add(ride.p, pt(0, 1.08)), aim(ride.yaw, 0), 1.25), side, ride.port * 1.21)
      : add(add(add(focus, pt(0, 0.04)), dir, 1.95), side, ride.port * 0.61)
    const path = sub(goal, start),
      length = len(path)
    const wall = traceImpact(start, unit(path), blocks, length)
    const reach = wall.distance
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
    const shield = hitBarrier(this.state, start, shot.end, hover ? 22 : 17)
    if (shield) shot.end = shield
    else if (reach >= length - 0.01) {
      const amount = hover ? 22 : 17
      if (alien) tagSaucer(this.state, p, alien.target, amount)
      else if (hull.target) hurtVehicle(this.state, blocks, hull.target, amount)
      else if (result.dinosaur) hurtChomp(this.state, p, amount, shot)
      else if (result.hit) {
        p.report.hits++
        const shieldDamage = hover ? 15 : 9
        this.damage(p, result.hit, shieldedDamage(result.hit, shieldDamage, amount), shot)
      } else this.destruction.hit(wall.block ?? result.block, amount, p.id)
    } else this.destruction.hit(wall.block, hover ? 22 : 17, p.id)
    p.cool = hover ? 0.17 : 0.095
    ride.heat = Math.min(1, ride.heat + (hover ? 0.11 : 0.066))
    if (ride.heat >= 1) ride.locked = true
  }
  private launchRocket(p: Pilot, origin: Point, goal: Point, start: Point) {
    p.report.shots++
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
  fire(p: Pilot, blocks: Block[], charged = false, offhand = false) {
    if (offhand && !p.dual) return
    const hand = offhand ? p.offhand : p
    const s = p.slots[offhand ? 1 - p.slot : p.slot],
      kind = s.kind
    if (!s.ammo || ((kind === 'flux' || heatsUp(kind)) && handCell(p, kind, offhand).vent)) return
    p.immune = 0
    const interval = heatsUp(kind) ? heatCell(p, kind, offhand) : gear[kind].delay
    hand.cool = interval * (p.dual ? dualDelay : 1)
    if (p.kit?.role === 'Damage' && p.kit.ultimate) hand.cool *= 0.58
    if (kind === 'sword') {
      if (p.kit?.role === 'Tank') {
        p.nova = { age: 0, x: 0, z: 0 }
        p.zoom = false
        return
      }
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
      const cell = handCell(p, 'flux', offhand)
      cell.charge = 0
      cell.heat = charged ? 1 : Math.min(1, cell.heat + 0.22)
      if (cell.heat >= 1) cell.vent = flux.ventTime
    }
    const round = kind === 'striker' || kind === 'arc' ? (p.burstLeft ? 4 - p.burstLeft : 1) : 0
    if (round) {
      p.burstLeft = s.ammo > 1 ? 3 - round : 0
      if (p.burstLeft) hand.cool = kind === 'arc' ? 0.04 : 0.065
    }
    s.ammo -= charged ? flux.cost : 1
    const { eye, dir, focus } = camera(p, blocks)
    const side = aim(p.yaw + Math.PI / 2, 0),
      up = aim(p.yaw, p.pitch + Math.PI / 2)
    // Spread originates at the pilot even when the reticle is behind their shoulder.
    const source = originFor(p, eye, focus, dir)
    let start = add(add(add(focus, side, offhand ? -0.53 : 0.53), up, -0.36), dir, 0.75)
    if (p.alien) {
      // The gun is an arm's length away. Pull the shot back if that arm is over cover.
      const muzzle = add(add(source, side, 0.4), dir, p.alien.reach)
      start = clear(source, muzzle, blocks) ? muzzle : source
    }
    if (kind === 'thorn' || kind === 'bloom' || kind === 'flux' || heatsUp(kind)) {
      p.report.shots++
      const profile =
        kind === 'thorn' ? thorn : kind === 'bloom' ? bloom : kind === 'flux' ? flux : heated[kind]
      const lock = cast(p, this.state.players, blocks, source, focus, dir, this.state.chomp, kind)
      const tracking = kind === 'bloom' || charged
      const seek = tracking ? (lock.dinosaur ? -2 : lock.hit?.id) : undefined
      // Separate paired projectiles without letting either muzzle cross cover.
      const origin = p.alien
        ? start
        : p.bot
          ? source
          : p.dual && clear(focus, start, blocks)
            ? start
            : focus
      // The lobber follows the reticle, preserving intentional high arcs.
      // Straight shots converge once at launch and can be dodged in flight.
      const goal =
        lock.hit && kind !== 'meteor' && kind !== 'thorn'
          ? center(lock.hit)
          : add(source, dir, lock.distance)
      const fan = kind === 'bloom' && seek !== undefined ? (s.ammo % 2 ? 0.19 : -0.19) : 0
      const direction = unit(sub(goal, origin))
      const flight = unit(add(add(direction, side, fan), up, Math.abs(fan) * 0.45))
      const pace = p.alien ? (kind === 'meteor' ? 0.75 : boltPace) : 1
      this.state.orbs.push({
        id: this.nextId++,
        kind,
        owner: p.id,
        ...(offhand && { offhand }),
        ...(seek !== undefined && { seek }),
        p: origin,
        ...(charged && { charged }),
        v: add(pt(), flight, (charged ? flux.chargedSpeed : profile.speed) * pace),
        time: profile.flight / pace,
        attached: -1,
      })
      this.shots.push({
        kind,
        ...(offhand && { offhand }),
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
    const spread = kind === 'pistol' ? p.spread * 0.035 : 0
    if (kind === 'pistol') p.spread = Math.min(0.82, p.spread + 0.46)
    p.report.shots += count
    for (let n = 0; n < count; n++) {
      const angle = (spread ? s.ammo + p.id : n) * 2.4,
        r = spread || Math.sqrt(n / 8) * 0.178
      const v = unit(add(add(dir, side, r * Math.sin(angle)), up, r * Math.cos(angle)))
      const { distance, hit, critical, dinosaur, block } = cast(
        p,
        this.state.players,
        blocks,
        source,
        focus,
        v,
        this.state.chomp,
        kind,
        p.kit?.role === 'Support' && kind === 'pulse',
      )
      const shot: Shot = {
        kind,
        ...(offhand && { offhand }),
        id: p.id,
        start,
        end: add(source, v, distance),
        hit: -1,
        ko: false,
        ...(round && { round }),
        extra: n > 0,
      }
      this.shots.push(shot)
      const stopped = hitBarrier(this.state, focus, shot.end, profile.hull)
      if (stopped) {
        shot.end = stopped
        continue
      }
      const supply = nearestItem(
        this.state.supplies?.filter((item) => !item.wait && item.kind === 'grenade') ?? [],
        focus,
        shot.end,
        0.55,
      )
      if (supply && clear(focus, supply.p, blocks)) {
        supply.wait = 14
        shot.end = supply.p
        this.burst({ p: supply.p, kind: 'pop', owner: p.id }, blocks)
        continue
      }
      if (this.state.escort) {
        const cover = capsuleHit(this.state.escort, start, shot.end)
        if (cover) {
          shot.end = cover
          continue
        }
      }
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
      if (kind === 'arc') {
        const conductors = [
          ...(this.state.drops ?? []),
          ...this.state.pads.filter((d) => !d.wait).map((d) => ({ p: add(d.p, pt(0, 0.95)) })),
          ...(this.state.supplies ?? []).filter((d) => !d.wait),
        ]
        const item = nearestItem(conductors, focus, shot.end, 0.78)
        if (item && clear(focus, item.p, blocks)) {
          shot.end = item.p
          this.arc(p, item.p, blocks)
          continue
        }
      }
      if (!hit && !dinosaur) {
        this.destruction.hit(block, profile.hull, p.id)
        continue
      }
      if (hit && allied(p, hit)) {
        const gain = Math.min(7, maxHealth + shieldLimit(hit) - hit.life - hit.shield)
        const health = Math.min(gain, maxHealth - hit.life)
        hit.life += health
        hit.shield += gain - health
        earn(p, gain * 0.17)
        shot.mend = gain
        continue
      }
      shot.critical =
        critical &&
        (kind === 'arc' ||
          kind === 'sniper' ||
          ((kind === 'pistol' || kind === 'striker') && !hit?.shield))
      const amount = shot.critical
        ? kind === 'arc'
          ? 50
          : kind === 'sniper'
            ? 160
            : maxHealth
        : profile.pilot
      if (hit) {
        p.report.hits++
        const damage = 'shield' in profile ? shieldedDamage(hit, profile.shield, amount) : amount
        this.damage(p, hit, damage, shot)
        if (kind === 'arc') this.arc(p, shot.end, blocks, hit)
      } else hurtChomp(this.state, p, amount, shot)
    }
  }
  private arc(owner: Pilot, at: Point, blocks: Block[], direct?: Pilot) {
    for (const q of this.state.players) {
      if (q === direct || q === owner || q.immune || q.dead || allied(owner, q) || q.ride >= 0)
        continue
      const end = center(q)
      if (len(sub(at, end)) > 5.5 || !clear(at, end, blocks) || barrierContact(this.state, at, end))
        continue
      const arc: Shot = {
        kind: 'arc',
        extra: true,
        start: at,
        end,
        id: owner.id,
        hit: -1,
        ko: false,
      }
      this.damage(owner, q, 12, arc)
      this.shots.push(arc)
    }
  }
  private toss(p: Pilot) {
    const kind = p.bomb
    if (!this.unlimitedGrenades) {
      p.bombs[kind]--
      if (!p.bombs[kind]) p.bomb = otherBomb(kind)
    }
    p.throwTime = grenade.duration
    p.cool = Math.max(grenade.recovery, p.cool)
    p.immune = 0
    const v = add(pt(0, 5), aim(p.yaw, p.pitch), 16)
    this.state.orbs.push({
      id: this.nextId++,
      owner: p.id,
      p: center(p),
      v,
      time: grenade.fuse,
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
  private scorch(o: Orb, dt: number) {
    const q = this.state.players[o.attached]
    const owner = this.state.players[o.owner]
    if (q.dead || q.immune || q.ride >= 0 || allied(owner, q)) {
      o.time = 0
      return
    }
    o.p = center(q)
    const before = scorchTicks(o.time)
    o.time = countdown(o.time, dt)
    const ticks = before - scorchTicks(o.time)
    if (!ticks) return
    const shot: Shot = {
      kind: 'dragon',
      id: o.owner,
      extra: true,
      start: o.p,
      end: o.p,
      hit: q.id,
      ko: false,
    }
    this.damage(owner, q, ticks * dragon.burn, shot)
    this.shots.push(shot)
  }
  private bolt(o: Orb, dt: number, blocks: Block[]) {
    if (o.kind === 'thorn') o.v.y -= thorn.gravity * dt
    const plasma = o.kind === 'flux'
    const impact =
      o.kind === 'thorn'
        ? thorn.impact
        : o.kind === 'aurora' || o.kind === 'dragon'
          ? heated[o.kind].impact
          : plasma
            ? o.charged
              ? 52
              : 12
            : bloom.impact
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
    o.time = countdown(o.time, dt)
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
    const { distance: wall, block } = traceImpact(o.p, dir, blocks, distance, 0.035)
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
        // A flame grows wider as it travels, but never reaches through cover.
        const width = o.kind === 'dragon' ? 0.7 + (dragon.flight - o.time) * 1.65 : 0.78
        const q = players.find(
          (q) =>
            eligible(q) &&
            len(sub(center(q), o.p)) < width * (q.alien?.girth ?? 1) &&
            clear(o.p, center(q), blocks),
        )
        if (!q) return
        target = q.id
      }
    }
    const shot: Shot = {
      kind: o.kind,
      ...(o.offhand && { offhand: o.offhand }),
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
      this.destruction.hit(block, impact, o.owner)
      o.time = 0
      return
    }
    if (target >= 0) owner.report.hits++
    if (o.kind === 'thorn') {
      o.time = 0
      if (target === -2) hurtChomp(this.state, owner, impact, shot)
      else this.damage(owner, players[target], impact, shot)
      return
    }
    if (o.kind === 'aurora' || o.kind === 'dragon') {
      o.time = 0
      if (target === -2) hurtChomp(this.state, owner, impact, shot)
      else {
        const q = players[target]
        if (o.kind === 'aurora')
          this.damage(owner, q, shieldedDamage(q, aurora.shield, aurora.health), shot)
        else {
          this.damage(owner, q, dragon.impact, shot)
          if (q.dead) return
          // Refresh a single ember. A continuous stream cannot stack dozens
          // of delayed hits, and the final contributor owns the afterglow.
          const ember =
            orbs.find(
              (other) => other.kind === 'dragon' && other.attached === target && other.time > 0,
            ) ?? o
          ember.attached = target
          ember.owner = o.owner
          ember.time = dragon.scorch
          ember.p = center(q)
          ember.v = pt()
        }
      }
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
  private explosive(o: Orb, dt: number, blocks: Block[]) {
    if (o.kind === 'meteor') o.v.y -= meteor.gravity * dt
    const dir = unit(o.v),
      distance = dt * len(o.v)
    const c = this.state.chomp
    const limit = trace(o.p, dir, blocks, distance, blastPadding)
    const reach = c && !c.wait ? chompRay(c, o.p, dir, limit) : limit
    o.p = add(o.p, dir, reach)
    if (o.kind === 'meteor' && reach === limit && limit < distance && skipMeteor(o, blocks)) return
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
  ignite(at: Point, id: number, blocks: Block[]) {
    this.burst({ p: at, owner: id, kind: 'reactor' }, blocks)
  }
  private burst(
    o: { p: Point; owner: number; kind: Orb['kind'] | 'reactor'; attached?: number },
    blocks: Block[],
  ) {
    const owner = this.state.players[o.owner]
    const rocket = o.kind === 'rocket'
    const lob = o.kind === 'meteor'
    const profile =
      blastProfiles[
        o.kind === 'reactor' || o.kind === 'rocket' || o.kind === 'meteor' ? o.kind : 'grenade'
      ]
    const { radius, pilotMax: maximum } = profile
    let counted = false
    if (o.kind === 'pop' || o.kind === 'jelly')
      scatter(this.state, o.p, radius, blocks, () => this.nextId++)
    this.destruction.blast(o.p, radius, profile.cover, o.owner)
    const event: Shot = {
      kind: o.kind === 'reactor' || o.kind === 'rocket' ? 'pop' : o.kind,
      ...(lob && { extra: true }),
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
      if (d < radius && clear(o.p, body, blocks))
        hurtChomp(this.state, owner, Math.round(maximum * (1 - d / radius)), event)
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
      if (
        d > profile.pilotRange ||
        !clear(o.p, center(q), blocks) ||
        barrierContact(this.state, o.p, center(q))
      )
        continue
      const shot = { ...event, extra: true, end: center(q) }
      if (!counted && q !== owner && (lob || rocket)) {
        owner.report.hits++
        counted = true
      }
      if (o.kind === 'jelly' && o.attached === q.id) shot.stuck = true
      const falloff = profile.peak - d * profile.falloff
      this.damage(owner, q, Math.round(clamp(falloff, 1, maximum)), shot)
      if (!q.dead && q.ride < 0) {
        const away = unit(sub(center(q), o.p))
        const force = (1 - d / profile.pilotRange) * (owner === q ? 18 : 10)
        q.v.x += away.x * force
        q.v.z += away.z * force
        q.v.y = Math.min(23, Math.max(0, q.v.y) + force * (0.6 + Math.max(0, away.y) * 0.55))
        q.jumpGrace = 0
      }
      this.shots.push(shot)
    }
    for (const [index, v] of this.state.vehicles.entries()) {
      if (this.friendlyRide(owner, index)) continue
      const body = hullPoint(v, o.p),
        d = len(sub(body, o.p))
      if (d < radius && clear(o.p, body, blocks))
        hurtVehicle(this.state, blocks, v, Math.round(profile.hull * (1 - d / radius)))
    }
  }
  tick(dt: number, blocks: Block[]) {
    this.log.advance(dt)
    settleDrops(this.state, blocks, dt)
    if (this.state.walls)
      this.state.walls = this.state.walls.filter((w) => {
        w.time = countdown(w.time, dt)
        return w.time > 0 && w.life > 0
      })
    for (const supply of this.state.supplies ?? []) supply.wait = countdown(supply.wait, dt)
    // Heat dissipates while equipment is stowed or its user is driving.
    for (const p of this.state.players) coolCells(p, dt)
    for (const pad of this.state.pads) pad.wait = countdown(pad.wait, dt)
    for (const o of this.state.orbs) {
      if (o.attached === -1 && this.state.walls?.length) {
        const contact = hitBarrier(
          this.state,
          o.p,
          add(o.p, o.v, dt),
          o.kind === 'rocket' ? 150 : 24,
        )
        if (contact) {
          o.p = contact
          o.time = 0
          if (o.kind === 'pop' || o.kind === 'jelly' || o.kind === 'rocket' || o.kind === 'meteor')
            this.burst(o, blocks)
          continue
        }
      }
      if (o.kind === 'dragon' && o.attached >= 0) {
        this.scorch(o, dt)
        continue
      }
      if (
        o.kind === 'thorn' ||
        o.kind === 'bloom' ||
        o.kind === 'flux' ||
        o.kind === 'aurora' ||
        o.kind === 'dragon'
      ) {
        this.bolt(o, dt, blocks)
        continue
      }
      if (o.kind === 'rocket' || o.kind === 'meteor') this.explosive(o, dt, blocks)
      else this.bounce(o, dt, blocks)
      o.time = countdown(o.time, dt)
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
