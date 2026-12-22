import { pilotCenterHeight, type Pilot, type Point } from '../arena.ts'
import { equip, type Weapon } from '../equipment.ts'

export type AlienKind = 'squeaker' | 'alpha' | 'bulwark' | 'crusher' | 'stalker' | 'nibbler'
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
}

// Speed multipliers on top of the bot walk. Crouched movement halves the base.
const paces: Record<AlienKind, Partial<Record<Action, number>> & { walk: number }> = {
  squeaker: { walk: 1.6, guard: 0.8, flee: 2.5, cover: 2.1, cower: 1, martyr: 2.9, peek: 1.8 },
  alpha: { walk: 1.15, guard: 0.45, search: 0.8, cover: 1.4, charge: 1.75 },
  bulwark: { walk: 0.62, guard: 0.4, cover: 1.15, search: 0.75 },
  crusher: { walk: 0.55, guard: 0.35, search: 0.7, charge: 1.85 },
  stalker: { walk: 1, guard: 0.5 },
  nibbler: { walk: 0.7, swarm: 1.6 },
}
export const paceFor = (kind: AlienKind, action: Action) => paces[kind][action] ?? paces[kind].walk

/** Shots leave the outstretched gun arm, well above the middle of the body. */
export const muzzleHeight = (p: Pilot) => pilotCenterHeight(p) * 1.35

/** Plasma from an alien is slow enough to see coming and step around. */
export const boltPace = 0.6

export type Alien = {
  kind: AlienKind
  squad: number
  action: Action
  /** Seconds spent in the current action. */
  held: number
  pace: number
  life: number
  shield: number
  damage: number
  melee: number
  reach: number
  swing: number
  size: number
  girth: number
  plate: number
  plateMax: number
  /** Seconds since the carried shield last took a hit. */
  plateHit: number
  stun: number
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

export function enlist(p: Pilot, kind: AlienKind, squad: number, asleep: boolean, yaw: number) {
  const breed = breeds[kind]
  const { life, shield, damage, melee, reach, swing, size, girth, plate } = breed
  p.alien = {
    kind,
    squad,
    action: asleep ? 'sleep' : 'guard',
    held: 0,
    pace: 1,
    life,
    shield,
    damage,
    melee,
    reach,
    swing,
    size,
    girth,
    plate,
    plateMax: plate,
    plateHit: Infinity,
    stun: 0,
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
