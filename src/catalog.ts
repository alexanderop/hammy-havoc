export const maps = [
  'Skyfall Isles',
  'Ember Canyon',
  'Neon Heights',
  'Tidebreak Cove',
  'Sunspire Basin',
]
export const coast = 3
export const basin = 4
export const suits = [
  'Crab Commando',
  'Dino Dash',
  'Ninja Nibbles',
  'Bunny Blitz',
  'Shark Byte',
  'Reef Ranger',
]
export const rangerSuit = suits.indexOf('Reef Ranger')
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
  ['V', 'Change camera'],
  ['Tab', 'Scoreboard'],
  ['Esc', 'Pause / menu'],
]
export type Checkpoint = {
  mission: number
  stage: number
  kos?: number
  core?: import('./starfall.ts').Core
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
