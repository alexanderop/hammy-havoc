import type { Action, Biped, Move } from './alien'
import { gestures, type Gesture } from './gestures'

// One number per thing a pose can control. Angles are radians. Hands are placed
// from the shoulder in arm lengths, ignoring the torso, so a gun arm stays level.
const neutral = {
  /** Torso forward, sideways and turned with the gun shoulder leading. */
  lean: 0,
  side: 0,
  blade: 0,
  /** Knee bend. One is a full crouch. */
  drop: 0.3,
  /** Vertical lift off the ground. */
  hop: 0,
  /** Neck angle from upright. Only the Alpha has a neck to speak of. */
  crane: 0.8,
  /** Head pitch, turn and roll. */
  tilt: 0,
  look: 0,
  cock: 0,
  jaw: 0.04,
  /** Raises the Alpha's frill and fills either throat sac. */
  flare: 0,
  gun: -0.8,
  rightOut: 0.3,
  rightUp: -1.6,
  rightOn: 0.5,
  leftOut: 0.4,
  leftUp: -1.7,
  leftOn: 0.3,
  /** Feet apart, and the gun-side foot behind the other. */
  spread: 1,
  split: 0.15,
}
export type Channel = keyof typeof neutral
export type Pose = Record<Channel, number>
// SAFETY: the literal above is the only source of keys.
export const channels = Object.keys(neutral) as Channel[]
const pose = (changes: Partial<Pose>): Pose => ({ ...neutral, ...changes })
type Hand = [out: number, up: number, on: number]
const right = ([rightOut, rightUp, rightOn]: Hand) => ({ rightOut, rightUp, rightOn })
const left = ([leftOut, leftUp, leftOn]: Hand) => ({ leftOut, leftUp, leftOn })
const both = (hand: Hand) => ({ ...right(hand), ...left(hand) })

/** Poses the feet or the ammunition can ask for on top of an action. */
export type Stance = Action | 'low' | 'strut' | 'coil' | 'release' | 'pop' | 'raise'
type Poses = Partial<Record<Stance, Pose>> & Record<'guard' | 'fight', Pose>

const squeaker: Poses = {
  suppress: pose({
    lean: 0.5,
    drop: 0.8,
    jaw: 0.35,
    flare: 0.4,
    blade: 0.45,
    gun: 0,
    ...right([-0.05, 0.12, 1.9]),
    ...left([0.85, -1.2, 0.2]),
    spread: 1.3,
    split: 0.35,
  }),
  throw: pose({
    lean: -0.2,
    drop: 0.35,
    jaw: 0.3,
    blade: -0.7,
    gun: -0.8,
    ...right([0.4, -1.1, 0.8]),
    ...left([0.7, 1.35, -1]),
    split: 0.4,
  }),
  release: pose({
    lean: 0.66,
    drop: 0.4,
    jaw: 0.7,
    flare: 0.6,
    blade: 0.7,
    gun: -0.8,
    ...right([0.5, -1.2, -0.5]),
    ...left([0.1, 0.2, 1.85]),
    split: 0.4,
  }),
  // The lit grenade goes up in the free hand, where everyone can see it.
  martyr: pose({
    lean: 0.16,
    drop: 0.05,
    tilt: 0.22,
    jaw: 0.9,
    flare: 1,
    gun: 1.4,
    ...right([0.5, 1.5, 0.4]),
    ...left([0.3, 1.75, 0.3]),
  }),
  sleep: pose({
    lean: 0.55,
    drop: 1,
    tilt: -0.5,
    cock: 0.22,
    jaw: 0.14,
    gun: -0.6,
    ...right([0.4, -1.2, 0.7]),
    ...left([0.5, -1.2, 0.6]),
    spread: 1.25,
  }),
  guard: pose({
    lean: 0.4,
    drop: 0.42,
    gun: -1,
    ...right([0.45, -1.7, 0.5]),
    ...left([0.6, -1.75, 0.45]),
  }),
  startle: pose({
    lean: -0.3,
    drop: 0.1,
    tilt: 0.2,
    jaw: 0.7,
    flare: 0.8,
    gun: 1.2,
    ...both([1, 1.2, 0.3]),
  }),
  fight: pose({
    lean: 0.42,
    drop: 0.5,
    blade: 0.5,
    gun: 0,
    ...right([-0.05, 0.05, 1.9]),
    ...left([0.95, -1.1, -0.2]),
    spread: 1.12,
    split: 0.3,
  }),
  low: pose({
    lean: 0.55,
    drop: 0.85,
    blade: 0.42,
    gun: 0,
    ...right([-0.05, 0.12, 1.9]),
    ...left([0.75, -1.5, 0.4]),
    spread: 1.3,
    split: 0.35,
  }),
  pop: pose({
    lean: 0.12,
    drop: -0.1,
    tilt: 0.06,
    blade: 0.3,
    gun: 0,
    ...right([-0.02, 0.3, 1.85]),
    ...left([0.9, -0.4, 0.8]),
  }),
  cover: pose({
    lean: 0.78,
    drop: 1,
    tilt: 0.05,
    jaw: 0.14,
    gun: 0.6,
    ...right([-0.3, -0.5, 0.9]),
    ...left([-0.35, 1.25, 0.75]),
  }),
  search: pose({
    lean: 0.34,
    drop: 0.36,
    blade: 0.25,
    gun: -0.2,
    ...right([0.05, -0.45, 1.65]),
    ...left([0.7, -1.4, 0.3]),
  }),

  strut: pose({
    lean: 0.3,
    drop: 0.32,
    gun: -1,
    ...right([0.5, -1.65, 0.4]),
    ...left([0.6, -1.7, 0.3]),
  }),
  charge: pose({ lean: 0.5, drop: 0.2, jaw: 0.5, gun: 0, ...both([0.3, 0, 1.6]) }),
  // Upright, arms overhead and mouth open. It has to read from the far side of the map.
  flee: pose({
    lean: 0.02,
    drop: 0.02,
    tilt: 0.3,
    jaw: 0.72,
    flare: 0.7,
    gun: 1.6,
    ...both([0.6, 1.65, 0.1]),
    spread: 1.15,
  }),
  cower: pose({
    lean: 0.86,
    drop: 1,
    tilt: -0.3,
    jaw: 0.26,
    gun: 1.3,
    ...both([-0.4, 1.3, 0.75]),
    spread: 0.85,
  }),
}
const alpha: Poses = {
  suppress: pose({
    lean: 0.74,
    drop: 0.55,
    crane: 1.1,
    blade: 0.42,
    jaw: 0.4,
    flare: 0.6,
    gun: 0,
    ...right([-0.08, 0.05, 1.9]),
    ...left([1, -0.7, 0.5]),
    spread: 1.3,
    split: 0.45,
  }),
  // Wind the whole back into it, then follow the arm through.
  throw: pose({
    lean: -0.05,
    drop: 0.36,
    crane: 0.6,
    blade: -0.75,
    jaw: 0.3,
    flare: 0.5,
    gun: -0.6,
    ...right([0.3, -1, 0.9]),
    ...left([0.8, 1.2, -1.1]),
    split: 0.4,
  }),
  release: pose({
    lean: 0.95,
    drop: 0.5,
    crane: 1.2,
    blade: 0.75,
    jaw: 0.8,
    flare: 0.9,
    gun: -0.6,
    ...right([0.6, -1, -0.5]),
    ...left([0.1, 0.1, 1.85]),
    split: 0.4,
  }),
  coil: pose({
    lean: 1,
    drop: 0.72,
    crane: 1.4,
    tilt: -0.3,
    gun: -0.4,
    ...both([0.5, -1.1, -0.2]),
    spread: 1.2,
  }),
  sleep: pose({
    lean: 0.7,
    drop: 0.8,
    crane: 1.5,
    tilt: -0.4,
    jaw: 0.1,
    gun: -0.8,
    ...both([0.2, -1.3, 0.7]),
  }),
  // Off duty it stands tall. Combat folds it down like a cat.
  guard: pose({
    lean: 0.24,
    drop: 0.1,
    crane: 0.5,
    gun: -0.75,
    blade: 0.12,
    ...right([0.25, -1.5, 0.75]),
    ...left([0.45, -1.7, 0.1]),
  }),
  strut: pose({
    lean: 0.42,
    drop: 0.2,
    crane: 0.85,
    gun: -0.6,
    ...right([0.3, -1.4, 0.7]),
    ...left([0.5, -1.65, 0.1]),
  }),
  startle: pose({
    lean: -0.3,
    drop: 0.18,
    crane: 0.2,
    tilt: 0.4,
    jaw: 0.8,
    flare: 1,
    gun: 0.9,
    ...both([1.35, 0.4, 0.5]),
    spread: 1.3,
  }),
  fight: pose({
    lean: 0.62,
    drop: 0.34,
    crane: 1.02,
    blade: 0.46,
    jaw: 0.08,
    flare: 0.25,
    gun: 0,
    ...right([-0.08, -0.08, 1.9]),
    ...left([0.85, -1.1, 0.25]),
    spread: 1.12,
    split: 0.34,
  }),
  low: pose({
    lean: 0.82,
    drop: 0.68,
    crane: 1.2,
    blade: 0.4,
    jaw: 0.1,
    flare: 0.15,
    gun: 0,
    ...right([-0.08, 0.16, 1.9]),
    ...left([0.8, -1.2, 0.85]),
    spread: 1.35,
    split: 0.5,
  }),
  pop: pose({
    lean: 0.4,
    drop: 0.1,
    crane: 0.7,
    blade: 0.4,
    gun: 0,
    ...right([-0.08, 0, 1.9]),
    ...left([0.7, -1, 0.5]),
  }),
  cover: pose({
    lean: 0.95,
    drop: 0.74,
    crane: 1.3,
    tilt: -0.05,
    jaw: 0.24,
    gun: -0.4,
    ...right([0.05, -0.8, 1]),
    ...left([0.3, -0.7, 1.1]),
    spread: 1.2,
  }),
  // Nose down and hips low, like something following a scent.
  search: pose({
    lean: 0.86,
    drop: 0.4,
    crane: 1.15,
    blade: 0.3,
    gun: -0.1,
    ...right([0.02, -0.4, 1.7]),
    ...left([0.7, -1.3, 0.55]),
  }),

  charge: pose({
    lean: 1.02,
    drop: 0.32,
    crane: 1.25,
    tilt: 0.12,
    jaw: 0.75,
    flare: 0.9,
    gun: -0.5,
    blade: -0.3,
    ...right([0.8, -0.35, -0.8]),
    ...left([0.75, 0.15, 1.35]),
  }),
  flee: pose({ lean: 0.7, drop: 0.2, jaw: 0.4, gun: 0, ...both([0.4, -0.8, 1]) }),
  cower: pose({ lean: 0.9, drop: 0.7, crane: 1.3, gun: 0, ...both([0, 0, 1]) }),
}
// The left hand carries the shield, so it stays up in every pose but one.
const bulwark: Poses = {
  guard: pose({
    lean: 0.26,
    drop: 0.16,
    gun: -0.8,
    ...right([0.3, -1.4, 0.7]),
    ...left([-0.1, -0.7, 1.2]),
  }),
  strut: pose({
    lean: 0.32,
    drop: 0.24,
    gun: -0.7,
    ...right([0.3, -1.3, 0.8]),
    ...left([-0.15, -0.65, 1.25]),
  }),
  fight: pose({
    lean: 0.46,
    drop: 0.46,
    blade: -0.18,
    jaw: 0.06,
    gun: 0,
    ...right([0.38, -0.2, 1.8]),
    ...left([-0.38, -0.5, 1.35]),
    spread: 1.15,
    split: -0.35,
  }),
  // Everything goes behind the shell.
  startle: pose({
    lean: 0.72,
    drop: 0.8,
    tilt: 0.1,
    jaw: 0.4,
    gun: 0,
    ...right([0.2, -0.5, 1.3]),
    ...left([-0.48, -0.25, 1.4]),
    spread: 1.25,
  }),
  cover: pose({
    lean: 0.82,
    drop: 0.9,
    jaw: 0.14,
    gun: -0.5,
    ...right([0, -0.8, 0.9]),
    ...left([-0.4, -0.2, 1.1]),
  }),
  recover: pose({
    lean: -0.42,
    drop: 0.28,
    side: 0.16,
    blade: 0.5,
    tilt: 0.4,
    jaw: 0.75,
    gun: 0.9,
    ...right([1.3, 0.5, 0.2]),
    ...left([1.5, 0.1, -0.2]),
    spread: 1.3,
  }),
  // Curled up small. Only the lamp of its eyes shows over the rim.
  brace: pose({
    lean: 0.9,
    drop: 1,
    tilt: 0.05,
    jaw: 0.02,
    gun: -0.7,
    ...right([-0.1, -0.9, 0.6]),
    ...left([-0.5, 0.05, 1.3]),
    spread: 1.4,
    split: -0.5,
  }),
  // Shield drawn back across the chest, weight on the rear foot.
  raise: pose({
    lean: 0.05,
    drop: 0.7,
    blade: -0.75,
    jaw: 0.3,
    gun: -0.8,
    ...right([0.7, -1.1, -0.3]),
    ...left([-0.2, -0.45, 0.75]),
    spread: 1.25,
    split: 0.6,
  }),
  slam: pose({
    lean: 0.85,
    drop: 0.35,
    blade: 0.85,
    tilt: 0.1,
    jaw: 0.85,
    gun: -0.8,
    ...right([0.9, -0.9, -0.6]),
    ...left([-0.15, -0.1, 1.95]),
    spread: 1.2,
    split: -0.8,
  }),
}
const crusher: Poses = {
  guard: pose({
    lean: 0.3,
    drop: 0.14,
    gun: 0,
    ...right([0.25, -1.75, 0.35]),
    ...left([0.3, -1.8, 0.4]),
  }),
  strut: pose({
    lean: 0.4,
    drop: 0.2,
    gun: 0,
    ...right([0.3, -1.65, 0.6]),
    ...left([0.35, -1.7, 0.6]),
  }),
  fight: pose({
    lean: 0.4,
    drop: 0.32,
    blade: 0.35,
    jaw: 0.1,
    gun: 0,
    ...right([0.1, -0.35, 1.75]),
    ...left([0.05, -1.05, 1.25]),
    spread: 1.12,
    split: 0.45,
  }),
  coil: pose({ lean: 0.9, drop: 0.65, tilt: -0.3, gun: 0, ...both([0.5, -1.5, 0.6]), spread: 1.2 }),
  startle: pose({
    lean: -0.24,
    drop: 0.05,
    tilt: 0.28,
    jaw: 0.9,
    gun: 0,
    ...both([1.25, 0.45, 0.4]),
    spread: 1.3,
  }),
  // Shoulder first, with the claw cocked behind it.
  charge: pose({
    lean: 0.95,
    drop: 0.42,
    blade: -0.5,
    tilt: 0.1,
    jaw: 0.6,
    gun: 0,
    ...right([0.6, -1, -0.8]),
    ...left([-0.1, -0.35, 1.6]),
  }),
  // Spent. Knuckles on the floor and the glowing back in the open.
  recover: pose({
    lean: 1.12,
    drop: 0.74,
    blade: 0.4,
    tilt: -0.35,
    jaw: 0.5,
    gun: 0,
    ...right([0.5, -1.6, 0.8]),
    ...left([0.2, -1.7, 1]),
    spread: 1.3,
  }),
  // Both arms straight up and the belly out. Nobody can miss this one.
  raise: pose({
    lean: -0.36,
    drop: -0.1,
    tilt: 0.35,
    jaw: 0.85,
    gun: 1.3,
    ...right([0.15, 1.7, 0.2]),
    ...left([0.15, 1.75, 0.2]),
    spread: 1.35,
  }),
  slam: pose({
    lean: 1.2,
    drop: 0.85,
    tilt: -0.2,
    jaw: 0.6,
    gun: 0,
    ...right([0.1, -1.7, 1.3]),
    ...left([0.1, -1.75, 1.3]),
    spread: 1.45,
  }),
}
const stalker: Poses = {
  guard: pose({
    lean: 0.12,
    drop: 0.06,
    blade: 0.2,
    cock: 0.1,
    gun: 0.5,
    ...right([-0.2, -1, 0.7]),
    ...left([-0.45, -0.7, 1.3]),
  }),
  strut: pose({
    lean: 0.3,
    drop: 0.18,
    blade: 0.15,
    gun: 0.4,
    ...right([-0.2, -0.9, 0.8]),
    ...left([-0.45, -0.6, 1.35]),
  }),
  fight: pose({
    lean: 0.52,
    drop: 0.8,
    blade: 0.55,
    gun: 0,
    ...right([-0.25, -0.25, 0.75]),
    ...left([-0.75, -0.2, 1.6]),
    split: 0.8,
  }),
  // Folded over the scope. Only the head moves.
  aim: pose({
    lean: 0.56,
    drop: 0.86,
    blade: 0.55,
    cock: 0.16,
    gun: 0,
    ...right([-0.25, -0.22, 0.75]),
    ...left([-0.75, -0.18, 1.6]),
    spread: 1.2,
    split: 0.9,
  }),
  leap: pose({
    lean: 0.86,
    drop: 0.5,
    tilt: 0.12,
    jaw: 0.3,
    gun: 0.7,
    ...right([0.7, 0.2, -0.7]),
    ...left([0.95, 0.5, -0.5]),
  }),
  startle: pose({ lean: -0.12, drop: 0, tilt: 0.1, jaw: 0.4, gun: 0.8, ...both([0.45, -0.3, 1]) }),
  // Something is in the way of the low shot, so it takes this one standing.
  pop: pose({
    lean: 0.22,
    drop: 0.1,
    blade: 0.55,
    cock: 0.18,
    gun: 0,
    ...right([-0.25, -0.18, 0.8]),
    ...left([-0.7, -0.15, 1.6]),
    split: 0.4,
  }),
}
// Nothing holds the arms up any more. The head lolls, and the body falls forward into a run.
const infected: Poses = {
  guard: pose({
    lean: 0.55,
    side: 0.14,
    drop: 0.3,
    tilt: -0.25,
    cock: 0.55,
    jaw: 0.4,
    ...right([0.35, -1.75, 0.35]),
    ...left([0.2, -1.8, 0.75]),
    split: 0.35,
  }),
  strut: pose({
    lean: 0.5,
    side: -0.16,
    drop: 0.24,
    cock: -0.45,
    jaw: 0.35,
    ...right([0.3, -1.6, 0.7]),
    ...left([0.4, -1.8, 0.1]),
    split: 0.5,
  }),
  startle: pose({
    lean: -0.35,
    drop: 0.15,
    tilt: 0.5,
    cock: 0.3,
    jaw: 0.95,
    flare: 1,
    ...right([1.1, -0.2, -0.3]),
    ...left([1.2, 0.1, -0.4]),
    spread: 1.25,
  }),
  // Both arms straight out. The silhouette has to be unmistakable in the dark.
  swarm: pose({
    lean: 0.62,
    side: 0.1,
    drop: 0.18,
    tilt: 0.3,
    cock: 0.35,
    jaw: 0.8,
    flare: 0.5,
    ...right([-0.1, 0.35, 1.85]),
    ...left([0.1, 0.1, 1.7]),
  }),
  fight: pose({ lean: 0.5, drop: 0.3, cock: 0.4, jaw: 0.5, ...both([0.2, -0.4, 1.3]) }),
  sleep: pose({ lean: 0.7, drop: 1, tilt: -0.5, cock: 0.5, jaw: 0.3, ...both([0.4, -1.3, 0.5]) }),
}
const books: Record<Biped, Poses> = { squeaker, alpha, bulwark, crusher, stalker, infected }
/** Anything without a pose of its own borrows the closest useful one. */
export function stanceOf(kind: Biped, stance: Stance): Pose {
  const book = books[kind]
  const own = book[stance]
  if (own) return own
  const calm = stance === 'guard' || stance === 'strut' || stance === 'search'
  return (calm && book.strut) || (calm ? book.guard : book.fight)
}

// Keyframes run through the same springs as every other change, so each key only
// has to say where the body is going next. Missing channels follow the stance.
type Key = [at: number, pose: Partial<Pose>]
type Clip = {
  keys: Key[]
  /** Spring speed in Hz while it plays. */
  snap: number
}
type Clips = Partial<Record<Gesture, Clip>>
const squeakerClips: Clips = {
  // Squash, then leave the ground with everything pointing up.
  alarm: {
    snap: 7,
    keys: [
      [0, { drop: 1, lean: 0.35, ...both([0.5, -1.2, 0.4]) }],
      [0.09, { drop: 1.1, lean: 0.45, jaw: 0.1 }],
      [
        0.17,
        {
          hop: 0.5,
          drop: 0.5,
          lean: -0.3,
          tilt: 0.25,
          jaw: 0.85,
          flare: 1,
          gun: 1.4,
          ...both([1.05, 1.35, 0.1]),
        },
      ],
      [
        0.34,
        {
          hop: 0.42,
          drop: 0.7,
          lean: -0.32,
          tilt: 0.3,
          jaw: 0.9,
          flare: 1,
          gun: 1.4,
          ...both([1.2, 1.1, 0.2]),
        },
      ],
      [
        0.46,
        {
          hop: 0,
          drop: 0.95,
          lean: 0.25,
          tilt: 0.1,
          jaw: 0.6,
          flare: 0.6,
          gun: 0.8,
          ...both([1.1, 0.1, 0.5]),
        },
      ],
      [0.68, { drop: 0.3, lean: 0.05, jaw: 0.5, flare: 0.4, gun: 0.3, ...both([0.7, -0.3, 0.9]) }],
    ],
  },
  wake: {
    snap: 6,
    keys: [
      [0, { drop: 1, cock: 0.2, tilt: -0.5 }],
      [
        0.12,
        {
          drop: 0,
          hop: 0.2,
          lean: -0.2,
          tilt: 0.3,
          cock: 0,
          jaw: 0.6,
          gun: 1,
          ...both([1.1, 0.7, 0.3]),
        },
      ],
      [
        0.32,
        {
          drop: 0.6,
          lean: 0.2,
          look: -0.9,
          jaw: 0.3,
          gun: 0,
          ...right([0.2, -0.2, 1.5]),
          ...left([0.9, -0.6, 0.4]),
        },
      ],
      [
        0.55,
        {
          drop: 0.4,
          lean: 0.2,
          look: 0.9,
          jaw: 0.3,
          gun: 0,
          ...right([0.2, -0.2, 1.5]),
          ...left([0.9, -0.6, 0.4]),
        },
      ],
    ],
  },
  roar: {
    snap: 5,
    keys: [
      [0, {}],
      [0.3, { jaw: 0.9, lean: -0.1, flare: 1 }],
      [1, { jaw: 0.8, flare: 1 }],
    ],
  },
  order: {
    snap: 5,
    keys: [
      [0, {}],
      [0.2, { ...left([0.2, 0.4, 1.8]), jaw: 0.5 }],
      [0.8, { ...left([0.2, 0.4, 1.8]) }],
    ],
  },
  // A stubby arm stabbed at the player while the head checks that someone is listening.
  point: {
    snap: 6.5,
    keys: [
      [0, { ...left([0.5, -0.3, 0.2]), drop: 0.6 }],
      [
        0.14,
        { ...left([0.1, 0.35, 1.95]), lean: 0.2, drop: 0.1, jaw: 0.6, flare: 0.8, tilt: 0.12 },
      ],
      [0.3, { ...left([0.2, 0.2, 1.6]), jaw: 0.4 }],
      [0.42, { ...left([0.1, 0.4, 1.95]), look: 0.9, lean: 0.15, drop: 0.1, jaw: 0.7, flare: 0.8 }],
      [0.74, { ...left([0.15, 0.3, 1.9]), look: 0.6, jaw: 0.3 }],
    ],
  },
  stun: {
    snap: 7,
    keys: [
      [0, { lean: -0.4, tilt: 0.4, ...both([1.2, 0.4, 0]) }],
      [0.5, { lean: 0.5, drop: 0.8 }],
    ],
  },
  stagger: {
    snap: 8,
    keys: [
      [0, { lean: -0.45, tilt: 0.45, jaw: 0.7, gun: 0.9, ...both([1.15, 0.5, -0.1]) }],
      [0.16, { lean: -0.35, drop: 0.7, tilt: 0.3, jaw: 0.6, gun: 0.8, ...both([1.2, 0.1, 0.1]) }],
      [0.36, { lean: 0.6, drop: 0.9, tilt: -0.1, jaw: 0.3, ...left([0.2, -0.4, 0.7]) }],
    ],
  },
  // Trips, lands on its face, kicks, and scrambles up. The fall itself is a tumble.
  stumble: {
    snap: 7,
    keys: [
      [0, { lean: 0.5, drop: 0.2, jaw: 0.8, ...both([1, 1.1, 0.7]) }],
      [0.2, { lean: 0.15, drop: 0.3, tilt: 0.5, jaw: 0.9, ...both([0.8, 1.5, 0.5]) }],
      [0.7, { lean: 0.05, drop: 0.45, tilt: 0.35, jaw: 0.3, ...both([1.1, 0.9, 0.3]) }],
      [0.95, { lean: 0.6, drop: 0.9, tilt: 0.1, jaw: 0.4, ...both([0.6, -1.1, 0.9]) }],
      [1.15, { lean: 0.3, drop: 0.5, jaw: 0.7, ...both([0.9, 0.6, 0.4]) }],
    ],
  },
  sniff: {
    snap: 4,
    keys: [
      [0, {}],
      [0.5, { tilt: 0.3, flare: 0.5 }],
      [1.8, { tilt: 0.2 }],
    ],
  },
  flex: {
    snap: 4,
    keys: [
      [0, {}],
      [0.6, { ...both([1.1, 0.7, 0.1]), jaw: 0.4 }],
      [1.4, { ...both([1.1, 0.7, 0.1]) }],
    ],
  },
  // Free hand round the back of the helmet, one leg working in sympathy.
  scratch: {
    snap: 6,
    keys: [
      [0, {}],
      [0.25, { ...left([0.35, 1.4, -0.35]), cock: -0.32, side: -0.14, tilt: -0.1, drop: 0.5 }],
      [0.42, { ...left([0.5, 1.2, -0.3]), cock: -0.24, side: -0.1 }],
      [0.58, { ...left([0.3, 1.45, -0.4]), cock: -0.36, side: -0.16 }],
      [0.74, { ...left([0.5, 1.2, -0.3]), cock: -0.24, side: -0.1 }],
      [0.9, { ...left([0.3, 1.45, -0.4]), cock: -0.36, side: -0.16, jaw: 0.2 }],
      [1.1, { ...left([0.45, 1.25, -0.3]), cock: -0.2, side: -0.1, jaw: 0.3 }],
      [1.35, { cock: 0.1, drop: 0.3 }],
    ],
  },
  // On tiptoe with a hand over the eyes.
  peer: {
    snap: 4.5,
    keys: [
      [0, { drop: 0.7 }],
      [0.3, { drop: -0.3, lean: -0.08, tilt: 0.1, look: -0.9, ...left([-0.25, 1.15, 0.85]) }],
      [0.8, { drop: -0.3, lean: -0.06, tilt: 0.1, look: -0.7, ...left([-0.25, 1.15, 0.85]) }],
      [1, { drop: -0.25, lean: -0.06, tilt: 0.1, look: 0.9, ...left([-0.25, 1.15, 0.85]) }],
      [1.65, { drop: -0.25, lean: -0.04, tilt: 0.05, look: 0.75, ...left([-0.25, 1.15, 0.85]) }],
      [1.85, { drop: 0.6, lean: 0.4 }],
    ],
  },
  // Drops the pistol's muzzle, shakes it and looks down the wrong end.
  fumble: {
    snap: 6,
    keys: [
      [0, {}],
      [
        0.22,
        {
          ...right([-0.45, -0.35, 1.05]),
          ...left([-0.35, -0.55, 1.05]),
          gun: 0.5,
          tilt: -0.35,
          lean: 0.3,
        },
      ],
      [0.4, { ...right([-0.35, 0, 1.1]), ...left([-0.35, -0.5, 1]), gun: 0.9, tilt: -0.2 }],
      [0.54, { ...right([-0.45, -0.5, 1.05]), ...left([-0.35, -0.55, 1]), gun: 0.1, tilt: -0.4 }],
      [0.68, { ...right([-0.35, 0.05, 1.1]), ...left([-0.35, -0.5, 1]), gun: 0.9, tilt: -0.2 }],
      [
        0.95,
        {
          ...right([-0.5, 0.15, 0.9]),
          ...left([-0.4, -0.4, 0.9]),
          gun: 1.5,
          tilt: -0.15,
          cock: 0.3,
          jaw: 0.2,
        },
      ],
      [1.3, { ...right([-0.5, 0.15, 0.9]), gun: 1.4, tilt: -0.1, cock: 0.3 }],
    ],
  },
  laugh: {
    snap: 5,
    keys: [
      [0, {}],
      [0.3, { jaw: 0.7, tilt: 0.3, lean: -0.1, flare: 0.8 }],
      [1.6, { jaw: 0.6, tilt: 0.2, flare: 0.6 }],
    ],
  },
  // Three hops with both arms pumping.
  cheer: {
    snap: 7,
    keys: [
      [0, { drop: 0.95, ...both([0.7, -0.8, 0.3]) }],
      [
        0.18,
        {
          hop: 0.45,
          drop: 0.1,
          lean: -0.15,
          tilt: 0.25,
          jaw: 0.7,
          flare: 1,
          gun: 1.5,
          ...both([0.6, 1.6, 0]),
        },
      ],
      [0.42, { hop: 0, drop: 0.95, lean: 0.2, jaw: 0.4, gun: 1.2, ...both([0.8, 0.5, 0.2]) }],
      [
        0.6,
        {
          hop: 0.5,
          drop: 0.1,
          lean: -0.15,
          tilt: 0.25,
          look: 0.6,
          jaw: 0.8,
          flare: 1,
          gun: 1.5,
          ...both([0.6, 1.6, 0]),
        },
      ],
      [0.84, { hop: 0, drop: 0.95, lean: 0.2, jaw: 0.4, gun: 1.2, ...both([0.8, 0.5, 0.2]) }],
      [
        1.02,
        {
          hop: 0.5,
          drop: 0.1,
          lean: -0.15,
          tilt: 0.25,
          look: -0.6,
          jaw: 0.8,
          flare: 1,
          gun: 1.5,
          ...both([0.6, 1.6, 0]),
        },
      ],
      [1.28, { hop: 0, drop: 0.9, lean: 0.25, jaw: 0.4, gun: 0.4, ...both([0.9, -0.2, 0.3]) }],
      [1.6, { drop: 0.4, jaw: 0.3 }],
    ],
  },
}
const alphaClips: Clips = {
  alarm: {
    snap: 5,
    keys: [
      [0, { crane: 0.3, tilt: 0.1, flare: 0.8, drop: 0.05, lean: 0.1 }],
      [0.4, { crane: 0.3, tilt: 0.1, flare: 0.9, jaw: 0.3 }],
    ],
  },
  wake: {
    snap: 5,
    keys: [
      [0, { drop: 0.7 }],
      [0.3, { drop: 0, crane: 0.2, flare: 1, jaw: 0.4 }],
    ],
  },
  // Sink and draw breath, throw the chest open, hold, then drop back into the fight.
  roar: {
    snap: 5.5,
    keys: [
      [
        0,
        {
          drop: 0.55,
          lean: 0.9,
          crane: 1.35,
          tilt: -0.3,
          jaw: 0.02,
          gun: -0.6,
          ...both([0.45, -1.1, 0.3]),
        },
      ],
      [
        0.24,
        {
          drop: 0.72,
          lean: 1.05,
          crane: 1.45,
          tilt: -0.35,
          jaw: 0,
          flare: 0,
          gun: -0.6,
          ...both([0.4, -1.1, 0.5]),
        },
      ],
      [
        0.36,
        {
          drop: 0.02,
          lean: -0.22,
          crane: 0.35,
          tilt: 0.42,
          jaw: 0.95,
          flare: 1,
          gun: 0.4,
          ...both([1.5, 0.1, -0.3]),
          spread: 1.35,
        },
      ],
      [
        0.62,
        {
          drop: 0.16,
          lean: 0.12,
          crane: 0.8,
          tilt: 0.3,
          jaw: 0.95,
          flare: 1.1,
          gun: 0.2,
          ...both([1.5, -0.35, -0.35]),
          spread: 1.4,
        },
      ],
      [
        0.98,
        {
          drop: 0.28,
          lean: 0.42,
          crane: 1.1,
          tilt: 0.2,
          jaw: 0.85,
          flare: 1,
          gun: 0,
          ...both([1.35, -0.75, -0.1]),
          spread: 1.4,
        },
      ],
      [1.14, { drop: 0.36, lean: 0.6, crane: 1.05, tilt: 0.05, jaw: 0.2, flare: 0.5 }],
    ],
  },
  // Rears up, then hurls the open hand at the target.
  order: {
    snap: 5.5,
    keys: [
      [0, { drop: 0.2 }],
      [
        0.2,
        {
          drop: 0.08,
          lean: 0.12,
          blade: -0.35,
          crane: 0.5,
          jaw: 0.3,
          flare: 0.6,
          ...left([1.1, 0.9, -0.5]),
          ...right([0.2, -1.2, 0.9]),
          gun: -0.5,
        },
      ],
      [
        0.36,
        {
          drop: 0.3,
          lean: 0.6,
          blade: -0.75,
          crane: 0.9,
          tilt: 0.12,
          jaw: 0.75,
          flare: 1,
          ...left([0, 0.3, 1.95]),
          ...right([0.35, -1.3, 0.4]),
          gun: -0.6,
        },
      ],
      [
        0.72,
        {
          drop: 0.3,
          lean: 0.55,
          blade: -0.65,
          crane: 0.9,
          jaw: 0.5,
          flare: 0.8,
          ...left([0.02, 0.2, 1.95]),
          ...right([0.35, -1.3, 0.4]),
          gun: -0.6,
        },
      ],
    ],
  },
  point: {
    snap: 5,
    keys: [
      [0, {}],
      [0.25, { ...left([0, 0.2, 1.95]), jaw: 0.4, blade: -0.5 }],
      [0.7, { ...left([0, 0.2, 1.95]) }],
    ],
  },
  // Shield pops. Arms thrown wide, chest open, one step from falling over.
  stun: {
    snap: 8,
    keys: [
      [
        0,
        {
          lean: -0.42,
          crane: 0.1,
          tilt: 0.5,
          jaw: 0.8,
          flare: 1,
          drop: 0.3,
          gun: 0.9,
          ...both([1.5, 0.55, -0.35]),
        },
      ],
      [
        0.2,
        {
          lean: -0.3,
          crane: 0.3,
          tilt: 0.35,
          jaw: 0.7,
          flare: 0.8,
          drop: 0.55,
          gun: 0.6,
          ...both([1.45, 0.1, -0.2]),
          side: 0.2,
        },
      ],
      [
        0.46,
        {
          lean: 1,
          crane: 1.35,
          tilt: -0.2,
          jaw: 0.3,
          flare: 0.1,
          drop: 0.75,
          gun: -0.4,
          ...right([0.3, -0.9, 0.9]),
          ...left([0.2, -0.5, 0.9]),
          side: -0.1,
        },
      ],
    ],
  },
  stagger: {
    snap: 8,
    keys: [
      [
        0,
        {
          lean: -0.12,
          crane: 0.4,
          tilt: 0.4,
          side: 0.28,
          blade: -0.6,
          jaw: 0.6,
          flare: 0.5,
          gun: 0.3,
          ...right([0.9, -0.3, 0.5]),
          ...left([1.2, 0, 0.2]),
        },
      ],
      [
        0.26,
        {
          lean: 0.9,
          crane: 1.3,
          tilt: -0.1,
          side: -0.12,
          blade: 0.2,
          drop: 0.7,
          jaw: 0.4,
          ...left([0.4, -0.7, 0.9]),
        },
      ],
    ],
  },
  stumble: {
    snap: 6,
    keys: [
      [0, { lean: 1.1, drop: 0.7 }],
      [0.6, { lean: 0.9, drop: 0.7 }],
    ],
  },
  // Long inhale with the head high and the frill testing the air.
  sniff: {
    snap: 2.8,
    keys: [
      [0, {}],
      [0.4, { crane: 0.05, tilt: 0.42, lean: 0.1, drop: 0, look: -0.6, flare: 0.5, jaw: 0.02 }],
      [
        0.85,
        {
          crane: 0.05,
          tilt: 0.48,
          lean: 0.08,
          drop: 0,
          look: -0.4,
          flare: 0.2,
          cock: 0.18,
          jaw: 0.02,
        },
      ],
      [1.2, { crane: 0.1, tilt: 0.42, lean: 0.1, drop: 0, look: 0.55, flare: 0.6, jaw: 0.02 }],
      [1.7, { crane: 0.15, tilt: 0.35, lean: 0.12, look: 0.6, flare: 0.2, cock: -0.2, jaw: 0.1 }],
      [2, { crane: 0.7, tilt: -0.1, look: 0, jaw: 0.3, flare: 0.4 }],
    ],
  },
  // Rolls each shoulder and cracks its neck.
  flex: {
    snap: 3.6,
    keys: [
      [0, {}],
      [0.3, { side: 0.24, cock: -0.5, crane: 0.35, blade: -0.3, ...left([0.75, -1.2, -0.45]) }],
      [
        0.7,
        {
          side: -0.24,
          cock: 0.55,
          crane: 0.35,
          blade: 0.45,
          ...left([0.5, -1.5, 0.4]),
          ...right([0.6, -1.3, -0.1]),
        },
      ],
      [
        1.1,
        {
          side: 0,
          lean: 0,
          crane: 0.15,
          tilt: 0.25,
          jaw: 0.55,
          flare: 0.9,
          drop: 0,
          ...both([0.95, -1.05, -0.4]),
          gun: -0.9,
        },
      ],
      [1.5, { lean: 0.3, jaw: 0.15, flare: 0.2 }],
    ],
  },
  scratch: {
    snap: 4,
    keys: [
      [0, {}],
      [0.4, { ...left([0, 0.7, 0.5]), cock: 0.3 }],
      [1.2, { ...left([0.1, 0.6, 0.6]), cock: 0.3 }],
    ],
  },
  peer: {
    snap: 3,
    keys: [
      [0, {}],
      [0.4, { crane: 0.15, look: -0.9 }],
      [1.2, { crane: 0.15, look: 0.9 }],
      [1.8, {}],
    ],
  },
  fumble: {
    snap: 4,
    keys: [
      [0, {}],
      [0.4, { gun: 0.6, tilt: -0.3, ...right([-0.2, -0.6, 1.1]) }],
      [1.2, { gun: 0.4, tilt: -0.3, ...right([-0.2, -0.6, 1.1]) }],
    ],
  },
  cheer: {
    snap: 5,
    keys: [
      [0, {}],
      [0.4, { ...left([0.4, 1.6, 0.2]), jaw: 0.7, flare: 1 }],
      [1.4, {}],
    ],
  },
  // Head back, belly laugh in four beats.
  laugh: {
    snap: 5.5,
    keys: [
      [0, { drop: 0.3 }],
      [
        0.22,
        {
          lean: -0.2,
          crane: 0.1,
          tilt: 0.55,
          jaw: 0.8,
          flare: 0.9,
          drop: 0.05,
          ...both([1, -0.7, -0.2]),
        },
      ],
      [
        0.4,
        {
          lean: 0.02,
          crane: 0.3,
          tilt: 0.4,
          jaw: 0.3,
          flare: 0.7,
          drop: 0.18,
          ...both([0.95, -0.85, -0.1]),
        },
      ],
      [
        0.56,
        {
          lean: -0.18,
          crane: 0.1,
          tilt: 0.55,
          jaw: 0.8,
          flare: 0.9,
          drop: 0.05,
          ...both([1, -0.7, -0.2]),
        },
      ],
      [
        0.74,
        {
          lean: 0.02,
          crane: 0.3,
          tilt: 0.4,
          jaw: 0.3,
          flare: 0.7,
          drop: 0.18,
          ...both([0.95, -0.85, -0.1]),
        },
      ],
      [
        0.9,
        {
          lean: -0.18,
          crane: 0.1,
          tilt: 0.55,
          jaw: 0.8,
          flare: 0.9,
          drop: 0.05,
          ...both([1, -0.7, -0.2]),
        },
      ],
      [
        1.1,
        {
          lean: 0.05,
          crane: 0.35,
          tilt: 0.35,
          jaw: 0.3,
          flare: 0.7,
          drop: 0.2,
          ...both([0.95, -0.85, -0.1]),
        },
      ],
      [
        1.28,
        {
          lean: -0.1,
          crane: 0.2,
          tilt: 0.45,
          jaw: 0.75,
          flare: 0.8,
          drop: 0.08,
          ...both([1, -0.75, -0.2]),
        },
      ],
      [1.65, { lean: 0.35, crane: 0.8, tilt: 0, jaw: 0.1, flare: 0.3 }],
    ],
  },
}
// A walking door. Every gesture is something it does with the shield.
const bulwarkClips: Clips = {
  // Lifts it, slams the rim into the ground twice and yells over the top.
  bang: {
    snap: 7,
    keys: [
      [0, { drop: 0.5, lean: 0.3, ...left([-0.3, -0.5, 1.2]) }],
      [0.18, { drop: 0, lean: 0.05, jaw: 0.3, ...left([-0.3, 0.45, 1.25]) }],
      [0.3, { drop: 0.85, lean: 0.6, jaw: 0.7, tilt: 0.3, ...left([-0.3, -1.1, 1.25]) }],
      [0.5, { drop: 0.1, lean: 0.1, jaw: 0.3, ...left([-0.3, 0.4, 1.25]) }],
      [0.62, { drop: 0.9, lean: 0.65, jaw: 0.9, tilt: 0.4, ...left([-0.3, -1.15, 1.25]) }],
      [0.85, { drop: 0.7, lean: 0.45, jaw: 0.8, tilt: 0.35, ...left([-0.4, -0.8, 1.3]) }],
    ],
  },
  // The shell bursts. It stares at an empty arm before it remembers to run.
  stun: {
    snap: 8,
    keys: [
      [0, { lean: -0.5, tilt: 0.5, jaw: 0.9, gun: 1, ...both([1.5, 0.5, -0.4]) }],
      [0.2, { lean: -0.35, side: 0.25, drop: 0.6, jaw: 0.8, gun: 0.8, ...both([1.4, 0.1, -0.2]) }],
      [
        0.42,
        { lean: 0.3, side: -0.1, drop: 0.5, tilt: -0.35, look: -0.6, ...left([0, -0.3, 1.1]) },
      ],
    ],
  },
  stagger: {
    snap: 8,
    keys: [
      [0, { blade: 0.95, side: 0.3, lean: -0.1, jaw: 0.7, gun: 0.9, ...right([1.4, 0.3, -0.5]) }],
      [0.22, { blade: 0.7, side: 0.15, lean: 0.2, drop: 0.7, gun: 0.5, ...right([1.2, -0.5, 0]) }],
      [0.4, { blade: -0.1, side: -0.1, lean: 0.5, drop: 0.7, ...left([-0.2, -0.5, 1.3]) }],
    ],
  },
  // Tilts the face of it up, spits, rubs, admires.
  polish: {
    snap: 4.5,
    keys: [
      [0, {}],
      [
        0.3,
        {
          tilt: -0.45,
          cock: 0.2,
          lean: 0.35,
          gun: 1.3,
          ...left([-0.4, -0.45, 1]),
          ...right([-0.2, -0.5, 1]),
        },
      ],
      [0.55, { tilt: -0.45, lean: 0.38, gun: 1.3, ...right([-0.5, -0.3, 1]) }],
      [0.8, { tilt: -0.45, lean: 0.35, gun: 1.3, ...right([-0.1, -0.6, 1]) }],
      [1.05, { tilt: -0.45, lean: 0.38, gun: 1.3, ...right([-0.5, -0.3, 1]) }],
      [1.35, { tilt: -0.2, cock: -0.35, lean: 0.1, jaw: 0.25, ...left([0.1, -0.35, 1.4]) }],
      [1.75, { cock: -0.2, jaw: 0.1 }],
    ],
  },
  // Up over the rim, left, right, and back down.
  peer: {
    snap: 4.5,
    keys: [
      [0, { drop: 0.7, ...left([-0.4, -0.35, 1.2]) }],
      [0.35, { drop: -0.2, lean: 0.1, tilt: 0.1, look: 0.85, ...left([-0.4, -0.5, 1.2]) }],
      [1, { drop: -0.2, lean: 0.1, look: 0.7 }],
      [1.2, { drop: -0.2, lean: 0.12, tilt: 0.1, look: -0.85 }],
      [1.75, { drop: 0.6, look: -0.4 }],
    ],
  },
}
// Slow to start, slow to stop, and the floor hears about it.
const crusherClips: Clips = {
  thump: {
    snap: 6,
    keys: [
      [0, { drop: 0.5, lean: 0.5, ...both([1.1, -0.7, 0]) }],
      [0.2, { drop: 0, lean: -0.25, tilt: 0.3, jaw: 0.9, ...both([1.3, 0.2, 0.2]) }],
      [0.34, { lean: -0.2, blade: 0.25, tilt: 0.3, jaw: 0.9, ...right([-0.6, -0.35, 0.65]) }],
      [
        0.5,
        {
          lean: -0.2,
          blade: -0.25,
          tilt: 0.35,
          jaw: 0.8,
          ...left([-0.6, -0.35, 0.65]),
          ...right([1.2, -0.1, 0.3]),
        },
      ],
      [
        0.66,
        {
          lean: -0.2,
          blade: 0.25,
          tilt: 0.35,
          jaw: 0.9,
          ...right([-0.6, -0.35, 0.65]),
          ...left([1.2, -0.1, 0.3]),
        },
      ],
      [0.84, { lean: -0.3, tilt: 0.45, jaw: 1, ...both([1.4, 0.3, 0]) }],
    ],
  },
  // Shot in the glowing back. It arches and reaches for a place it cannot scratch.
  stagger: {
    snap: 6.5,
    keys: [
      [0, { lean: -0.4, tilt: 0.55, jaw: 1, drop: 0.1, side: 0.12, ...both([0.9, 0.4, -0.9]) }],
      [0.2, { lean: -0.3, tilt: 0.4, jaw: 0.8, blade: -0.5, ...left([0.4, 0.3, -1]) }],
      [0.42, { lean: 0.7, drop: 0.6, tilt: 0, jaw: 0.4 }],
    ],
  },
  yawn: {
    snap: 3,
    keys: [
      [0, {}],
      [0.5, { lean: -0.1, tilt: 0.35, jaw: 0.5, ...both([0.9, 0.2, -0.1]) }],
      [1, { lean: -0.32, tilt: 0.55, jaw: 1, drop: 0, side: 0.12, ...both([1.1, 1.2, -0.2]) }],
      [1.5, { lean: -0.2, tilt: 0.3, jaw: 0.6, side: -0.1, ...both([1.2, 0.3, 0]) }],
      [1.8, { lean: 0.45, tilt: -0.3, jaw: 0.05, drop: 0.35 }],
    ],
  },
  scratch: {
    snap: 5,
    keys: [
      [0, {}],
      [0.3, { side: -0.2, cock: -0.3, tilt: 0.1, ...left([0.3, -0.6, 0.3]) }],
      [0.5, { side: -0.12, cock: -0.3, ...left([0.35, -1, 0.35]) }],
      [0.7, { side: -0.2, cock: -0.35, jaw: 0.2, ...left([0.3, -0.6, 0.3]) }],
      [0.9, { side: -0.12, cock: -0.3, ...left([0.35, -1, 0.35]) }],
      [1.1, { side: -0.2, cock: -0.35, jaw: 0.3, ...left([0.3, -0.6, 0.3]) }],
      [1.4, { cock: 0.1 }],
    ],
  },
}
// Thin, precise and a little vain.
const stalkerClips: Clips = {
  land: {
    snap: 7,
    keys: [
      [0, { drop: 1.05, lean: 0.95, tilt: 0.2, gun: 0.6, ...left([1.1, -0.3, 0.2]) }],
      [0.18, { drop: 0.9, lean: 0.75, gun: 0.5, ...left([0.8, -0.9, 0.5]) }],
    ],
  },
  // Rushed. All dignity gone.
  flail: {
    snap: 8,
    keys: [
      [0, { lean: -0.3, tilt: 0.4, jaw: 0.9, gun: 1.2, ...both([1.4, 0.8, 0.2]) }],
      [
        0.16,
        { lean: -0.2, jaw: 0.9, gun: 0.7, ...right([1.3, 1.2, -0.4]), ...left([1.3, -0.3, 0.6]) },
      ],
      [
        0.32,
        { lean: 0, jaw: 0.8, gun: 1.2, ...right([1.3, -0.3, 0.6]), ...left([1.3, 1.2, -0.4]) },
      ],
      [
        0.48,
        { lean: 0.3, jaw: 0.6, gun: 0.8, ...right([1.2, 1, -0.2]), ...left([1.3, -0.2, 0.4]) },
      ],
    ],
  },
  stagger: {
    snap: 8,
    keys: [
      [0, { lean: -0.45, side: 0.35, tilt: 0.4, jaw: 0.7, gun: 1, ...both([1.2, 0.4, 0]) }],
      [0.24, { lean: 0.6, side: -0.15, drop: 0.8, jaw: 0.4, ...left([0.8, -1, 0.6]) }],
    ],
  },
  // Rifle up, sweeping the far end of the range through the scope.
  scan: {
    snap: 3.2,
    keys: [
      [0, {}],
      [
        0.4,
        {
          drop: 0.3,
          lean: 0.25,
          blade: 0.8,
          look: 0.4,
          cock: 0.18,
          gun: 0,
          ...right([-0.2, -0.2, 0.8]),
          ...left([-0.7, -0.15, 1.6]),
        },
      ],
      [
        1.3,
        {
          drop: 0.3,
          lean: 0.25,
          blade: -0.35,
          look: -0.4,
          cock: 0.18,
          gun: 0,
          ...right([-0.2, -0.2, 0.8]),
          ...left([-0.7, -0.15, 1.6]),
        },
      ],
      [
        1.9,
        {
          drop: 0.25,
          lean: 0.2,
          blade: 0.4,
          look: 0.2,
          cock: 0.18,
          gun: 0,
          ...right([-0.2, -0.2, 0.8]),
          ...left([-0.7, -0.15, 1.6]),
        },
      ],
      [2.3, { cock: -0.2 }],
    ],
  },
  // Wipes the lens and checks its reflection.
  polish: {
    snap: 4.5,
    keys: [
      [0, {}],
      [0.35, { gun: 0.9, tilt: -0.35, ...right([-0.3, -0.5, 1]), ...left([-0.3, 0, 1]) }],
      [0.6, { gun: 0.9, tilt: -0.35, ...right([-0.3, -0.5, 1]), ...left([-0.2, 0.2, 1]) }],
      [0.85, { gun: 0.9, tilt: -0.35, ...right([-0.3, -0.5, 1]), ...left([-0.4, 0, 1]) }],
      [
        1.15,
        { gun: 1.1, tilt: -0.1, cock: 0.4, ...right([-0.3, -0.1, 1.1]), ...left([0.5, -1, 0.2]) },
      ],
      [1.7, { cock: 0.2 }],
    ],
  },
}
const infectedClips: Clips = {
  // Pushed up by something that has never had arms. The head comes last.
  rise: {
    snap: 5,
    keys: [
      [0, { lean: 1.1, drop: 1, tilt: -0.9, cock: 0.9, ...both([0.5, -1.4, 0.8]) }],
      [0.45, { lean: 1.2, drop: 0.7, tilt: -0.9, cock: 0.9, side: 0.4, ...both([0.9, -1.2, 0.2]) }],
      [0.8, { lean: 0.9, drop: 0.25, tilt: -0.8, side: -0.3, ...both([0.3, -1.8, 0.3]) }],
      [1.1, { lean: -0.2, drop: 0.1, tilt: 0.6, cock: -0.6, jaw: 1, ...both([1.1, -0.6, -0.2]) }],
      [1.35, { lean: 0.3, drop: 0.3, tilt: 0.3, jaw: 0.9 }],
    ],
  },
  screech: {
    snap: 6,
    keys: [
      [0, { lean: 0.8, drop: 0.7, tilt: -0.4, jaw: 0.1 }],
      [0.18, { lean: -0.45, drop: 0.05, tilt: 0.7, jaw: 1, ...both([1.2, -0.1, -0.5]) }],
      [0.65, { lean: -0.3, drop: 0.15, tilt: 0.6, jaw: 0.95, ...both([1.25, 0.1, -0.4]) }],
    ],
  },
  twitch: {
    snap: 9,
    keys: [
      [0, {}],
      [0.12, { cock: -0.9, side: 0.35, jaw: 0.8 }],
      [0.24, { cock: 0.8, side: -0.1, jaw: 0.2 }],
      [0.6, { cock: 0.7 }],
      [0.7, { cock: -0.7, look: 0.8, ...right([0.9, -0.4, 0.3]) }],
      [0.85, { cock: 0.5, look: -0.3 }],
    ],
  },
  stagger: {
    snap: 7,
    keys: [
      [0, { lean: -0.6, tilt: 0.7, side: 0.4, jaw: 0.6, ...both([1.1, -0.6, -0.6]) }],
      [0.3, { lean: 0.9, drop: 0.8, side: -0.2, ...both([0.4, -1.4, 0.9]) }],
    ],
  },
  wake: {
    snap: 5,
    keys: [
      [0, { drop: 1, tilt: -0.5 }],
      [0.4, { drop: 0.3, lean: 0.9, cock: 0.9, tilt: -0.7 }],
      [0.65, { drop: 0.1, lean: -0.2, tilt: 0.5, jaw: 0.9 }],
    ],
  },
}
const clipBooks: Record<Biped, Clips> = {
  infected: infectedClips,
  squeaker: squeakerClips,
  alpha: alphaClips,
  bulwark: bulwarkClips,
  crusher: crusherClips,
  stalker: stalkerClips,
}
const still: Clip = { snap: 4, keys: [[0, {}]] }
const clipOf = (kind: Biped, gesture: Gesture) => clipBooks[kind][gesture] ?? still
export const snapOf = (kind: Biped, gesture: Gesture) => clipOf(kind, gesture).snap

const smooth = (u: number) => u * u * (3 - 2 * u)
/** Writes the pose a gesture asks for at this moment over a copy of its base. */
export function play(kind: Biped, gesture: Gesture, age: number, pose: Pose) {
  const { keys } = clipOf(kind, gesture)
  const { time } = gestures[gesture]
  let next = keys.findIndex(([at]) => at > age)
  if (next === -1) next = keys.length
  const [from, before] = keys[Math.max(0, next - 1)]
  const [to, after]: Key = keys[next] ?? [time, {}]
  const u = to > from ? smooth(Math.min(1, Math.max(0, (age - from) / (to - from)))) : 1
  for (const key of channels) {
    const base = pose[key]
    const a = before[key] ?? base,
      b = after[key] ?? base
    pose[key] = a + (b - a) * u
  }
}

/** How a gait distributes one stride. Distances are arena units. */
export type Gait = {
  /** Step length at rest and what each unit of speed adds. */
  step: number
  reach: number
  /** Share of the stride a foot spends on the ground. */
  duty: number
  lift: number
  bounce: number
  /** Tip over the standing foot, turn the hips, and swing the arms. */
  roll: number
  twist: number
  swing: number
  /** Extra forward lean at full speed. */
  lean: number
  /** Both feet leave together. */
  hop?: boolean
}
export const gaits = {
  waddle: {
    step: 0.26,
    reach: 0.1,
    duty: 0.6,
    lift: 0.16,
    bounce: 0.04,
    roll: 0.17,
    twist: 0.2,
    swing: 0.4,
    lean: 0,
  },
  scurry: {
    step: 0.26,
    reach: 0.075,
    duty: 0.48,
    lift: 0.22,
    bounce: 0.06,
    roll: 0.11,
    twist: 0.26,
    swing: 0.55,
    lean: 0.2,
  },
  panic: {
    step: 0.34,
    reach: 0.085,
    duty: 0.4,
    lift: 0.36,
    bounce: 0.11,
    roll: 0.24,
    twist: 0.3,
    swing: 0.2,
    lean: 0.12,
  },
  // Falls forward and catches itself, every single step.
  lurch: {
    step: 0.42,
    reach: 0.085,
    duty: 0.46,
    lift: 0.26,
    bounce: 0.1,
    roll: 0.26,
    twist: 0.34,
    swing: 0.12,
    lean: 0.22,
  },
  scoot: {
    step: 0.5,
    reach: 0.06,
    duty: 0.34,
    lift: 0.1,
    bounce: 0.3,
    roll: 0,
    twist: 0,
    swing: 0,
    lean: 0.1,
    hop: true,
  },
  creep: {
    step: 0.2,
    reach: 0.09,
    duty: 0.66,
    lift: 0.1,
    bounce: 0.015,
    roll: 0.08,
    twist: 0.12,
    swing: 0.1,
    lean: 0,
  },
  prowl: {
    step: 0.5,
    reach: 0.17,
    duty: 0.63,
    lift: 0.26,
    bounce: 0.03,
    roll: 0.07,
    twist: 0.2,
    swing: 0.4,
    lean: 0.05,
  },
  strafe: {
    step: 0.42,
    reach: 0.11,
    duty: 0.55,
    lift: 0.22,
    bounce: 0.05,
    roll: 0.05,
    twist: 0.12,
    swing: 0.12,
    lean: 0.05,
  },
  run: {
    step: 0.62,
    reach: 0.13,
    duty: 0.43,
    lift: 0.4,
    bounce: 0.11,
    roll: 0.06,
    twist: 0.22,
    swing: 0.5,
    lean: 0.2,
  },
  rampage: {
    step: 0.8,
    reach: 0.14,
    duty: 0.37,
    lift: 0.5,
    bounce: 0.18,
    roll: 0.12,
    twist: 0.36,
    swing: 0.75,
    lean: 0.12,
  },
  // The Bulwark never lifts a foot higher than it has to.
  trudge: {
    step: 0.32,
    reach: 0.12,
    duty: 0.66,
    lift: 0.14,
    bounce: 0.045,
    roll: 0.1,
    twist: 0.1,
    swing: 0.08,
    lean: 0,
  },
  lumber: {
    step: 0.75,
    reach: 0.2,
    duty: 0.64,
    lift: 0.28,
    bounce: 0.08,
    roll: 0.13,
    twist: 0.18,
    swing: 0.4,
    lean: 0,
  },
  bull: {
    step: 0.95,
    reach: 0.14,
    duty: 0.44,
    lift: 0.4,
    bounce: 0.2,
    roll: 0.12,
    twist: 0.26,
    swing: 0.3,
    lean: 0.12,
  },
  lope: {
    step: 0.6,
    reach: 0.16,
    duty: 0.52,
    lift: 0.36,
    bounce: 0.07,
    roll: 0.04,
    twist: 0.2,
    swing: 0.3,
    lean: 0.12,
  },
} satisfies Record<string, Gait>
export type GaitName = keyof typeof gaits

const heavies: Record<
  Exclude<Biped, 'squeaker' | 'infected' | 'alpha'>,
  [calm: GaitName, fast: GaitName]
> = {
  bulwark: ['trudge', 'scurry'],
  crusher: ['lumber', 'bull'],
  stalker: ['lope', 'lope'],
}
export function gaitFor(kind: Biped, action: Action, move: Move, speed: number): GaitName {
  if (kind === 'infected') return speed > 3 ? 'lurch' : 'waddle'
  if (kind === 'squeaker') {
    if (action === 'flee' || action === 'martyr') return 'panic'
    if (move === 'scoot') return 'scoot'
    if (action === 'peek') return 'creep'
    return speed > 3.4 ? 'scurry' : 'waddle'
  }
  if (kind === 'alpha') {
    if (action === 'charge') return 'rampage'
    if (move !== 'walk') return 'strafe'
    return speed > 5.2 ? 'run' : 'prowl'
  }
  const [calm, fast] = heavies[kind]
  return speed > 5 ? fast : calm
}
