import { countdown } from './sim/time.ts'
import type { Destruction } from './sim/destruction.ts'
import { rail } from './maps/bloomworks/definition.ts'
import { flightState, flyKestrel, flightCeiling } from './kestrel.ts'
import { crownHeight, crownState, driveCrown } from './crownwing.ts'
import { around, hasTrack } from './spatial.ts'
export { flightCeiling } from './kestrel.ts'
import { airstrips, floorHeight, turbineAngle, turbineHubOffset } from './basinLayout.ts'
import {
  add,
  aim,
  clamp,
  len,
  pt,
  stowOffhand,
  sub,
  trace,
  type Block,
  type Input,
  type Pilot,
  type Point,
  type State,
} from './arena.ts'

export const boardingRange = 3.9
export const rocketReload = 2.5
export const rides = {
  mech: { name: 'Crownwing', hull: 480, radius: 2.45, color: '#67ffdf' },
  plane: { name: 'Kestrel', hull: 190, radius: 3, color: '#62f5ff' },
  buggy: { name: 'Riptide', hull: 310, radius: 2, color: '#ffcb66' },
  skimmer: { name: 'Manta', hull: 210, radius: 1.65, color: '#d9acff' },
}
export type Ride = keyof typeof rides
export function parked(kind: Ride, home: Point, face: number) {
  return {
    kind,
    home,
    face,
    mech: kind === 'mech' ? crownState() : undefined,
    airframe: kind === 'plane' ? flightState() : undefined,
    p: { ...home },
    yaw: face,
    v: pt(),
    boost: false,
    steer: 0,
    braking: false,
    port: 1,
    disabled: 0,
    heat: 0,
    rocketCooldown: 0,
    locked: false,
    hull: rides[kind].hull,
    wait: 0,
  }
}
export type Vehicle = ReturnType<typeof parked>
export const speedOf = ({ v }: Vehicle) => Math.hypot(v.x, v.z)

export function fleet(depth: number, aircraft: boolean, mech = false) {
  const vehicles: Vehicle[] = []
  for (const sign of [1, -1]) {
    // Small duels have a sheltered off-axis spawn. In three-player arenas
    // park just beyond the cross lanes so the front wheels clear the rocks.
    const duel = depth === 30
    const z = (depth === 36 ? 30.3 : duel ? 24 : depth - 9) * sign
    const base = duel && sign < 0 ? -16 : 0
    const offset = duel ? 2.38 : -2.38 * sign
    const yaw = sign === 1 ? 0 : Math.PI
    vehicles.push(
      parked('buggy', pt(base + offset, 0, z), yaw),
      parked('skimmer', pt(base - offset, 0, z), yaw),
    )
  }
  if (aircraft)
    for (const pad of airstrips(depth)) vehicles.push(parked('plane', pt(pad.x, 0, pad.z), pad.yaw))
  if (mech)
    for (const sign of [1, -1])
      vehicles.push(
        parked('mech', pt(-19 * sign, 0, (depth - 6) * sign), sign === 1 ? 1.55 : 1.55 - Math.PI),
      )
  return vehicles
}

export const seats = ['driver', 'gunner', 'passenger'] as const
export type Seat = (typeof seats)[number]
export const seatNames = { driver: 'Driver', gunner: 'Gunner', passenger: 'Passenger' }
export function crew(state: State, index: number, seat: Seat) {
  return state.players.find((p) => p.ride === index && p.seat === seat && !p.dead)
}
// Fill driving and rear positions first. When someone leaves, Q gives
// either remaining rider priority to take the wheel.
export function openSeat(state: State, index: number) {
  if (state.vehicles[index].kind === 'buggy') return seats.find((seat) => !crew(state, index, seat))
  return crew(state, index, 'driver') ? undefined : 'driver'
}
export function boarding(p: Pilot, state: State, blocks: Block[]) {
  if (p.dead || p.ride >= 0) return
  let nearest = boardingRange,
    choice
  for (const [index, v] of state.vehicles.entries()) {
    if (v.wait) continue
    const tractor = state.valley?.wild.tractor
    if (tractor?.caught && tractor.index === index) continue
    if (
      p.team >= 0 &&
      (state.players.some((q) => q.ride === index && q.team !== p.team) ||
        ((v.kind === 'plane' || v.mech) && state.ctf?.flags.some((f) => f.carrier === p.id)))
    )
      continue
    const deck =
      v.kind === 'plane' || v.mech || hasTrack(blocks) ? v.p.y : floorHeight(blocks, p.p.x, p.p.z)
    if (Math.abs(p.p.y - deck) > 2.4) continue
    const delta = sub(v.p, p.p),
      distance = len(delta)
    if (distance >= nearest) continue
    const seat = openSeat(state, index)
    if (!seat) continue
    if (
      distance &&
      trace(add(p.p, pt(0, 1)), add(pt(), delta, 1 / distance), blocks, distance) < distance
    )
      continue
    choice = { index, seat, kind: v.kind, distance }
    nearest = distance
  }
  return choice
}

// Aircraft collide with the disk swept by the blades, independent of render timing.
const axisX = Math.sin(turbineAngle)
const axisZ = Math.cos(turbineAngle)
const bladeLength = 13
const bladeDepth = 0.6
// The blades extend well beyond the tower's footprint. Include towers whose
// rotated, offset rotor disk can reach the aircraft even from another cell.
function flightReach(radius: number) {
  return Math.hypot(bladeLength + radius, turbineHubOffset + bladeDepth + radius)
}
function rotorHalfHeight(b: Block, pos: Point, radius: number) {
  const x = pos.x - b.x,
    z = pos.z - b.z
  const depth = Math.abs(x * axisX + z * axisZ - turbineHubOffset)
  if (depth > radius + bladeDepth) return 0
  const across = Math.max(0, Math.abs(x * axisZ - z * axisX) - radius)
  return Math.sqrt(Math.max(0, bladeLength ** 2 - across ** 2))
}

// Match the pilot step limit. A car can climb the ramp but cannot cut in
// through the tall side of the ramp or pop up from the underpass.
const trackStep = 0.245
const chassisHeight = 2.35

function onTrack(b: Block, p: Point, radius: number) {
  return (
    b.kind === 'track' &&
    Math.abs(b.x - p.x) < b.w / 2 + radius &&
    Math.abs(b.z - p.z) < b.d / 2 + radius
  )
}

function followTrack(v: Vehicle, radius: number, state: State, blocks: Block[], dt: number) {
  let floor = 0
  let ceiling = Infinity
  let lip: Block | undefined
  for (const b of around(blocks, v.p, radius)) {
    if (!onTrack(b, v.p, radius)) continue
    if (b.bottom && v.p.y + chassisHeight <= b.bottom) {
      ceiling = Math.min(ceiling, b.bottom - chassisHeight)
    } else {
      floor = Math.max(floor, b.h)
      if (b.launch && onTrack(b, v.p, 0)) lip = b
    }
  }

  // A small drop is a descending stair. Larger drops preserve momentum.
  if (v.p.y - floor <= trackStep && v.v.y === 0) v.p.y = floor
  if (v.p.y > floor || v.v.y !== 0) {
    for (const other of state.vehicles) {
      if (
        v === other ||
        other.wait ||
        Math.hypot(v.p.x - other.p.x, v.p.z - other.p.z) >= radius + rides[other.kind].radius
      )
        continue
      if (v.p.y > other.p.y) floor = Math.max(floor, other.p.y + chassisHeight)
      else ceiling = Math.min(ceiling, other.p.y - chassisHeight)
    }
    v.v.y -= 27 * dt
    v.p.y = Math.max(floor, Math.min(ceiling, v.p.y + v.v.y * dt))
    if (v.p.y === floor || v.p.y === ceiling) v.v.y = 0
  }

  const launch = lip?.launch
  if (launch && v.p.y === floor && lip?.h === floor && v.v.x * launch.x + v.v.z * launch.z > 0) {
    v.v.y = launch.y
    const scale = Math.max(1, Math.hypot(v.v.x, v.v.z) / Math.hypot(launch.x, launch.z))
    v.v.x = launch.x * scale
    v.v.z = launch.z * scale
  }
}

export function clearSpot(
  pos: Point,
  state: Pick<State, 'radius' | 'depth' | 'vehicles'>,
  blocks: Block[],
  radius: number,
  except: number,
  flying = false,
  height = 2.35,
  impact?: (block: Block) => void,
) {
  return (
    Math.abs(pos.x) + radius <= state.radius &&
    Math.abs(pos.z) + radius <= state.depth &&
    !around(blocks, pos, flying ? flightReach(radius) : radius).some((b) => {
      if (!flying && b.kind === 'track') {
        return (
          onTrack(b, pos, radius) &&
          b.h > pos.y + trackStep &&
          (!b.bottom || b.bottom < pos.y + height)
        )
      }
      if (flying && b.kind === 'turbine') {
        const half = rotorHalfHeight(b, pos, radius)
        if (half && pos.y < b.h + half && pos.y + height > b.h - half) return true
      }
      const blocked =
        (flying ? b.h > pos.y && (!b.bottom || b.bottom < pos.y + height) : !b.bottom) &&
        Math.abs(pos.x - b.x) < b.w / 2 + radius &&
        Math.abs(pos.z - b.z) < b.d / 2 + radius
      if (blocked && b.breakable) impact?.(b)
      return blocked
    }) &&
    !state.vehicles.some(
      (other, i) =>
        i !== except &&
        !other.wait &&
        pos.y < other.p.y + (other.mech ? crownHeight : 2.35) &&
        other.p.y < pos.y + height &&
        Math.hypot(other.p.x - pos.x, other.p.z - pos.z) < rides[other.kind].radius + radius,
    )
  )
}
export function dismount(p: Pilot, state: State, blocks: Block[]) {
  const v = state.vehicles[p.ride]
  if (!v) return
  const side = v.kind === 'buggy' && p.seat === 'driver' ? -1 : 1
  let exit = add(v.p, pt(0, 2.4))
  for (let i = 0; i < 12; i++) {
    const candidate = add(
      v.p,
      aim(v.yaw + side * (Math.PI / 2 + (i * Math.PI) / 6), 0),
      rides[v.kind].radius + 0.78,
    )
    if (
      clearSpot(candidate, state, blocks, 0.55, -1, v.kind === 'plane' || !!v.mech) &&
      !state.players.some((q) => q !== p && !q.dead && len(sub(q.p, candidate)) < 1)
    ) {
      const floor = floorHeight(blocks, candidate.x, candidate.z)
      candidate.y =
        v.kind === 'plane' || v.mech || hasTrack(blocks) ? Math.max(floor, v.p.y) : floor
      exit = candidate
      break
    }
  }
  p.p = exit
  p.v = pt()
  p.ride = -1
  p.cockpit = false
  p.seat = 'driver'
  p.cool = 0.25
}
export function hurtVehicle(state: State, blocks: Block[], v: Vehicle, amount: number) {
  if (v.wait) return
  v.hull = Math.max(0, v.hull - amount)
  if (v.hull) return
  for (const p of state.players) if (state.vehicles[p.ride] === v) dismount(p, state, blocks)
  v.wait = 10
}
export function canShoot(p: Pilot, v: Vehicle) {
  return !v.disabled && (p.seat === 'gunner' || v.kind !== 'buggy')
}
function board(p: Pilot, index: number, seat: Seat) {
  stowOffhand(p)
  p.offhand.triggerDown = false
  p.jumpGrace = p.jumpBuffer = p.jumpTime = 0
  p.dashHeld = p.sprint = false
  p.grapple = undefined
  p.ride = index
  p.seat = seat
  p.jet = p.zoom = p.first = p.triggerDown = false
  p.flux.charge = 0
  p.nova = undefined
  p.burstLeft = p.queuedReload = 0
  p.meleeTime = p.reload = p.swapTime = p.bufferedFire = p.dash = p.immune = 0
}
function placeRider(p: Pilot, v: Vehicle) {
  p.cockpit = v.kind === 'plane' || !!v.mech
  const rear = p.seat === 'gunner'
  p.p = add(v.p, aim(v.yaw, 0), rear ? -1.07 : v.kind === 'skimmer' ? -0.26 : 0.55)
  if (v.kind === 'buggy' && !rear)
    p.p = add(p.p, aim(v.yaw + Math.PI / 2, 0), p.seat === 'driver' ? -0.44 : 0.44)
  p.p.y += v.mech ? 6.7 : rear ? 1 : 0.46
  p.v = { ...v.v }
}
export function joinHostVehicle(state: State, id: number) {
  const host = state.players[0],
    pilot = state.players[id]
  const vehicle = state.vehicles[host.ride]
  if (
    !id ||
    host.bot ||
    host.team !== pilot.team ||
    host.dead ||
    host.seat !== 'driver' ||
    pilot.ride >= 0 ||
    pilot.dead ||
    vehicle?.kind !== 'buggy' ||
    vehicle.wait
  )
    return
  const seat = openSeat(state, host.ride)
  if (!seat) return
  board(pilot, host.ride, seat)
  pilot.yaw = vehicle.yaw
  placeRider(pilot, vehicle)
}
// Resolve the short side first so players can pass between parked vehicles.
// If pinned against a wall, lift them onto the deck instead of into cover.
export function separatePilot(p: Pilot, state: State, blocks: Block[]) {
  if (state.escort && p.p.y < 1.6) {
    const cart = rail(state.escort.distance)
    const delta = sub(p.p, cart)
    const gap = Math.hypot(delta.x, delta.z)
    if (gap < 2.1) {
      const offset = gap
        ? pt(delta.x / gap, 0, delta.z / gap)
        : pt(0, 0, p.team === state.escort.attack ? 1 : -1)
      const next = add(p.p, offset, 2.1 - gap)
      if (clearSpot(next, state, blocks, 0.52, -1)) p.p = next
    }
  }
  if (state.vehicles.length === 0) return
  const track = hasTrack(blocks)
  const ground = floorHeight(blocks, p.p.x, p.p.z)
  if (!track && p.p.y >= ground + 1.55) return
  for (const [index, v] of state.vehicles.entries()) {
    const deck = (track ? v.p.y : ground) + 1.55
    if (v.wait || p.p.y >= deck) continue
    if (v.p.y - p.p.y > 2.2) continue
    const axis = aim(v.yaw, 0),
      side = aim(v.yaw + Math.PI / 2, 0),
      delta = sub(p.p, v.p)
    const forward = axis.x * delta.x + axis.z * delta.z,
      lateral = side.x * delta.x + side.z * delta.z
    const end = (v.kind === 'buggy' ? 2.31 : 1.93) - Math.abs(forward),
      edge = 1.69 - Math.abs(lateral)
    if (end <= 0 || edge <= 0) continue
    const next =
      edge < end
        ? add(p.p, side, edge * Math.sign(lateral || 1))
        : add(p.p, axis, end * Math.sign(forward || 1))
    if (clearSpot(next, state, blocks, 0.5, index)) p.p = next
    else {
      p.p.y = deck
      p.v.y = Math.max(0, p.v.y)
    }
  }
}
// Vertical takeoff with altitude hold. Releasing the controls keeps the
// aircraft steady for aiming. An empty aircraft settles onto the surface.
function driveFlight(
  v: Vehicle,
  input: Input | undefined,
  state: State,
  blocks: Block[],
  dt: number,
) {
  const radius = rides[v.kind].radius,
    height = v.mech ? crownHeight : 2.35
  let floor = floorHeight(blocks, v.p.x, v.p.z),
    roof = flightCeiling
  for (const b of around(blocks, v.p, flightReach(radius))) {
    if (b.kind === 'turbine') {
      const half = rotorHalfHeight(b, v.p, radius)
      if (half && v.p.y >= b.h) floor = Math.max(floor, b.h + half)
      else if (half) roof = Math.min(roof, b.h - half - height)
    }
    if (Math.abs(b.x - v.p.x) >= b.w / 2 + radius || Math.abs(b.z - v.p.z) >= b.d / 2 + radius)
      continue
    if (b.bottom && v.p.y < b.bottom) roof = Math.min(roof, b.bottom - height)
    else floor = Math.max(floor, b.h)
  }
  for (const other of state.vehicles) {
    if (
      other === v ||
      other.wait ||
      Math.hypot(v.p.x - other.p.x, v.p.z - other.p.z) >= radius + rides[other.kind].radius
    )
      continue
    if (v.p.y > other.p.y) floor = Math.max(floor, other.p.y + (other.mech ? crownHeight : 2.35))
    else roof = Math.min(roof, other.p.y - height)
  }
  if (v.mech) driveCrown(v, input, floor, roof, dt)
  else flyKestrel(v, input, floor, roof, dt)
}
function driveHover(v: Vehicle, input: Input | undefined, dt: number) {
  let target = pt()
  if (input) {
    const delta = input.yaw - v.yaw
    v.yaw += clamp(Math.atan2(Math.sin(delta), Math.cos(delta)), -dt * 3.6, dt * 3.6)
    const front = input.yaw
    const vector = add(
      add(pt(), aim(front, 0), input.forward),
      aim(front + Math.PI / 2, 0),
      input.right,
    )
    const speed = v.boost ? 28 : 18
    target = add(pt(), vector, speed / Math.max(1, len(vector)))
  }
  for (const axis of ['x', 'z'] as const)
    v.v[axis] += (target[axis] - v.v[axis]) * (1 - Math.exp(-dt * 5))
}

// The camera sets a heading, not a velocity. Turn the chassis first, then
// resolve rolling speed and sideways slip in its new frame of reference.
function driveRiptide(v: Vehicle, input: Input | undefined, dt: number) {
  const throttle = clamp(input?.forward ?? 0, -1, 1)
  const speed = Math.hypot(v.v.x, v.v.z)
  const reverse = throttle < 0
  const brake = !!input?.fly // Space / touch brake
  v.boost = !!input?.dash && throttle > 0.2 && !brake
  const bias = clamp(input?.right ?? 0, -1, 1) * (reverse ? -1 : 1)
  const delta = (input?.yaw ?? v.yaw) + bias * 0.95 - v.yaw
  const error = Math.atan2(Math.sin(delta), Math.cos(delta))
  const steer = clamp(error * 1.65, -1, 1)
  v.steer += (steer - v.steer) * (1 - Math.exp(-14 * dt))
  const turnRate = ((brake ? 4.3 : 3.35) * clamp(speed / 5, 0, 1)) / (1 + speed * 0.022)
  v.yaw += v.steer * turnRate * dt

  const sin = Math.sin(v.yaw),
    cos = Math.cos(v.yaw)
  const rolling = v.v.x * sin - v.v.z * cos
  const slip = v.v.x * cos + v.v.z * sin
  const target = throttle * (reverse ? 10 : v.boost ? 28 : 18) * (brake ? 0.72 : 1)
  const opposing = target * rolling < 0
  v.braking = brake || opposing
  const driveAcceleration = input ? (throttle ? 40 : 11) : 24
  const acceleration = opposing ? 55 : brake ? 34 : driveAcceleration
  const forward = rolling + clamp(target - rolling, -acceleration * dt, acceleration * dt)
  // Rear lock lets the tail swing wide. Grip returns smoothly on release.
  const sideways = slip * Math.exp(-(brake && speed > 3 ? 1.8 : 9) * dt)
  v.v.x = forward * sin + sideways * cos
  v.v.z = -forward * cos + sideways * sin
}

export function moveFleet(
  state: State,
  inputs: Input[],
  blocks: Block[],
  dt: number,
  destruction?: Destruction,
) {
  for (const p of state.players) {
    if (
      (p.bot && p.ride >= 0 && !state.ctf && state.vehicles[p.ride]?.kind !== 'skimmer') ||
      p.dead
    ) {
      if (p.ride >= 0) dismount(p, state, blocks)
      continue
    }
    const i = inputs[p.id]
    const v = state.vehicles[p.ride]
    if (v) {
      const beam = state.valley?.wild.tractor
      if (beam?.caught && beam.index === p.ride) continue
      if (i.take) {
        dismount(p, state, blocks)
        i.take = false
      } else if (i.swap && v.kind === 'buggy') {
        const seat = openSeat(state, p.ride)
        if (seat) {
          p.seat = seat
          p.cool = 0.2
        }
      }
    } else if (i.take) {
      const next = boarding(p, state, blocks)
      const pad = state.pads.some((d) => !d.wait && len(sub(d.p, p.p)) < 2.1)
      if (!next || pad || (p.bot && !state.ctf && next.kind !== 'skimmer')) continue
      board(p, next.index, next.seat)
      i.take = false
    }
  }
  state.vehicles.forEach((v, index) => {
    const spec = rides[v.kind]
    if (v.wait) {
      v.wait = countdown(v.wait, dt)
      if (!v.wait) {
        if (
          clearSpot(v.home, state, blocks, spec.radius, index) &&
          !state.players.some((p) => !p.dead && len(sub(p.p, v.home)) < spec.radius)
        )
          Object.assign(v, parked(v.kind, v.home, v.face))
        else v.wait = 1
      }
      return
    }
    const driver = crew(state, index, 'driver')
    v.disabled = countdown(v.disabled, dt)
    const input = driver && !v.disabled ? inputs[driver.id] : undefined
    const flying = v.kind === 'plane' || !!v.mech
    v.heat = Math.max(0, v.heat - (v.locked ? 0.48 : 0.22) * dt)
    if (v.heat <= 0.12) v.locked = false
    if (!v.mech && v.kind !== 'buggy') v.boost = !!input?.dash && input.forward > 0.2 && !v.locked
    if (v.airframe) {
      v.rocketCooldown = countdown(v.rocketCooldown, dt)
    }
    if (flying) driveFlight(v, input, state, blocks, dt)
    const beam = state.valley?.wild.tractor
    if (!(beam?.caught && beam.index === index)) {
      if (v.kind === 'skimmer') driveHover(v, input, dt)
      if (v.kind === 'buggy') driveRiptide(v, input, dt)
      for (const axis of ['x', 'z'] as const) {
        if (!v.v[axis]) continue
        const candidate = { ...v.p, [axis]: v.p[axis] + v.v[axis] * dt }
        if (
          clearSpot(
            candidate,
            state,
            blocks,
            spec.radius,
            index,
            flying,
            v.mech ? crownHeight : 2.35,
            driver && !flying && Math.abs(v.v[axis]) >= 12
              ? (block) => destruction?.hit(block, Math.abs(v.v[axis]) * 9, driver.id)
              : undefined,
          )
        )
          v.p = candidate
        else v.v[axis] = 0
      }
      if (!flying && hasTrack(blocks)) followTrack(v, spec.radius, state, blocks, dt)
      else {
        const ground = floorHeight(blocks, v.p.x, v.p.z)
        v.p.y = flying ? Math.max(ground, v.p.y) : ground
      }
    }
    for (const p of state.players) {
      if (p.ride !== index || p.dead) continue
      const i = inputs[p.id]
      p.yaw = i.yaw
      p.pitch = i.pitch
      placeRider(p, v)
    }
  })
}
