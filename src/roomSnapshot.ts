import { dropLimit, dropLife } from './sim/drops.ts'
import { maxCover } from './maps/cover.ts'
import { roles } from './escort.ts'
import { leg } from './maps/bloomworks/definition.ts'
import * as v from 'valibot'
import { medalIds } from './report.ts'
import { canPair, gear, weapons } from './equipment.ts'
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

const cell = v.object({ charge: number, heat: number, vent: number })
const hand = { cool: number, reload: number, triggerDown: bool, bufferedFire: number }
const count = integer(0, 10_000)
const teamScore = integer(0, 100)
const classRole = v.picklist(roles)
const progress = v.pipe(number, v.minValue(0), v.maxValue(leg * 3))
const timer = v.pipe(number, v.minValue(0))
const escort = v.strictObject({
  attack: integer(0, 1),
  distance: progress,
  best: progress,
  stage: integer(0, 2),
  elapsed: timer,
  setup: timer,
  absent: timer,
  grace: timer,
  overtime: timer,
  pushing: integer(0, 4),
  contested: bool,
  first: progress,
  firstTime: timer,
  notice: timer,
  delivered: bool,
})
const energy = v.pipe(number, v.minValue(0), v.maxValue(100))
const grapple = v.optional(
  v.strictObject({
    kind: v.picklist(['surface', 'ledge', 'pilot', 'vehicle', 'pad']),
    index: count,
    at: point,
    age: timer,
    flight: timer,
    released: timer,
    collected: v.exactOptional(v.literal(true)),
  }),
  () => undefined,
)
const player = v.object({
  kit: v.exactOptional(
    v.strictObject({
      role: classRole,
      next: classRole,
      active: bool,
      energy,
      charge: energy,
      ultimate: timer,
      cooldown: timer,
      amplified: bool,
      wave: timer,
      boost: bool,
      healing: bool,
      choosing: bool,
    }),
  ),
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
  report: v.object({
    deaths: count,
    assists: count,
    dealt: number,
    taken: number,
    streak: count,
    best: count,
    shots: integer(0, 100_000),
    hits: integer(0, 100_000),
    awards: v.pipe(v.array(count), v.length(medalIds.length)),
  }),
  warp: number,
  charge: number,
  ride: v.pipe(v.number(), v.integer(), v.minValue(-1)),
  cockpit: bool,
  seat: v.picklist(seats),
  score: number,
  dead: number,
  immune: number,
  twinCell: cell,
  flux: cell,
  aurora: cell,
  meteor: cell,
  dragon: cell,
  ...hand,
  dual: bool,
  offhand: v.object(hand),
  hookCooldown: timer,
  grapple,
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
  swapTime: number,
  burstLeft: integer(0, 2),
  queuedReload: timer,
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
const mech = v.object({
  clearance: number,
  windup: number,
  diving: bool,
  landed: number,
  wings: number,
  stride: number,
  swing: number,
  combo: integer(0, 3),
  chain: number,
  contact: bool,
  impact: bool,
})
const vehicle = v.pipe(
  v.object({
    kind: ride,

    mech: v.optional(mech, () => undefined),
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
  v.check((item) => (item.kind === 'mech') === !!item.mech),
  v.check((item) => (item.kind === 'plane') === !!item.airframe),
)

const orb = v.object({
  id: number,
  owner: playerId,
  kind: v.picklist(['pop', 'jelly', 'rocket', 'bloom', 'flux', 'aurora', 'meteor', 'dragon']),
  charged: v.exactOptional(bool),
  offhand: v.exactOptional(bool),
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
    ['offhand', 'charged', 'clash', 'crack', 'critical', 'extra', 'chomp'],
    v.exactOptional(bool),
  ),
  round: v.exactOptional(integer(1, 3)),
  stuck: v.exactOptional(bool),
  crystals: v.exactOptional(number),
  mend: v.exactOptional(timer),
  mount: v.exactOptional(ride),
  chain: v.exactOptional(number),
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

const droppedWeapon = v.object({
  id: integer(0, 10_000_000),
  slot: v.pipe(
    v.object({ kind: weapon, ammo: integer(0, 64), reserve: integer(0, 128) }),
    v.check(({ kind, ammo, reserve }) => ammo <= gear[kind].size && reserve <= gear[kind].reserve),
  ),
  p: point,
  v: point,
  age: v.pipe(timer, v.maxValue(dropLife)),
})
const drops = v.pipe(
  v.array(droppedWeapon),
  v.maxLength(dropLimit),
  v.check((items) => new Set(items.map((item) => item.id)).size === items.length),
)
const integrity = v.pipe(v.array(integer(0, 100)), v.maxLength(maxCover))
export const snapshot = v.pipe(
  v.strictObject({
    radius: number,
    depth: number,
    time: number,
    players: v.pipe(v.array(player), v.minLength(minPlayers), v.maxLength(maxPlayers)),
    vehicles: v.array(vehicle),
    pads: v.array(number),
    drops: v.exactOptional(drops),
    integrity,
    orbs: v.array(orb),
    winner: integer(-2, maxPlayers - 1),
    owner: integer(-2, maxPlayers - 1),
    feed: text,
    feedTime: number,
    escort: v.exactOptional(escort),
    ctf: v.exactOptional(capture),
    teamScores: v.exactOptional(v.strictTuple([teamScore, teamScore])),
    fiesta: v.exactOptional(v.literal(true)),
    valley: v.exactOptional(valley),
    chomp: v.exactOptional(chomp),
    systems: v.exactOptional(v.array(number)),
  }),
  v.check((state) => {
    const count = state.players.length
    return (
      state.winner < count &&
      state.owner < count &&
      state.players.every(
        (pilot, index) =>
          pilot.id === index &&
          (!pilot.grapple ||
            (!state.escort &&
              pilot.grapple.released <= pilot.grapple.age &&
              pilot.grapple.index <
                {
                  surface: 1,
                  ledge: 1,
                  pilot: count,
                  vehicle: state.vehicles.length,
                  pad: state.pads.length,
                }[pilot.grapple.kind])) &&
          (!pilot.dual || (pilot.ride < 0 && canPair(pilot.slots[0].kind, pilot.slots[1].kind))) &&
          pilot.ride < state.vehicles.length &&
          (pilot.nova?.opponent === undefined || pilot.nova.opponent < count) &&
          !!pilot.kit === !!state.escort &&
          pilot.team === (state.escort || state.ctf || state.teamScores ? index % 2 : -1),
      ) &&
      state.orbs.every((item) => item.owner < count) &&
      (!state.ctf || state.ctf.flags.every((item) => item.carrier < count)) &&
      (!state.valley || state.valley.passports.length === count)
    )
  }),
)
