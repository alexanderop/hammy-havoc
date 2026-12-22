// Shared by the simulation, which waits for a performance to finish, and the
// view, which plays it. Times are in seconds.
type Timing = {
  time: number
  /** How long the feet are locked. */
  rooted: number
}
export const gestures = {
  // First sight, wake-ups and shouts.
  alarm: { time: 0.8, rooted: 0.62 },
  wake: { time: 0.85, rooted: 0.7 },
  roar: { time: 1.35, rooted: 0.95 },
  order: { time: 1.05, rooted: 0.3 },
  point: { time: 0.95, rooted: 0.35 },
  // Hits.
  stun: { time: 0.75, rooted: 0.6 },
  stagger: { time: 0.55, rooted: 0.42 },
  stumble: { time: 1.35, rooted: 1.2 },
  // Heavies announce themselves.
  bang: { time: 1.1, rooted: 0.9 },
  thump: { time: 1.25, rooted: 1 },
  // A Stalker touching down, and leaving in a hurry.
  land: { time: 0.5, rooted: 0.32 },
  flail: { time: 0.7, rooted: 0 },
  // A body that should have stayed down.
  rise: { time: 1.5, rooted: 1.35 },
  screech: { time: 0.9, rooted: 0.7 },
  // Nobody is watching.
  sniff: { time: 2.3, rooted: 2 },
  flex: { time: 1.9, rooted: 1.6 },
  scratch: { time: 1.7, rooted: 1.5 },
  peer: { time: 2.1, rooted: 1.9 },
  fumble: { time: 1.6, rooted: 1.4 },
  polish: { time: 2, rooted: 1.8 },
  yawn: { time: 2.4, rooted: 2.1 },
  scan: { time: 2.6, rooted: 2.3 },
  twitch: { time: 1.4, rooted: 1.1 },
  // The player went down.
  laugh: { time: 2, rooted: 1.8 },
  cheer: { time: 1.9, rooted: 1.8 },
} satisfies Record<string, Timing>
export type Gesture = keyof typeof gestures

/** Seconds from the start of a slam to the blow, and to the end of the follow-through. */
export const slams = {
  bulwark: { blow: 0.45, time: 1.1 },
  crusher: { blow: 0.8, time: 1.1 },
}
/** How far a Crusher's shockwave runs along the ground. */
export const shockwave = 5.6
