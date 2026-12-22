import type { Action, AlienKind, Move } from '../alien'
import { breeds, paceFor } from '../alien'
import type { Gesture } from '../gestures'

/** One beat of a choreographed performance. */
export type Beat = {
  time: number
  action: Action
  move?: Move
  gesture?: Gesture
  /** Units per second, and where the feet go relative to the gun. */
  speed?: number
  heading?: number
  /** Radians per second. */
  turn?: number
  low?: boolean
  dive?: number
  fire?: boolean
  swipe?: boolean
  heat?: number
  leap?: boolean
  /** Same action as the beat before, still in one motion. */
  carry?: boolean
  stun?: boolean
  /** Alive again, right where it fell. */
  revive?: boolean
  /** Hit from this side, relative to the way it faces. */
  hit?: { from: number; force: number; fatal?: boolean; crack?: boolean }
}
export type Routine = { name: string; note: string; kind: AlienKind; beats: Beat[] }

const right = Math.PI / 2
/** Units per second for an action, the way the simulation works it out. */
export const speedOf = (kind: AlienKind, action: Action) =>
  5.8 * paceFor(kind, action) * (breeds[kind].short ? 0.5 : 1)
const small = (action: Action) => speedOf('squeaker', action)
const tall = (action: Action) => speedOf('alpha', action)

// The showcase plays every routine at once. Each one isolates a pattern the
// brain can choose, with the change into and out of it.
export const routines: Routine[] = [
  {
    kind: 'squeaker',
    name: 'Off duty',
    note: 'Waddles its beat, scratches, peers about and fiddles with the pistol',
    beats: [
      { time: 2, action: 'guard', speed: small('guard') },
      { time: 0.6, action: 'guard', turn: 2.6 },
      { time: 2, action: 'guard', gesture: 'scratch' },
      { time: 0.6, action: 'guard', turn: 2.6 },
      { time: 2, action: 'guard', speed: small('guard') },
      { time: 2.4, action: 'guard', gesture: 'peer' },
      { time: 1.8, action: 'guard', gesture: 'fumble' },
    ],
  },
  {
    kind: 'squeaker',
    name: 'Rude awakening',
    note: 'Naps, bolts upright, then points you out to the others',
    beats: [
      { time: 2.4, action: 'sleep' },
      { time: 0.9, action: 'startle', gesture: 'wake' },
      { time: 0.9, action: 'startle', gesture: 'alarm' },
      { time: 1.1, action: 'fight', gesture: 'point' },
      { time: 1, action: 'fight' },
    ],
  },
  {
    kind: 'squeaker',
    name: 'Scoot and shoot',
    note: 'Two-footed side hops, then plants to fire',
    beats: [
      { time: 0.75, action: 'fight', move: 'scoot', speed: small('fight') * 1.2, heading: right },
      { time: 1.2, action: 'fight', fire: true },
      { time: 0.75, action: 'fight', move: 'scoot', speed: small('fight') * 1.2, heading: -right },
      { time: 1.2, action: 'fight', fire: true },
    ],
  },
  {
    kind: 'squeaker',
    name: 'Peekaboo',
    note: 'Ducks behind cover, pops up for a shot, ducks again',
    beats: [
      { time: 1, action: 'cover' },
      { time: 1, action: 'peek', fire: true },
      { time: 0.8, action: 'cover' },
      { time: 1.1, action: 'peek', fire: true },
    ],
  },
  {
    kind: 'squeaker',
    name: 'Boss down',
    note: 'Arms up, zigzags, trips over its own feet and carries on',
    beats: [
      { time: 0.8, action: 'flee', gesture: 'alarm' },
      { time: 1.3, action: 'flee', speed: small('flee'), turn: 1.2 },
      { time: 1.35, action: 'flee', gesture: 'stumble', speed: 1.4 },
      { time: 1.3, action: 'flee', speed: small('flee'), turn: -1.2 },
      { time: 2.2, action: 'cower' },
      { time: 1.2, action: 'flee', speed: small('flee'), turn: 2.62 },
    ],
  },
  {
    kind: 'squeaker',
    name: 'Shot',
    note: 'Flinches from the side it was hit on. A heavy hit throws it',
    beats: [
      { time: 1, action: 'fight' },
      { time: 0.9, action: 'fight', hit: { from: right, force: 0.2 } },
      { time: 0.9, action: 'fight', hit: { from: 0, force: 0.4 }, gesture: 'stagger' },
      { time: 2.4, action: 'fight', hit: { from: 0.4, force: 1.3, fatal: true } },
    ],
  },
  {
    kind: 'squeaker',
    name: 'Victory',
    note: 'Celebrates when you go down',
    beats: [
      { time: 2.2, action: 'guard', gesture: 'cheer' },
      { time: 0.8, action: 'guard' },
    ],
  },
  {
    kind: 'alpha',
    name: 'On watch',
    note: 'Prowls tall, scents the air and rolls its shoulders',
    beats: [
      { time: 2.6, action: 'guard', speed: tall('guard') },
      { time: 2.5, action: 'guard', gesture: 'sniff' },
      { time: 1.1, action: 'guard', turn: 1.45 },
      { time: 2.6, action: 'guard', speed: tall('guard') },
      { time: 2.1, action: 'guard', gesture: 'flex' },
      { time: 1.1, action: 'guard', turn: 1.45 },
    ],
  },
  {
    kind: 'alpha',
    name: 'Challenge',
    note: 'Coils, roars, folds into a fighting crouch and sends the pack',
    beats: [
      { time: 1, action: 'guard' },
      { time: 1.4, action: 'startle', gesture: 'roar' },
      { time: 0.6, action: 'fight' },
      { time: 1.2, action: 'fight', gesture: 'order' },
      { time: 1, action: 'fight', low: true, fire: true },
    ],
  },
  {
    kind: 'alpha',
    name: 'Firefight',
    note: 'Sidesteps low, plants, fires a burst and gives ground if you crowd it',
    beats: [
      { time: 1.1, action: 'fight', move: 'sidestep', speed: tall('fight') * 0.75, heading: right },
      { time: 1, action: 'fight', low: true, fire: true },
      {
        time: 1.1,
        action: 'fight',
        move: 'sidestep',
        speed: tall('fight') * 0.75,
        heading: -right,
      },
      { time: 0.9, action: 'fight', speed: tall('fight') * 0.7, fire: true },
      {
        time: 0.9,
        action: 'fight',
        move: 'backpedal',
        speed: tall('fight') * 0.65,
        heading: Math.PI,
        fire: true,
      },
    ],
  },
  {
    kind: 'alpha',
    name: 'Evade',
    note: 'Dives over its shoulder and comes up shooting',
    beats: [
      { time: 0.9, action: 'fight', low: true },
      { time: 1.1, action: 'fight', dive: right },
      { time: 0.9, action: 'fight', low: true, fire: true },
      { time: 1.1, action: 'fight', dive: -right },
    ],
  },
  {
    kind: 'alpha',
    name: 'Shield down',
    note: 'Blown open, folds up and runs for cover',
    beats: [
      { time: 0.9, action: 'fight' },
      { time: 0.8, action: 'cover', gesture: 'stun', hit: { from: 0, force: 0.3, crack: true } },
      { time: 1.2, action: 'cover', speed: tall('cover'), turn: 2.62 },
      { time: 1.6, action: 'cover', low: true },
      { time: 1.2, action: 'cover', speed: tall('cover'), turn: 2.62 },
    ],
  },
  {
    kind: 'alpha',
    name: 'Rampage',
    note: 'Badly hurt, it stops shooting and comes for you',
    beats: [
      { time: 1.35, action: 'charge', gesture: 'roar' },
      { time: 1.5, action: 'charge', speed: tall('charge') },
      { time: 1, action: 'charge', swipe: true, speed: 2 },
      { time: 0.55, action: 'fight', turn: 5.7 },
      { time: 1.5, action: 'charge', speed: tall('charge') },
      { time: 0.55, action: 'fight', turn: 5.7 },
    ],
  },
  {
    kind: 'alpha',
    name: 'Hunt',
    note: 'Lost sight of you. Stalks to where you were, then lobs a grenade',
    beats: [
      { time: 2.4, action: 'search', speed: tall('search') * 0.8 },
      { time: 1, action: 'throw' },
      { time: 1.1, action: 'search', turn: 2.9 },
    ],
  },
  {
    kind: 'alpha',
    name: 'Last stand',
    note: 'Reels from a heavy hit, then goes down away from the shot',
    beats: [
      { time: 0.8, action: 'fight' },
      { time: 0.9, action: 'fight', hit: { from: -right, force: 0.35 }, gesture: 'stagger' },
      { time: 2.6, action: 'fight', hit: { from: 0.3, force: 0.8, fatal: true } },
    ],
  },
  {
    kind: 'alpha',
    name: 'Gloat',
    note: 'Laughs over you',
    beats: [
      { time: 2.2, action: 'guard', gesture: 'laugh' },
      { time: 0.7, action: 'guard' },
    ],
  },
  {
    kind: 'bulwark',
    name: 'Shield wall',
    note: 'Trudges forward behind its shield and never crosses its feet',
    beats: [
      { time: 2.2, action: 'fight', speed: speedOf('bulwark', 'fight') },
      { time: 1.4, action: 'fight', fire: true },
      { time: 2.2, action: 'fight', speed: speedOf('bulwark', 'fight'), heading: Math.PI },
      { time: 1, action: 'startle' },
    ],
  },
  {
    kind: 'bulwark',
    name: 'Guard broken',
    note: 'Hit on the gun hand, it is spun open for a second',
    beats: [
      { time: 1.2, action: 'fight' },
      { time: 1.2, action: 'recover', hit: { from: right, force: 0.3 }, stun: true },
      { time: 1.4, action: 'cover', speed: speedOf('bulwark', 'cover'), turn: 2.3 },
      { time: 1.4, action: 'cover', speed: speedOf('bulwark', 'cover'), turn: 2.3 },
    ],
  },
  {
    kind: 'bulwark',
    name: 'Shield bash',
    note: 'Winds up, lunges, then hangs open. Shoot it while the shield swings back',
    beats: [
      { time: 1, action: 'fight' },
      { time: 0.45, action: 'slam' },
      { time: 0.65, action: 'slam', speed: 3.5, carry: true },
      { time: 1, action: 'fight' },
      { time: 1.2, action: 'fight', speed: speedOf('bulwark', 'fight'), heading: Math.PI },
    ],
  },
  {
    kind: 'bulwark',
    name: 'Turtle',
    note: 'Under fire it curls up behind the shield. Until the shield breaks',
    beats: [
      { time: 1.1, action: 'startle', gesture: 'bang' },
      { time: 0.8, action: 'fight' },
      { time: 1.5, action: 'brace', low: true },
      { time: 0.7, action: 'fight', fire: true },
      { time: 0.8, action: 'recover', gesture: 'stun', hit: { from: 0, force: 0.2, crack: true } },
      { time: 1.2, action: 'cover', low: true },
    ],
  },
  {
    kind: 'bulwark',
    name: 'Sentry',
    note: 'Polishes the shield and peers over the rim',
    beats: [
      { time: 2.1, action: 'guard', gesture: 'polish' },
      { time: 0.5, action: 'guard' },
      { time: 2.2, action: 'guard', gesture: 'peer' },
      { time: 0.5, action: 'guard' },
    ],
  },
  {
    kind: 'crusher',
    name: 'Ground pound',
    note: 'Fists up, then a shockwave along the floor. Jump it',
    beats: [
      { time: 1.3, action: 'startle', gesture: 'thump' },
      { time: 0.9, action: 'fight' },
      { time: 0.8, action: 'slam', heat: 0.8 },
      { time: 1.3, action: 'recover', stun: true },
      { time: 0.8, action: 'fight' },
    ],
  },
  {
    kind: 'crusher',
    name: 'Sore back',
    note: 'Yawns on duty. A hit on the glowing back makes it arch and grab for it',
    beats: [
      { time: 2.5, action: 'guard', gesture: 'yawn' },
      { time: 0.4, action: 'guard' },
      { time: 1.8, action: 'guard', gesture: 'scratch' },
      { time: 0.7, action: 'fight', hit: { from: Math.PI, force: 0.2 }, gesture: 'stagger' },
      { time: 1, action: 'fight' },
    ],
  },
  {
    kind: 'crusher',
    name: 'Bull rush',
    note: 'Roars, charges in a straight line, swings, then hangs there exhausted',
    beats: [
      { time: 1.2, action: 'fight' },
      { time: 0.6, action: 'charge' },
      { time: 1.1, action: 'charge', speed: speedOf('crusher', 'charge') },
      { time: 0.5, action: 'charge', swipe: true, speed: 1.5 },
      { time: 1.8, action: 'recover', stun: true },
      { time: 1.7, action: 'guard', turn: 1.85 },
    ],
  },
  {
    kind: 'crusher',
    name: 'Bombard',
    note: 'Lumbers into position and lays a slow shell',
    beats: [
      { time: 2.2, action: 'guard', speed: speedOf('crusher', 'fight') },
      { time: 1.2, action: 'fight', heat: 1 },
      { time: 0.8, action: 'fight', fire: true },
      { time: 1.7, action: 'guard', turn: 1.85 },
    ],
  },
  {
    kind: 'stalker',
    name: 'One shot, one jump',
    note: 'Folds over the scope, fires once and leaps to the next perch',
    beats: [
      { time: 0.8, action: 'guard' },
      { time: 1.5, action: 'aim', low: true, heat: 1 },
      { time: 0.3, action: 'fight', low: true, fire: true },
      { time: 1.1, action: 'leap', leap: true, speed: 5, turn: 2.85 },
    ],
  },
  {
    kind: 'stalker',
    name: 'Stilts',
    note: 'Long, unhurried strides between perches',
    beats: [
      { time: 2.4, action: 'guard', speed: speedOf('stalker', 'guard') },
      { time: 1.05, action: 'guard', turn: 3 },
    ],
  },
  {
    kind: 'stalker',
    name: 'Rushed',
    note: 'Sweeps the range, wipes the lens, then panics when you reach its feet',
    beats: [
      { time: 2.6, action: 'guard', gesture: 'scan' },
      { time: 2, action: 'guard', gesture: 'polish' },
      { time: 1, action: 'leap', gesture: 'flail', leap: true, speed: 4, turn: 3.14 },
      { time: 0.5, action: 'guard', gesture: 'land' },
      { time: 0.5, action: 'guard' },
    ],
  },
  {
    kind: 'nibbler',
    name: 'Bounder',
    note: 'Sniffs about, then closes in leaps instead of weaving. Pops when it lands one',
    beats: [
      { time: 2.4, action: 'guard' },
      { time: 0.6, action: 'swarm', leap: true, speed: 5, turn: 3.1 },
      { time: 0.6, action: 'swarm', leap: true, speed: 5, turn: 3.1 },
      { time: 0.6, action: 'swarm', leap: true, speed: 5, turn: 3.1 },
      { time: 1.2, action: 'swarm', hit: { from: 0, force: 1, fatal: true } },
    ],
  },
  {
    kind: 'nibbler',
    name: 'Swarm',
    note: 'Naps, wakes, scuttles and pounces',
    beats: [
      { time: 1.6, action: 'sleep' },
      { time: 0.6, action: 'startle' },
      { time: 1.6, action: 'swarm', speed: speedOf('nibbler', 'swarm'), turn: 3.9 },
      { time: 0.6, action: 'leap', leap: true, speed: 8, turn: 3.9 },
    ],
  },
  {
    kind: 'infected',
    name: 'Not a Squeaker',
    note: 'Sways and twitches, screeches, then runs at you with both arms out',
    beats: [
      { time: 1.6, action: 'guard' },
      { time: 1.5, action: 'guard', gesture: 'twitch' },
      { time: 0.9, action: 'startle', gesture: 'screech' },
      { time: 1.4, action: 'swarm', speed: speedOf('infected', 'swarm') },
      { time: 0.7, action: 'swarm', swipe: true, speed: 1 },
      { time: 0.8, action: 'guard', turn: 3.9 },
    ],
  },
  {
    kind: 'infected',
    name: 'Gets up again',
    note: 'Goes down like anyone else, then something pushes it back up. Shoot the body to stop it',
    beats: [
      { time: 1, action: 'guard' },
      { time: 2.4, action: 'guard', hit: { from: 0.3, force: 0.8, fatal: true } },
      { time: 1.5, action: 'startle', gesture: 'rise', revive: true },
      { time: 1.2, action: 'swarm' },
    ],
  },
]
