import { pilotCenterHeight, type Pilot, type Point, type Shot } from '../arena.ts'
import { equip, type Weapon } from '../equipment.ts'
import { gestures, type Gesture } from './gestures.ts'

export type AlienKind =
  | 'squeaker'
  | 'alpha'
  | 'bulwark'
  | 'crusher'
  | 'stalker'
  | 'nibbler'
  /** A Squeaker with something else at the controls. */
  | 'infected'
/** Everything with a spine. A Nibbler is a mouth on legs and has a rig of its own. */
export type Biped = Exclude<AlienKind, 'nibbler'>
export type Action =
  | 'sleep'
  | 'guard'
  | 'startle'
  | 'fight'
  | 'suppress'
  | 'throw'
  | 'taunt'
  | 'cover'
  | 'peek'
  | 'search'
  | 'charge'
  | 'flee'
  | 'cower'
  /** Runs at the player with a lit grenade. */
  | 'martyr'
  /** Off balance and open to attack. */
  | 'recover'
  | 'aim'
  | 'leap'
  | 'swarm'
  /** Shield bash or ground pound, with a wind-up and an opening after it. */
  | 'slam'
  /** Everything behind the shield until the shooting stops. */
  | 'brace'

/** Where a member of a called squad comes in. */
export type Entrance = {
  way: 'vent' | 'door'
  at: Point
  yaw: number
  /** Seconds after the call. Two bodies never leave the same hole at once. */
  delay: number
}
/** Built like a Squeaker, so it borrows the skeleton, the gaits and the small body. */
export const isSmall = (kind: AlienKind) => kind === 'squeaker' || kind === 'infected'
/** Side of its own on maps where the brood is wild. */
export const isBrood = (kind: AlienKind) => kind === 'nibbler' || kind === 'infected'

/** How the feet carry out an action. The brain never looks at it. */
export type Move = 'walk' | 'sidestep' | 'scoot' | 'backpedal'

type Breed = {
  name: string
  life: number
  shield: number
  /** Strength of a carried shield. It only covers the front. */
  plate: number
  weapon: Weapon
  damage: number
  melee: number
  /** From the shoulder to the muzzle at full stretch. */
  reach: number
  /** How far a melee swing carries. */
  swing: number
  /** The distance it tries to fight from. */
  range: number
  /** Top turning speed in radians per second. Slow turners can be flanked. */
  turn: number
  /** Height and width of the hit volume, relative to a pilot. */
  size: number
  girth: number
  /** Uses the crouched hit volume so a short alien is a short target. */
  short: boolean
  armed: boolean
}
const trooper = {
  shield: 0,
  plate: 0,
  swing: 2.55,
  size: 1,
  girth: 1,
  short: false,
  armed: true,
}

export const breeds: Record<AlienKind, Breed> = {
  squeaker: {
    ...trooper,
    name: 'Squeaker',
    life: 40,
    weapon: 'flux',
    damage: 0.5,
    melee: 0.3,
    reach: 1.15,
    range: 9.5,
    turn: 4.2,
    short: true,
  },
  alpha: {
    ...trooper,
    name: 'Alpha',
    life: 120,
    shield: 110,
    weapon: 'aurora',
    damage: 0.62,
    melee: 0.7,
    reach: 1.75,
    range: 10,
    turn: 5.5,
  },
  bulwark: {
    ...trooper,
    name: 'Bulwark',
    life: 80,
    plate: 150,
    weapon: 'flux',
    damage: 0.55,
    melee: 0.5,
    reach: 1.35,
    range: 8.5,
    turn: 2.2,
    size: 0.95,
  },
  crusher: {
    ...trooper,
    name: 'Crusher',
    life: 280,
    weapon: 'meteor',
    damage: 0.55,
    melee: 0.85,
    reach: 2,
    swing: 4.2,
    range: 14,
    turn: 1.9,
    size: 1.3,
    girth: 1.7,
  },
  stalker: {
    ...trooper,
    name: 'Stalker',
    life: 75,
    weapon: 'sniper',
    damage: 0.62,
    melee: 0.4,
    reach: 1.9,
    range: 24,
    turn: 5,
    size: 1.08,
    girth: 0.75,
  },
  nibbler: {
    ...trooper,
    name: 'Nibbler',
    life: 6,
    weapon: 'pulse',
    damage: 1,
    melee: 1,
    reach: 0.5,
    range: 1,
    turn: 9,
    size: 0.36,
    girth: 0.9,
    armed: false,
  },
  infected: {
    ...trooper,
    name: 'Infected',
    life: 55,
    weapon: 'pulse',
    damage: 1,
    melee: 0.32,
    reach: 0.8,
    swing: 2.3,
    range: 1,
    turn: 5,
    short: true,
    armed: false,
  },
}

// Speed multipliers on top of the bot walk. Crouched movement halves the base.
const paces: Record<AlienKind, Partial<Record<Action, number>> & { walk: number }> = {
  squeaker: { walk: 1.6, guard: 0.8, flee: 2.5, cover: 2.1, cower: 1, martyr: 2.9, peek: 1.8 },
  alpha: { walk: 1.15, guard: 0.45, search: 0.8, cover: 1.4, charge: 1.75 },
  bulwark: { walk: 0.62, guard: 0.4, cover: 1.15, search: 0.75 },
  crusher: { walk: 0.55, guard: 0.35, search: 0.7, charge: 1.85 },
  stalker: { walk: 1, guard: 0.5 },
  nibbler: { walk: 0.7, swarm: 1.6 },
  infected: { walk: 0.55, guard: 0.35, search: 1, swarm: 2.45 },
}
export const paceFor = (kind: AlienKind, action: Action) => paces[kind][action] ?? paces[kind].walk

/** Half the angle an alien can see, either side of straight ahead. */
export const halfView = 1.25

/** Shots leave the outstretched gun arm, well above the middle of the body. */
export const muzzleHeight = (p: Pilot) => pilotCenterHeight(p) * 1.35

/** Plasma from an alien is slow enough to see coming and step around. */
export const boltPace = 0.6

type Wound = {
  /** The way the hit travelled, flat and of unit length. */
  x: number
  z: number
  /** Share of a full life bar removed. */
  force: number
  count: number
}
export type Alien = {
  kind: AlienKind
  squad: number
  action: Action
  /** Seconds spent in the current action. */
  held: number
  move: Move
  /** A one-off performance on top of the action, such as a roar or a stumble. */
  gesture: Gesture | undefined
  gestureAge: number
  /** Seconds until another hit can knock a big body off balance. */
  poise: number
  /** What the head is pointed at. */
  gaze: Point | undefined
  /** The position it is heading for. Only the debug overlay reads it. */
  goal: Point | undefined
  wound: Wound
  pace: number
  life: number
  shield: number
  damage: number
  melee: number
  reach: number
  swing: number
  size: number
  girth: number
  /** How much bigger it is drawn than the rest of its kind. */
  scale: number
  /** Fights in phases, under its own name. */
  boss: boolean
  plate: number
  plateMax: number
  /** Seconds since the carried shield last took a hit. */
  plateHit: number
  stun: number
  /** Not part of the fight yet. It arrives when the mission calls for it. */
  waiting: boolean
  /** Seconds until it comes in, once its squad has been called. */
  due: number
  /** How it came in, and how long ago. */
  way: Entrance['way'] | 'sky'
  since: number
  /** Never fights. It only hides. */
  meek: boolean
  /** What it takes to destroy this body. Above zero a Nibbler can still get it up. */
  husk: number
  /** Destroyed for good. */
  buried: boolean
  /** Charge building in a weapon, 0 to 1. Every big attack is announced. */
  heat: number
  /** Where a sniper's beam currently rests. */
  beam: Point | undefined
  enraged: boolean
  /** For the thought display in the proving grounds. */
  role: string
  bark: string
  barkAge: number
  /** Counts shouts so a listener can tell a repeat from a new one. */
  barks: number
}

export function perform(alien: Alien, gesture: Gesture) {
  alien.gesture = gesture
  alien.gestureAge = 0
}
/** The feet stay put while the whole body is busy. */
export const rooted = ({ gesture, gestureAge }: Alien) =>
  !!gesture && gestures[gesture].rooted > gestureAge

export function advanceGesture(alien: Alien, dt: number) {
  alien.poise = Math.max(0, alien.poise - dt)
  if (!alien.gesture) return
  alien.gestureAge += dt
  if (alien.gestureAge >= gestures[alien.gesture].time) alien.gesture = undefined
}

// A heavy hit interrupts. A broken shield always does, so the player sees it land.
const heavy = 0.3
// The Crusher's back takes double damage, so only a shot there gets this far.
const solid = { bulwark: 0.3, crusher: 0.12, stalker: 0.25 }
export function wound(p: Pilot, alien: Alien, shot: Shot, dealt: number) {
  const x = shot.end.x - shot.start.x,
    z = shot.end.z - shot.start.z
  const length = Math.hypot(x, z)
  const vague = length < 0.01
  const { count } = alien.wound
  alien.wound = {
    x: vague ? -Math.sin(p.yaw) : x / length,
    z: vague ? Math.cos(p.yaw) : z / length,
    force: dealt / alien.life,
    count: count + 1,
  }
  if (!p.life || alien.kind === 'nibbler') return
  if (shot.crack && alien.kind === 'alpha') return perform(alien, 'stun')
  if (p.shield || rooted(alien)) return
  const { kind, action, gesture } = alien
  // It feels nothing. Only the legs give way for a moment.
  if (kind === 'infected' && gesture !== undefined) return
  if (kind === 'squeaker' || kind === 'alpha' || kind === 'infected') {
    if (dealt > alien.life * heavy) perform(alien, 'stagger')
    return
  }
  // Nothing stops a big body twice in a row, or once it has committed.
  const committed = action === 'charge' || action === 'slam' || action === 'leap'
  if (alien.poise || committed || dealt < alien.life * solid[kind]) return
  alien.poise = 3.5
  perform(alien, 'stagger')
}

export function enlist(p: Pilot, kind: AlienKind, squad: number, asleep: boolean, yaw: number) {
  const breed = breeds[kind]
  const { life, shield, damage, melee, reach, swing, size, girth, plate } = breed
  p.alien = {
    kind,
    squad,
    action: asleep ? 'sleep' : 'guard',
    held: 0,
    move: 'walk',
    gesture: undefined,
    gestureAge: 0,
    poise: 0,
    gaze: undefined,
    goal: undefined,
    wound: { x: 0, z: 1, force: 0, count: 0 },
    pace: 1,
    life,
    shield,
    damage,
    melee,
    reach,
    swing,
    size,
    girth,
    scale: 1,
    boss: false,
    plate,
    plateMax: plate,
    plateHit: Infinity,
    stun: 0,
    waiting: false,
    due: Infinity,
    way: 'sky',
    since: Infinity,
    meek: false,
    husk: 0,
    buried: false,
    heat: 0,
    beam: undefined,
    enraged: false,
    role: '',
    bark: '',
    barkAge: Infinity,
    barks: 0,
  }
  p.name = breed.name
  p.team = 1
  p.life = life
  p.shield = shield
  p.immune = 0
  p.crouched = breed.short
  p.yaw = yaw
  const gun = equip(breed.weapon)
  p.slots = breed.armed
    ? [gun, equip('pistol')]
    : [
        { ...gun, ammo: 0, reserve: 0 },
        { ...gun, ammo: 0, reserve: 0 },
      ]
}

export type Boss = {
  name: string
  /** Multiplies life and shield. */
  tough: number
  /** Multiplies its size. */
  scale: number
}
/** Turns a fresh recruit into the one everybody remembers. */
export function promote(p: Pilot, { name, tough, scale }: Boss) {
  const { alien } = p
  if (!alien) return
  p.name = name
  p.life = alien.life *= tough
  p.shield = alien.shield *= tough
  alien.boss = true
  alien.scale = scale
  for (const key of ['size', 'girth', 'reach', 'swing'] as const) alien[key] *= scale
}
