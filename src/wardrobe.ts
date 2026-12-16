import { deathmatchMode, fiestaMode } from './matchRules.ts'
import { medalIds, type Report } from './report.ts'

// These arrays are the on-wire order. Append new fields at the end. Changing an existing radix requires migration.
export const styles = {
  suit: [
    'Field armor',
    'Night Guardian',
    'Solar Champion',
    'Velocity',
    'Frost Titan',
    'Phantom',
    'Samurai',
    'Astronaut',
    'Royal Hamster',
  ],
  accent: [
    'Match suit',
    'Reef',
    'Coral',
    'Cobalt',
    'Orchid',
    'Mango',
    'Lime',
    'Frost',
    'Bubblegum',
    'Lagoon',
    'Graphite',
    'Silver',
    'Gold',
  ],
  visor: ['Amber', 'Neon blue', 'Ruby', 'Rainbow', 'Mirror', 'Golden visor'],
  finish: ['Satin', 'Matte', 'Metallic', 'Chrome', 'Carbon', 'Elite Ranger', 'Legendary gold'],
  helm: [
    'Standard',
    'Viking',
    'Cowboy',
    'Knight',
    'Ninja',
    'Space dome',
    'Commander',
    'Flaming crown',
  ],
  cape: ['Pilot default', 'None', 'Long', 'Short', 'Torn', 'Royal', 'Holographic', 'Hero cape'],
  back: ['Standard', 'Wings', 'Jet boosters', 'Trophy', 'Little pilot', 'Oxygen tanks'],
  crest: ['None', 'Skull', 'Lightning', 'Paw', 'Star', 'Initials', 'Sun'],
  fun: [
    'None',
    'Banana',
    'Cardboard robot',
    'Business suit',
    'Duck float',
    'Grandpa',
    'Angel halo',
    'Golden plunger',
  ],
  trail: ['None', 'Fire', 'Ice mist', 'Sparks', 'Paw prints', 'Confetti', 'Lightning', 'Smoke'],
  pose: ['Salute', 'Backflip', 'Hero landing', 'Cheer'],
  title: [
    'No title',
    'The Unstoppable',
    'Flag Thief',
    'Certified Menace',
    'Orbital Legend',
    'Snack Captain',
    'Moon Walker',
  ],
  card: ['Midnight', 'Sunset', 'Nebula', 'Jungle', 'Glacier', 'Inferno'],
} as const
export type Part = keyof typeof styles
export type Kit = { [P in Part]: number }
export const parts: Part[] = [
  'suit',
  'accent',
  'visor',
  'finish',
  'helm',
  'cape',
  'back',
  'crest',
  'fun',
  'trail',
  'pose',
  'title',
  'card',
]
export const baseLooks = 70
export const lookCount = baseLooks * parts.reduce((n, k) => n * styles[k].length, 1)
export function outfit(skin: number): Kit {
  let value = Math.floor(skin / baseLooks)
  function read(k: Part) {
    const radix = styles[k].length
    const index = value % radix
    value = Math.floor(value / radix)
    return index
  }
  return {
    suit: read('suit'),
    accent: read('accent'),
    visor: read('visor'),
    finish: read('finish'),
    helm: read('helm'),
    cape: read('cape'),
    back: read('back'),
    crest: read('crest'),
    fun: read('fun'),
    trail: read('trail'),
    pose: read('pose'),
    title: read('title'),
    card: read('card'),
  }
}
export function dress(skin: number, changes: Partial<Kit>) {
  const next = { ...outfit(skin), ...changes }
  const index = parts.reduceRight((n, k) => n * styles[k].length + next[k], 0)
  return index * baseLooks + (skin % baseLooks)
}
export function validLook(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value < lookCount
}
export const lenses = ['#ffaf2d', '#36e6ff', '#ff3156', '#b667ff', '#d7ecff', '#ffda30']
export const banners = ['#24639c', '#d76038', '#8944db', '#1d886d', '#329cbf', '#ba2846']
export const presets = [
  { color: 9, accent: 11, visor: 1, finish: 1, cape: 2, crest: 4, pose: 2, card: 0 },
  { color: 2, accent: 12, visor: 4, finish: 2, cape: 2, crest: 6, pose: 3, card: 1 },
  { color: 1, accent: 12, visor: 2, crest: 2, trail: 6, pose: 1, card: 5 },
  { color: 6, accent: 9, visor: 1, finish: 3, trail: 2, card: 4 },
  { color: 3, accent: 10, visor: 2, cape: 4, trail: 7, card: 2 },
  { color: 9, accent: 2, visor: 2, finish: 2, cape: 3, pose: 0, card: 5 },
  { color: 6, accent: 9, visor: 4, helm: 5, back: 5, card: 4 },
  { color: 4, accent: 12, visor: 3, cape: 5, crest: 3, pose: 3, card: 1 },
]
export function hero(index: number) {
  const { color, ...kit } = presets[index - 1]
  return dress(color, { ...kit, suit: index })
}
export const rewards = [
  { part: 'visor', index: 5, key: 'wins', target: 1, hint: 'Win your first match' },
  { part: 'finish', index: 4, key: 'kos', target: 100, hint: 'Reach 100 KOs' },
  { part: 'helm', index: 6, key: 'teams', target: 10, hint: 'Win 10 Team Deathmatches' },
  { part: 'cape', index: 7, key: 'flags', target: 10, hint: 'Capture 10 flags' },
  { part: 'trail', index: 5, key: 'fiestas', target: 1, hint: 'Win a Fiesta round' },
  { part: 'helm', index: 7, key: 'streak', target: 5, hint: 'Earn 5 KOs in one life' },
  { part: 'finish', index: 5, key: 'training', target: 12, hint: 'Finish every tutorial' },
  { part: 'finish', index: 6, key: 'wins', target: 100, hint: 'Win 100 matches' },
] as const
export type Progress = Record<(typeof rewards)[number]['key'], number>
export function advance(progress: Progress, mode: number, won: boolean, report: Report) {
  progress.teams += Number(won && mode === deathmatchMode)
  progress.fiestas += Number(won && mode === fiestaMode)
  progress.flags += report.awards[medalIds.indexOf('capture')]
  progress.streak = Math.max(progress.streak, report.best)
}
export function allowed(skin: number, progress: Progress) {
  const kit = outfit(skin)
  return rewards.every((r) => kit[r.part] !== r.index || progress[r.key] >= r.target)
}
export function surprise(progress: Progress, random = Math.random) {
  const roll = (n: number) => Math.floor(random() * n)
  let skin = roll(baseLooks)
  const kit = outfit(0)
  for (const key of parts) {
    const available = styles[key]
      .map((_, i) => i)
      .filter((i) => allowed(dress(0, { [key]: i }), progress))
    kit[key] = available[roll(available.length)]
  }
  if (roll(2)) kit.fun = 0
  if (roll(2)) kit.helm = 0
  // Avoid stacking several tall hats when shuffling.
  if (kit.helm || kit.fun || kit.suit) skin %= 10
  if (kit.suit === 6 || kit.suit === 8 || kit.fun === 1 || kit.fun === 2 || kit.fun === 7)
    kit.helm = 0
  return dress(skin, kit)
}
