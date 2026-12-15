import * as v from 'valibot'
import { species } from './encounters.ts'
import { weapons } from './equipment.ts'
import { rides, seats, type Ride } from './vehicles.ts'
import { maxPlayers, minPlayers } from './roster.ts'
import { integer, skinIndex } from './validation.ts'

const number = v.pipe(v.number(), v.finite())
const bool = v.boolean()
const text = v.string()
const point = v.object({ x: number, y: number, z: number })
const playerId = integer(0, maxPlayers - 1)
const weapon = v.picklist(weapons)
const ride = v.custom<Ride>((kind) => typeof kind === 'string' && Object.hasOwn(rides, kind))
const bomb = v.picklist(['pop', 'jelly'])
const slot = v.object({ kind: weapon, ammo: number, reserve: number })
const swing = v.object({
  age: number,
  x: number,
  z: number,
  opponent: v.exactOptional(playerId),
  clash: v.exactOptional(bool),
})

// JSON omits undefined fields. Restore the simulation's required keys when
// decoding a room, where campaign-only species and intents never occur.
const player = v.object({
  id: playerId,
  skin: skinIndex,
  name: text,
  bot: bool,
  p: point,
  v: point,
  yaw: number,
  pitch: number,
  life: number,
  shield: number,
  sinceHit: number,
  recoverAfter: number,
  broken: number,
  team: integer(-1, 1),
  kos: number,
  warp: number,
  charge: number,
  species: v.optional(v.never(), () => undefined),
  intent: v.optional(v.never(), () => undefined),
  ride: v.pipe(v.number(), v.integer(), v.minValue(-1)),
  cockpit: bool,
  seat: v.picklist(seats),
  score: number,
  dead: number,
  immune: number,
  flux: v.object({ charge: number, heat: number, vent: number }),
  cool: number,
  triggerDown: bool,
  bufferedFire: number,
  dash: number,
  dance: v.optional(v.pipe(number, v.minValue(0)), 0),
  dashHeld: bool,
  sprint: bool,
  jumpGrace: number,
  jumpBuffer: number,
  jumpTime: number,
  fuel: number,
  jetLocked: bool,
  jet: bool,
  first: bool,
  zoom: bool,
  slots: v.strictTuple([slot, slot]),
  slot: integer(0, 1),
  reload: number,
  swapTime: number,
  meleeTime: number,
  nova: v.optional(swing, () => undefined),
  throwTime: number,
  bombs: v.object({ pop: number, jelly: number }),
  bomb,
})

const airframe = v.object({
  turn: number,
  bank: number,
  pitch: number,
  boost: number,
  clearance: number,
  rollCooldown: number,
  rollSide: number,
  rollYaw: number,
  canRoll: bool,
})
const vehicle = v.pipe(
  v.object({
    kind: ride,
    home: point,
    face: number,
    airframe: v.optional(airframe, () => undefined),
    p: point,
    yaw: number,
    v: point,
    boost: bool,
    steer: number,
    braking: bool,
    port: number,
    disabled: number,
    heat: number,
    rocketCooldown: number,
    locked: bool,
    hull: number,
    wait: number,
  }),
  v.check((item) => (item.kind === 'plane') === !!item.airframe),
)

const pad = v.object({ kind: v.union([weapon, v.literal('refill')]), p: point, wait: number })
const orb = v.object({
  id: number,
  owner: playerId,
  kind: v.picklist(['pop', 'jelly', 'rocket', 'bloom', 'flux']),
  charged: v.exactOptional(bool),
  seek: v.exactOptional(number),
  p: point,
  v: point,
  time: number,
  attached: number,
  launchRide: v.exactOptional(number),
})

export const shot = v.object({
  kind: v.union([weapon, bomb, v.literal('melee')]),
  start: point,
  end: point,
  id: number,
  hit: number,
  ko: bool,
  ...v.entriesFromList(
    ['charged', 'clash', 'crack', 'critical', 'extra', 'arc', 'strike', 'chomp'],
    v.exactOptional(bool),
  ),
  crystals: v.exactOptional(number),
  mount: v.exactOptional(ride),
  chain: v.exactOptional(number),
  plasma: v.exactOptional(v.picklist(species)),
})

const flag = v.object({
  home: point,
  p: point,
  carrier: integer(-1, maxPlayers - 1),
  dropped: number,
})
const capture = v.object({
  flags: v.strictTuple([flag, flag]),
  scores: v.strictTuple([number, number]),
  message: text,
  notice: number,
  overtime: bool,
  event: number,
})

const chomp = v.object({
  p: point,
  yaw: number,
  stride: number,
  life: number,
  wait: number,
  flash: number,
  cool: number,
  flight: number,
  mark: point,
})
const system = v.object({
  sign: number,
  timer: number,
  terminal: point,
  launch: point,
  portal: point,
  wall: v.object({
    kind: v.literal('screen'),
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
  }),
})
const wildlife = v.object({
  worm: v.object({ start: number, mark: point }),
  ape: v.object({ p: point, yaw: number, mark: point, throwAt: number }),
  king: v.object({ p: point, yaw: number, grip: number, grabAt: number, hidden: bool }),
  tractor: v.object({
    index: number,
    start: number,
    origin: point,
    end: point,
    caught: bool,
    wind: bool,
  }),
})
const passport = v.object({
  found: number,
  toast: text,
  until: number,
  color: text,
  spin: number,
  log: number,
})
const valley = v.object({
  clock: number,
  message: text,
  until: number,
  serial: number,
  herd: v.object({ start: number, side: number, chase: number }),
  wave: v.array(v.object({ p: point, hp: number, back: number, burst: number })),
  wild: wildlife,
  chompTaken: bool,
  event: v.picklist(['', 'gravity', 'meteors', 'eclipse', 'sand', 'tornado']),
  start: number,
  side: number,
  passports: v.array(passport),
  robot: point,
  supplies: v.array(v.object({ p: point, until: number })),
  broken: v.pipe(v.array(number), v.length(6)),
  vending: number,
  wreck: number,
  sky: v.strictTuple([number, number]),
})

export const snapshot = v.pipe(
  v.strictObject({
    radius: number,
    depth: number,
    time: number,
    players: v.pipe(v.array(player), v.minLength(minPlayers), v.maxLength(maxPlayers)),
    vehicles: v.array(vehicle),
    pads: v.array(pad),
    orbs: v.array(orb),
    winner: integer(-2, maxPlayers - 1),
    owner: integer(-2, maxPlayers - 1),
    feed: text,
    feedTime: number,
    ctf: v.exactOptional(capture),
    valley: v.exactOptional(valley),
    chomp: v.exactOptional(chomp),
    systems: v.exactOptional(v.strictTuple([system, system])),
  }),
  v.check((state) => {
    const count = state.players.length
    return (
      state.winner < count &&
      state.owner < count &&
      state.players.every(
        (pilot, index) =>
          pilot.id === index &&
          pilot.ride < state.vehicles.length &&
          (pilot.nova?.opponent === undefined || pilot.nova.opponent < count) &&
          pilot.team === (state.ctf ? index % 2 : -1),
      ) &&
      state.orbs.every((item) => item.owner < count) &&
      (!state.ctf || state.ctf.flags.every((item) => item.carrier < count)) &&
      (!state.valley || state.valley.passports.length === count)
    )
  }),
)
