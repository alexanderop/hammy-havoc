import { pilotCenterHeight, type Pilot } from '../arena.ts'
import { equip, type Weapon } from '../equipment.ts'

export type AlienKind = 'squeaker' | 'alpha'
export type Action =
  | 'sleep'
  | 'guard'
  | 'startle'
  | 'fight'
  | 'suppress'
  | 'throw'
  | 'taunt'
  | 'cover'
  | 'search'
  | 'charge'
  | 'flee'
  | 'cower'

type Breed = {
  name: string
  life: number
  shield: number
  weapon: Weapon
  damage: number
  melee: number
  /** From the shoulder to the muzzle at full stretch. */
  reach: number
  /** The distance it tries to fight from. */
  range: number
  /** Uses the crouched hit volume so a short alien is a short target. */
  short: boolean
}

export const breeds: Record<AlienKind, Breed> = {
  squeaker: {
    name: 'Squeaker',
    life: 40,
    shield: 0,
    weapon: 'flux',
    damage: 0.5,
    melee: 0.3,
    reach: 1.15,
    range: 9.5,
    short: true,
  },
  alpha: {
    name: 'Alpha',
    life: 120,
    shield: 110,
    weapon: 'aurora',
    damage: 0.62,
    melee: 0.7,
    reach: 1.75,
    range: 10,
    short: false,
  },
}

// Speed multipliers on top of the bot walk. Crouched movement halves the base.
const paces: Record<AlienKind, Partial<Record<Action, number>> & { walk: number }> = {
  squeaker: { walk: 1.6, guard: 0.8, flee: 2.5, cover: 2.1, cower: 1 },
  alpha: { walk: 1.15, guard: 0.45, search: 0.8, cover: 1.4, charge: 1.75 },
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
  bark: string
  barkAge: number
  /** Counts shouts so a listener can tell a repeat from a new one. */
  barks: number
}

export function enlist(p: Pilot, kind: AlienKind, squad: number, asleep: boolean, yaw: number) {
  const { name, life, shield, weapon, damage, melee, reach, short } = breeds[kind]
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
    bark: '',
    barkAge: Infinity,
    barks: 0,
  }
  p.name = name
  p.team = 1
  p.life = life
  p.shield = shield
  p.immune = 0
  p.crouched = short
  p.yaw = yaw
  p.slots = [equip(weapon), equip('pistol')]
}
