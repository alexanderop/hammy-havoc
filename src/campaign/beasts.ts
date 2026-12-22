import { pt, sub, type Input, type Pilot, type Point } from '../arena.ts'
import { gear } from '../equipment.ts'
import { angle, gap, toward } from '../sim/bots/routes.ts'
import { muzzleHeight, perform, type Alien } from './alien.ts'
import { shockwave, slams } from './gestures.ts'
import type { Mind } from './minds.ts'
import type { Vehicle } from '../vehicles.ts'

/** Things an alien can do to the world besides pulling a trigger. */
export type Hands = {
  strike(p: Pilot, q: Pilot, amount: number): void
  burst(p: Pilot): void
  /** Throw someone back along the ground. */
  shove(p: Pilot, q: Pilot, speed: number, lift: number): void
  /** Damage a vehicle that ran into something solid. */
  dent(vehicle: Vehicle, amount: number): void
}
export type Turn = {
  p: Pilot
  i: Input
  alien: Alien
  mind: Mind
  player: Pilot
  dt: number
  seen: boolean
  distance: number
  squad: Pilot[]
  /** Where the rest of the squad is, or is about to be. */
  claims: Point[]
  hands: Hands
  sample: (min: number, max: number) => number
  face(yaw: number, response: number): void
  /** Walk along a route, turning to face it unless told to look elsewhere. */
  go(goal: Point, look?: boolean): void
  sightline: (from: Point, to: Point) => boolean
}
/** Fall speed of a body, in units per second squared. */
const gravity = 26.5
const chest = 1.4

// The Crusher announces everything it does and pays for every miss.
export function crusher(t: Turn) {
  const { p, i, alien, mind, player, dt, seen, distance } = t
  mind.shot -= dt
  if (alien.action === 'slam') return pound(t)
  if (alien.action === 'charge') {
    const roar = alien.held < 0.6
    const target = mind.known ?? player.p
    // It can barely steer once it is moving. Stepping aside is the whole defence.
    t.face(toward(p.p, target), roar ? 8 : 2.5)
    if (roar) return
    // Stop at arm's length. A body this wide would otherwise swallow the camera.
    const blocked = distance < 3.7 && !player.dead
    i.forward = blocked ? 0 : 1
    if (blocked) p.v.x = p.v.z = 0
    if (distance < 4.1 && !p.meleeTime) i.melee = true
    if (p.meleeTime && p.meleeTime < 0.45) {
      alien.stun = alien.enraged ? 1.3 : 1.8
      mind.rest = alien.enraged ? 2 : 4.5
    } else if (alien.held > 2.4 && Math.hypot(p.v.x, p.v.z) < 2) alien.stun = 1.2
    return
  }
  alien.heat = Math.max(0, alien.heat - dt * 2)
  if (alien.action === 'startle') return t.face(toward(p.p, player.p), 10)
  if (alien.action !== 'fight' && alien.action !== 'suppress') {
    if (mind.known) t.go(mind.known)
    else if (mind.stroll && gap(p.p, mind.stroll) > 0.8) t.go(mind.stroll)
    return
  }
  const at = mind.known ?? player.p
  t.face(toward(p.p, at), 6)
  // Lay a slow shell on the spot. It glows for most of a second first.
  const winding = mind.shot < 0.8 && !alien.enraged
  if (winding) alien.heat = Math.min(1, 1 - mind.shot / 0.8)
  else if (distance > 9 || !seen) t.go(at, false)
  // Waiting for its turn, it circles at a distance instead of crowding the player.
  else {
    i.right = mind.strafe * 0.9
    i.forward = distance < 7 ? -0.7 : 0
  }
  if (mind.shot > 0 || alien.enraged) return
  const speed = 28 * 0.75
  const reach = Math.min(0.98, (13 * gap(p.p, at)) / speed ** 2)
  const rise = Math.atan2(chest - muzzleHeight(p), Math.max(3, gap(p.p, at)))
  i.pitch = Math.asin(reach) / 2 + rise
  i.fire = Math.abs(angle(toward(p.p, at) - p.yaw)) < 0.25
  if (i.fire) mind.shot = t.sample(2.4, 3.4)
}

// Both fists overhead, then down. The wave hugs the ground, so a jump clears it.
function pound({ p, alien, mind, player, dt, distance, hands, ...t }: Turn) {
  const { blow } = slams.crusher
  alien.heat = Math.min(1, alien.held / blow)
  if (alien.held < blow - 0.25) t.face(toward(p.p, player.p), 5)
  if (alien.held < blow || alien.held - dt >= blow) return
  alien.heat = 0
  alien.stun = alien.enraged ? 0.9 : 1.3
  mind.rest = alien.enraged ? 2 : 4
  if (player.dead || distance > shockwave || player.p.y - p.p.y > 0.5) return
  hands.strike(p, player, 62)
  hands.shove(p, player, 13, 5)
}

// A short lunge behind the shield. It hurts less than it throws, and the guard
// stays open while the arm comes back.
export function bash({ p, i, alien, mind, player, dt, distance, hands, ...t }: Turn) {
  const { blow } = slams.bulwark
  const bearing = toward(p.p, player.p)
  if (alien.held < blow) return t.face(bearing, 10)
  if (alien.held - dt < blow) {
    mind.rest = 3.2
    mind.thrown = false
  }
  if (alien.held > blow + 0.16) return
  const near = distance < 1.7
  p.v.x = near ? 0 : Math.sin(p.yaw) * 10
  p.v.z = near ? 0 : -Math.cos(p.yaw) * 10
  i.forward = near ? 0 : 1
  const caught = distance < 2.5 && Math.abs(angle(bearing - p.yaw)) < 0.9
  if (mind.thrown || !caught || player.dead || Math.abs(player.p.y - p.p.y) > 1.6) return
  mind.thrown = true
  hands.strike(p, player, 60)
  hands.shove(p, player, 15, 4)
}

// One beam, one shot, one jump.
export function stalker(t: Turn, perches: readonly Point[]) {
  const { p, i, alien, mind, player, dt, seen } = t
  if (alien.action === 'aim' || alien.action === 'fight') {
    const target = { ...player.p, y: player.p.y + chest }
    if (!alien.beam) {
      // Only fold down where the scope still clears the ledge in front.
      const crouched = { ...p, crouched: true }
      mind.low = t.sightline({ ...p.p, y: p.p.y + muzzleHeight(crouched) }, target)
      alien.beam = { ...target }
    }
    const locked = alien.held > 1.12 || alien.action === 'fight'
    // The beam trails its target, then stops dead just before the shot.
    if (!locked && seen) {
      const catchUp = 1 - Math.exp(-6 * dt)
      const miss = sub(target, alien.beam)
      alien.beam = {
        x: alien.beam.x + miss.x * catchUp,
        y: alien.beam.y + miss.y * catchUp,
        z: alien.beam.z + miss.z * catchUp,
      }
    }
    alien.heat = Math.min(1, alien.held / 1.12)
    const line = sub(alien.beam, { ...p.p, y: p.p.y + muzzleHeight(p) })
    i.yaw = Math.atan2(line.x, -line.z)
    i.pitch = Math.atan2(line.y, Math.hypot(line.x, line.z))
    i.crouch = mind.low
    if (alien.action === 'fight') {
      i.fire = true
      mind.spent = true
    }
    return
  }
  alien.beam = undefined
  alien.heat = 0
  if (alien.action !== 'leap') {
    if (mind.known) t.face(toward(p.p, mind.known), 6)
    return
  }
  if (!mind.airborne) {
    mind.spent = false
    mind.rest = t.sample(1.5, 3)
    const next = choosePerch(t, perches)
    if (!next) return
    mind.spot = next
    mind.airborne = true
    if (t.distance < 5.5) perform(alien, 'flail')
    const hop = gap(next, p.p)
    const climb = next.y - p.p.y
    p.v.y = 11 + Math.min(6, hop * 0.22 + Math.max(0, climb) * 0.8)
    const fall = Math.sqrt(Math.max(0, p.v.y ** 2 - 2 * gravity * climb))
    mind.shot = hop / ((p.v.y + fall) / gravity)
  }
  const { spot } = mind
  if (!spot) return
  const heading = toward(p.p, spot)
  t.face(heading, 12)
  const home = gap(p.p, spot) < 0.5
  // Hold the launch speed. Ordinary footing would bleed it away in the air.
  p.v.x = home ? 0 : Math.sin(heading) * mind.shot
  p.v.z = home ? 0 : -Math.cos(heading) * mind.shot
  if (alien.held > 0.3 && !p.v.y && (home || alien.held > 2)) {
    mind.airborne = false
    perform(alien, 'land')
  }
}

function choosePerch(
  { p, mind, player, claims, sightline, sample }: Turn,
  perches: readonly Point[],
) {
  const threat = mind.known ?? player.p
  let best = -Infinity
  let choice: Point | undefined
  for (const perch of perches) {
    const hop = gap(perch, p.p),
      range = gap(perch, threat)
    if (hop < 3 || hop > 24 || claims.some((at) => gap(at, perch) < 2.5)) continue
    const view = sightline({ ...perch, y: perch.y + 2 }, { ...threat, y: threat.y + 2 })
    const score = (view ? 12 : 0) + Math.min(range, 24) * 0.6 - hop * 0.3 + sample(0, 4)
    if (score <= best) continue
    best = score
    choice = perch
  }
  return choice
}

// Weaving, jostling and always closing.
export function nibbler(t: Turn) {
  const { p, i, alien, mind, player, dt, squad, distance } = t
  if (alien.action === 'startle') return t.face(toward(p.p, player.p), 12)
  if (alien.action === 'leap') {
    if (alien.held <= dt * 1.5) {
      const aimAt = toward(p.p, {
        x: player.p.x + player.v.x * 0.2,
        z: player.p.z + player.v.z * 0.2,
      })
      mind.sway = pt(Math.sin(aimAt) * 12, 0, -Math.cos(aimAt) * 12)
      p.v.y = 6.5
      mind.rest = t.sample(0.9, 1.6)
    }
    p.v.x = mind.sway.x
    p.v.z = mind.sway.z
    if (!player.dead && distance < 1.35 && Math.abs(player.p.y - p.p.y) < 2.2) {
      t.hands.strike(p, player, 13)
      t.hands.strike(p, p, 999)
    }
    return
  }
  if (alien.action !== 'swarm' || !mind.known) return
  t.go(mind.known)
  // Three ways to close in: weave, bound, or swing wide and come from the side.
  const style = p.id % 3
  const far = Math.min(1, distance / 8)
  const weave =
    style === 2
      ? (p.id % 2 ? 1.1 : -1.1) * (distance > 5 ? far : 0)
      : Math.sin(alien.held * 4.5 + p.id * 2.1) * (style ? 0.25 : 0.75) * far
  if (style === 1 && !p.v.y && mind.think <= 0 && distance > 3.6) {
    p.v.y = t.sample(4.5, 6.5)
    mind.think = t.sample(0.5, 0.9)
  }
  let right = i.right + weave
  let forward = i.forward
  for (const q of squad) {
    const room = gap(p.p, q.p)
    if (q === p || q.dead || room > 1.3 || room < 0.001) continue
    const away = toward(q.p, p.p) - i.yaw
    right += Math.sin(away) * (1.3 - room)
    forward += Math.cos(away) * (1.3 - room)
  }
  i.right = right
  i.forward = forward
}

// Arms out, straight at you, through whatever is in between. Cover means nothing to it.
export function infected(t: Turn) {
  const { p, i, alien, mind, player, distance, squad } = t
  if (alien.action === 'startle') return t.face(toward(p.p, player.p), 8)
  if (alien.action !== 'swarm' || !mind.known) {
    if (mind.stroll && gap(p.p, mind.stroll) > 0.8) t.go(mind.stroll)
    return
  }
  const near = distance < 1.5
  if (near) t.face(toward(p.p, player.p), 12)
  else t.go(mind.known)
  i.melee = !player.dead && distance < 2.2 && !p.meleeTime
  // It lurches, so a careful shot is worth more than a long burst.
  i.right += near ? 0 : Math.sin(alien.held * 3.1 + p.id * 1.7) * 0.4
  for (const q of squad) {
    const room = gap(p.p, q.p)
    if (q === p || q.dead || room > 1.2 || room < 0.001) continue
    const away = toward(q.p, p.p) - i.yaw
    i.right += Math.sin(away) * (1.2 - room)
    i.forward += Math.cos(away) * (1.2 - room)
  }
}

// A Squeaker with nothing left to lose. Loud, fast and entirely avoidable.
export function martyr(t: Turn) {
  const { p, alien, player, distance } = t
  alien.heat = Math.min(1, alien.held / 4.5)
  t.go(player.p)
  if (distance < 1.9 || alien.held > 4.5) t.hands.burst(p)
}

// Taps most of the time. When the player stays put it holds the trigger instead,
// and the glow says a shield-stripping bolt is coming.
export function overcharge(t: Turn) {
  const { p, i, alien, mind, dt, seen } = t
  mind.surge -= dt
  alien.heat = p.flux.charge
  if (!seen || mind.surge > 0) return false
  i.fire = true
  // The weapon lets go by itself at full charge.
  if (p.flux.charge < 0.05 && mind.surge < -0.4) mind.surge = t.sample(7, 10)
  p.slots[p.slot].ammo = gear[p.slots[p.slot].kind].size
  return true
}
