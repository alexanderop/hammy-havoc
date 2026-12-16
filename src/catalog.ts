import { baseLooks, outfit, styles } from './wardrobe.ts'
export { lookCount } from './wardrobe.ts'
import { goal, targets, type Rules } from './customRules.ts'
export { maps, coast, basin } from './maps/registry.ts'
// Appearance IDs are persisted and sent over the wire. The first six rows
// belong to the original Ranger helmets. Each row has ten paint slots.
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
const trackerStart = 60
export const trackerLook = (color: number) => trackerStart + color
export const isTracker = (skin: number) => skin % baseLooks >= trackerStart
export const pilotName = (skin: number) =>
  outfit(skin).suit
    ? styles.suit[outfit(skin).suit]
    : isTracker(skin)
      ? 'Dusk Tracker'
      : 'Reef Ranger'
export const rangerLook = (color: number, design: number) => design * paints.length + color
export const paintIndex = (skin: number) => skin % paints.length
export const helmetIndex = (skin: number) =>
  isTracker(skin) ? 0 : Math.floor((skin % baseLooks) / paints.length)
export const lookName = (skin: number) =>
  isTracker(skin)
    ? [pilotName(skin), paints[paintIndex(skin)].name].join(' · ')
    : [pilotName(skin), paints[paintIndex(skin)].name, helmets[helmetIndex(skin)]].join(' · ')
export const armorColor = (skin: number, team = -1) =>
  paints[team === -1 ? paintIndex(skin) : 1 + team].hex

export const difficulty = ['Easy', 'Normal', 'Hard']
export {
  isTeamMode,
  escortMode,
  deathmatchMode,
  fiestaMode,
  ctfMode,
  invasionMode,
  modes,
} from './matchRules.ts'
export const goals = targets.map((_, mode) => goal(mode))
export const tutorial = [
  ['W A S D', 'Move'],
  ['Mouse', 'Look & aim'],
  ['Left click / F', 'Fire • hold for rapid fire'],
  ['X', 'Dual wield • press again to stow'],
  ['Right click / T', 'Fire second weapon while paired'],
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
  ['Space in Crownwing', 'Leap • hold to glide'],
  ['C / right click', 'Crownwing dive • hold fire to combo'],
  ['R', 'Reload'],
  ['G / H', 'Throw / switch grenade'],
  ['C', 'Quick melee'],
  ['B', 'Heartbeat dance • tap again to stop'],
  ['V', 'Change camera'],
  ['P / middle click', 'Ping an enemy or location for your team'],
  ['Tab', 'Scoreboard'],
  ['Esc', 'Pause / menu'],
]
export interface Options {
  rules?: Rules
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
