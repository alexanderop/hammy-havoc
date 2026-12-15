import type { Core } from './starfall.ts'

export const maps = [
  'Skyfall Isles',
  'Ember Canyon',
  'Neon Heights',
  'Tidebreak Cove',
  'Sunspire Basin',
]
export const coast = 3
export const basin = 4
// Keep room snapshots compact. The low digit is the paint, the high digit the helmet.
// Append new helmets in order to preserve saved looks.
export const paints = [
  { name: 'Reef', hex: '#596d46' },
  { name: 'Coral', hex: '#cc5036' },
  { name: 'Cobalt', hex: '#446bc4' },
  { name: 'Orchid', hex: '#9467b7' },
  { name: 'Mango', hex: '#e8a223' },
  { name: 'Lime', hex: '#70a63a' },
  { name: 'Frost', hex: '#d7e8ef' },
  { name: 'Bubblegum', hex: '#e15396' },
  { name: 'Lagoon', hex: '#16b9d1' },
  { name: 'Graphite', hex: '#414854' },
]
export const helmets = ['Classic', 'Mohawk', 'Crown', 'Sprout', 'Propeller', 'Lucky Duck'] as const
export const lookCount = paints.length * helmets.length
export const rangerLook = (color: number, design: number) => design * paints.length + color
export const paintIndex = (skin: number) => skin % paints.length
export const helmetIndex = (skin: number) => Math.floor(skin / paints.length)
export const lookName = (skin: number) =>
  ['Reef Ranger', paints[paintIndex(skin)].name, helmets[helmetIndex(skin)]].join(' · ')
export const armorColor = (skin: number, team = -1) =>
  paints[team === -1 ? paintIndex(skin) : 1 + team].hex

export const difficulty = ['Easy', 'Normal', 'Hard']
export const ctfMode = 2
export const invasionMode = 3
export const modes = ['Free for All', 'Zone Control', 'Capture the Flag', 'Invasion']
export const goals = [
  'First to 10 knockouts wins.',
  'Hold the center alone for 30 seconds.',
  'Steal their flag and bring it home. First to 3.',
  'Look up! First to down six saucers wins.',
]
export const tutorial = [
  ['W A S D', 'Move'],
  ['Mouse', 'Look & aim'],
  ['Left click', 'Fire • hold for rapid fire'],
  ['Space', 'Tap to hop • hold for a jet burst'],
  ['Shift', 'Tap to dash • hold forward to sprint'],
  ['Right click / Z', 'Zoom • hold / toggle'],
  ['Q / wheel', 'Swap equipment'],
  ['E', 'Board • exit • take gear'],
  ['Q in buggy', 'Switch to an open seat'],
  ['Space in buggy', 'Handbrake • slide through turns'],
  ['WASD + mouse', 'Drive • look to steer'],
  ['Shift in vehicle', 'Boost • pauses pilot fire'],
  ['Space / C in Kestrel', 'Climb / descend'],
  ['Right click in Kestrel', 'Launch a rocket'],
  ['R', 'Reload'],
  ['G / H', 'Throw / switch grenade'],
  ['C', 'Quick melee'],
  ['B', 'Heartbeat dance • tap again to stop'],
  ['V', 'Change camera'],
  ['Tab', 'Scoreboard'],
  ['Esc', 'Pause / menu'],
]
export type Checkpoint = {
  mission: number
  stage: number
  kos?: number
  core?: Core | undefined
}
export interface Options {
  campaign?: Checkpoint
  players: number
  map: number
  mode: number
  level: number
  skin: number
  gunner?: boolean
  online: boolean
  room: string
  name: string
}
