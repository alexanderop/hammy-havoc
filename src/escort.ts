import { countdown } from './sim/time.ts'
import {
  add,
  practiceTarget,
  len,
  sub,
  trace,
  type Block,
  type Input,
  type Pilot,
  type Point,
  type State,
} from './arena.ts'
import { leg, rail, startBay } from './maps/bloomworks/definition.ts'
import { equip, gear } from './equipment.ts'
import { maxHealth, shieldLimit } from './vitals.ts'

export const roles = ['Tank', 'Damage', 'Support'] as const
export type Role = (typeof roles)[number]
export const classKeys = ['tank', 'damage', 'support'] as const
export const specials = { Tank: 'Shockwave', Support: 'Amplify', Damage: 'Dash' }
export const ultimates = { Tank: 'Fortress', Support: 'Encore', Damage: 'Overdrive' }
export const cooldowns = { Tank: 7, Support: 10 }
export const impactRadius = 6
export const ultimateDuration = 6
export const radius = 4.6
export const auraRadius = 11
export const overtimeGrace = 3
export function kit(role: Role) {
  return {
    role,
    next: role,
    active: false,
    energy: 100,
    charge: 0,
    ultimate: 0,
    cooldown: 0,
    amplified: false,
    wave: 0,
    boost: false,
    healing: false,
    choosing: true,
  }
}
export type Kit = ReturnType<typeof kit>
export function createEscort() {
  return {
    attack: 0,
    distance: 0,
    best: 0,
    stage: 0,
    elapsed: 0,
    setup: 12,
    absent: 0,
    grace: 0,
    overtime: 0,
    pushing: 0,
    contested: false,
    first: 0,
    firstTime: 0,
    notice: 0,
    delivered: false,
  }
}
export type Escort = ReturnType<typeof createEscort>
export function equipClass(p: Pilot, role: Role) {
  const previous = p.kit
  p.kit = kit(role)
  p.slots[0] = equip(role === 'Tank' ? 'sword' : 'pulse')
  p.slot = 0
  if (previous)
    p.kit.charge = previous.role === role ? previous.charge : Math.min(25, previous.charge)
  p.shield = shieldLimit(p)
}
export function spawnEscort(p: Pilot, e: Escort, role: Role) {
  p.p = startBay(p.id, e.attack, e.stage)
  if (e.setup && p.team !== e.attack) {
    // The opening guard is already at the first bend. Reinforcements arrive from the rear.
    p.p = { x: [8, 11, 6, 13][p.id >> 1], y: 0, z: [46, 44, 44, 46][p.id >> 1] }
  }
  if (p.team === e.attack && e.distance - e.stage * leg > 27) p.p.z -= 17
  p.yaw = p.team === e.attack ? 0 : Math.PI
  if (p.team !== e.attack && e.setup) p.yaw += Math.atan2(p.p.x, 60 - p.p.z)
  equipClass(p, role)
  if (e.setup) p.kit!.charge = 0
}
function botRole(s: State, p: Pilot): Role {
  const other = s.players.filter((q) => q.team === p.team && q !== p)
  const missing = (role: Role) => !other.some((q) => q.kit?.next === role)
  if (missing('Tank')) return 'Tank'
  if (other.length >= 2 && missing('Support')) return 'Support'
  return 'Damage'
}
export function choose(s: State, p: Pilot, i: Input) {
  const k = p.kit!
  if ((!p.dead && !k.choosing) || practiceTarget(s, p)) return
  const role = p.bot ? botRole(s, p) : roles[classKeys.findIndex((key) => i[key])]
  if (!role) return
  if (p.dead) k.next = role
  else if (role !== k.role) equipClass(p, role)
}
function nearby(a: Point, b: Point, r: number) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= r
}
export function earn(p: Pilot, amount: number) {
  const k = p.kit
  if (k && !k.ultimate && !p.dead) k.charge = Math.min(100, k.charge + amount)
}

// Group teammates who fall in the first half of a wave. Keep the actual initial
// delay for the knockout animation, including a pilot joining a wave late.
export function regroup(s: State, p: Pilot) {
  const delay = s.rules?.respawn ?? 5
  const wave = s.players.find((q) => q.team === p.team && q.dead >= delay / 2 && q.kit?.wave)
  p.kit!.wave = wave?.dead ?? delay
  return p.kit!.wave
}

function clear(a: Point, b: Point, blocks: Block[]) {
  const x = b.x - a.x,
    y = b.y - a.y,
    z = b.z - a.z
  const d = Math.hypot(x, y, z)
  return d < 0.01 || trace({ ...a, y: a.y + 1 }, { x: x / d, y: y / d, z: z / d }, blocks, d) >= d
}

function shockwave(s: State, p: Pilot, blocks: Block[]) {
  for (const q of s.players) {
    if (
      q.team === p.team ||
      q.dead ||
      q.immune ||
      !nearby(q.p, p.p, impactRadius) ||
      !clear(p.p, q.p, blocks)
    )
      continue
    const yaw = Math.atan2(q.p.x - p.p.x, p.p.z - q.p.z)
    // Let normal motion resolve the launch against walls, bridges and landing pads.
    const force = q.kit?.role === 'Tank' ? 14 : 25
    q.v = { x: Math.sin(yaw) * force, y: 6, z: -Math.cos(yaw) * force }
    q.dash = 2.2
  }
}

export function abilities(s: State, inputs: Input[], dt: number, blocks: Block[]) {
  for (const p of s.players) {
    const k = p.kit!
    k.boost = k.healing = k.amplified = false
    k.cooldown = countdown(k.cooldown, dt)
    k.ultimate = countdown(k.ultimate, dt)
    if (p.dead || practiceTarget(s, p)) {
      k.active = false
      k.ultimate = 0
      continue
    }
    const i = inputs[p.id]
    i.grenade = i.changeBomb = false
    earn(p, dt * 0.9)
    if (i.ultimate && k.charge === 100) {
      k.charge = 0
      k.ultimate = ultimateDuration
      if (k.role === 'Damage') {
        p.reload = p.offhand.reload = 0
        for (const slot of p.slots) slot.ammo = gear[slot.kind].size
      }
    }
    if (
      i.dash &&
      !p.dashHeld &&
      !k.cooldown &&
      k.role !== 'Damage' &&
      !(k.role === 'Support' && k.ultimate)
    ) {
      k.cooldown = cooldowns[k.role]
      if (k.role === 'Tank') shockwave(s, p, blocks)
    }
    k.choosing =
      k.choosing &&
      p.immune > 0 &&
      !i.forward &&
      !i.right &&
      !i.fire &&
      !i.fly &&
      !i.dash &&
      !i.ability &&
      !i.ultimate
    if (k.role === 'Support') {
      if (p.bot)
        k.active = !s.players.some(
          (q) =>
            q.team === p.team &&
            !q.dead &&
            nearby(q.p, p.p, auraRadius) &&
            (q.life < maxHealth || q.shield < shieldLimit(q)),
        )
      else if (i.ability && !k.ultimate) k.active = !k.active
    }
    if (k.role === 'Tank') {
      if (k.ultimate) {
        k.active = true
        k.energy = 100
        continue
      }
      if (p.bot) {
        const danger = s.players.some(
          (q) => q.team !== p.team && !q.dead && nearby(q.p, p.p, 22) && clear(p.p, q.p, blocks),
        )
        const brawl = s.players.some((q) => q.team !== p.team && !q.dead && nearby(p.p, q.p, 3.8))
        k.active = danger && !brawl && (k.active || k.energy > 70)
      } else if (i.ability) k.active = !k.active && k.energy >= 20
      k.energy = Math.min(100, Math.max(0, k.energy + dt * (k.active ? -13 : 10)))
      if (!k.energy) k.active = false
      if (k.active) {
        p.bufferedFire = p.offhand.bufferedFire = 0
        i.fire = i.fireTap = i.altTap = i.altFire = i.melee = false
      }
    }
  }
  for (const p of s.players) {
    if (p.dead || p.kit?.role !== 'Support' || practiceTarget(s, p)) continue
    for (const q of s.players) {
      if (q.dead || q.team !== p.team || !nearby(p.p, q.p, auraRadius) || !clear(p.p, q.p, blocks))
        continue
      const k = p.kit
      if (k.active || k.ultimate) q.kit!.boost = true
      if (!k.active || k.ultimate) {
        if (q !== p && !q.kit!.healing) {
          const missing = maxHealth + shieldLimit(q) - q.shield - q.life
          earn(p, Math.min(missing, dt * 12) * 0.17)
        }
        q.kit!.healing = true
      }
      if (k.ultimate || k.cooldown > cooldowns.Support - 3) q.kit!.amplified = true
    }
  }
}
// Only the capsule projects above the deck. High ground and a side angle
// both expose opponents tucked behind the moving Sunseed.
export function capsuleHit(e: Escort, from: Point, to: Point) {
  const offset = sub(from, { ...rail(e.distance), y: 2.04 })
  const delta = sub(to, from)
  const distance = len(delta)
  if (!distance) return
  const dir = add({ x: 0, y: 0, z: 0 }, delta, 1 / distance)
  const along = -(offset.x * dir.x + offset.y * dir.y + offset.z * dir.z)
  const chord = 1.05 ** 2 - (len(offset) ** 2 - along ** 2)
  if (along <= 0 || chord < 0) return
  const entry = Math.max(0, along - Math.sqrt(chord))
  return entry < distance ? add(from, dir, entry) : undefined
}

// Intersect the incoming segment with the same forward plane drawn by the client.
export function absorb(s: State, q: Pilot, from: Point, amount: number) {
  for (const p of s.players) {
    const k = p.kit
    if (p.dead || p.team !== q.team || k?.role !== 'Tank' || !k.active) continue
    const x = Math.sin(p.yaw),
      z = -Math.cos(p.yaw)
    const plane = (pos: Point) => (pos.x - p.p.x) * x + (pos.z - p.p.z) * z - 1.25
    const a = plane(from),
      b = plane(q.p)
    if (a <= 0 || b > 0) continue
    const t = a / (a - b)
    const dx = from.x + (q.p.x - from.x) * t - p.p.x,
      dz = from.z + (q.p.z - from.z) * t - p.p.z
    const height = from.y + (q.p.y + 1 - from.y) * t - p.p.y
    if (Math.abs(dx * z - dz * x) > 2.8 || height < 0 || height > 3.4) continue
    earn(p, Math.min(amount, k.energy * 5) * 0.065)
    if (!k.ultimate) k.energy = Math.max(0, k.energy - amount / 5)
    if (!k.energy) k.active = false
    return true
  }
  return false
}
export function winningMargin(e: Escort) {
  const gap = Math.abs(e.first - e.best)
  if (gap < 1e-7) return Math.abs(e.firstTime - e.elapsed).toFixed(2) + 's'
  if (gap < 0.01) return 'less than 1 cm'
  if (gap < 1) return Math.round(gap * 100) + ' cm'
  return gap.toFixed(2) + ' m'
}
export function onPayload(p: Pilot, center: Point) {
  return !p.dead && p.p.y < 3 && Math.hypot(p.p.x - center.x, p.p.z - center.z) <= radius
}

// Returns true only on the transition to the second run.
export function updateEscort(s: State, dt: number) {
  const e = s.escort!
  if (e.delivered) {
    e.notice += dt
    if (e.notice < 2.4) return false
  } else {
    e.elapsed += dt
    e.notice = countdown(e.notice, dt)
    const center = rail(e.distance)
    const present = s.players.filter((p) => !practiceTarget(s, p) && onPayload(p, center))
    const attackers = present.filter((p) => p.team === e.attack)
    e.pushing = attackers.length
    e.contested = e.pushing > 0 && present.length > e.pushing
    for (const p of present)
      if (p.team === e.attack || e.contested) {
        p.score += dt
        earn(p, dt * 0.85)
        if (!e.contested && p.sinceHit > 1) {
          if (p.life < maxHealth) p.life = Math.min(maxHealth, p.life + dt * 8)
          else p.shield = Math.min(shieldLimit(p), p.shield + dt * 8)
        }
      }
    e.absent = e.pushing ? 0 : e.absent + dt
    const end = (s.rules?.target ?? 3) * leg
    if (e.pushing && !e.contested) {
      e.distance = Math.min(
        end,
        e.distance + dt * (2.05 + (e.pushing >= 2 ? 0.4 : 0) + (e.pushing >= 3 ? 0.2 : 0)),
      )
      e.best = Math.max(e.best, e.distance)
      if (e.distance >= end - 1e-8) {
        e.delivered = true
        e.best = e.distance = end
        e.notice = 0
        return false
      } else if (e.distance >= (e.stage + 1) * leg) {
        e.stage++
        s.time = Math.max(0, s.time) + 60
        e.notice = 3
        e.grace = e.overtime = 0
      }
    } else if (e.absent > 5) e.distance = Math.max(e.stage * leg, e.distance - dt)
    if (s.time <= 0) {
      s.time = 0
      // Long fights should reward keeping a teammate on the cart. The meter
      // starts at three seconds and drains faster after ten seconds of overtime.
      e.overtime += dt
      const drain = Math.max(1, Math.min(6, e.overtime / 10))
      e.grace = e.pushing ? overtimeGrace : countdown(e.grace, dt * drain)
    }
  }
  // Once Red delivered, the second team must equal or beat that time.
  // Check after movement so a delivery on the exact same tick can still draw.
  if (
    e.attack &&
    !e.delivered &&
    e.first === (s.rules?.target ?? 3) * leg &&
    e.elapsed >= e.firstTime - 1e-8
  ) {
    s.winner = 0
    return false
  }
  if (e.attack === 1 && e.best > e.first + 1e-8) {
    s.winner = 1
    return false
  }
  if (!e.delivered && (s.time > 0 || e.grace > 0)) return false
  if (!e.attack) {
    s.escort = { ...createEscort(), attack: 1, first: e.best, firstTime: e.elapsed, setup: 10 }
    s.time = s.rules?.seconds ?? 180
    return true
  }
  const advantage = e.delivered ? e.firstTime - e.elapsed : e.best - e.first
  s.winner = Math.abs(advantage) < 1e-7 ? -2 : advantage > 0 ? 1 : 0
  return false
}
