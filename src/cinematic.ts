import { add, aim, clamp, pt, trace, type Pilot, type Point, type State } from './arena'
import type { Terrain } from './basinLayout'
import { won } from './flags'
import { outfit } from './wardrobe'
import { rangerFit } from './rangerFit'

// Presentation only. Nothing here feeds the simulation, scoring or input.

/** Seconds the in-world victory shot plays before the results panel opens. */
export const finaleHold = 1.7
/** The finale stops repainting after this many seconds to spare batteries. */
export const finaleLength = 14
/** Seconds the map title card stays on screen after the match clock starts. */
export const introLength = 2.8

const smooth = (x: number) => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t

export type Finale = {
  /** Pilot the camera frames. */
  subject: number
  /** Pilots who perform their wardrobe victory pose. */
  celebrating: ReadonlySet<number>
}

/** Frames the local pilot when they won, otherwise the best-placed living winner. */
export function finaleCast(s: State, id: number): Finale {
  const winners =
    s.winner >= 0
      ? s.players
          .filter((p) => won(s, p.id) && !p.dead && p.ride < 0)
          .sort((a, b) => b.score - a.score || b.kos - a.kos || a.id - b.id)
      : []
  const me = s.players[id]
  const mine = winners.find((p) => p.id === id)
  const fallback = me && !me.dead ? me : s.players.find((p) => !p.dead)
  return {
    subject: (mine ?? winners[0] ?? fallback ?? me).id,
    celebrating: new Set(winners.map((p) => p.id)),
  }
}

/** The pose a celebrating pilot performs, from their saved wardrobe. */
export const victoryPose = (skin: number) => outfit(skin).pose

/**
 * A calm presentation copy of the final state. Pilots stop running, firing and
 * aiming so the frozen last tick doesn't loop a stride or a recoil forever.
 */
export function finaleState(s: State): State {
  return {
    ...s,
    orbs: [],
    players: s.players.map((p) => calm(p)),
  }
}
function calm(p: Pilot): Pilot {
  return {
    ...p,
    v: pt(),
    jet: false,
    sprint: false,
    zoom: false,
    dash: 0,
    dance: 0,
    meleeTime: 0,
    throwTime: 0,
    swapTime: 0,
    slideTime: 0,
    crouched: false,
    grapple: undefined,
    immune: 0,
    nova: undefined,
    cool: 0,
    reload: 0,
    triggerDown: false,
    offhand: { ...p.offhand, cool: 0, reload: 0, triggerDown: false },
  }
}

export type Shot = { eye: Point; focus: Point; fov: number; distance: number }

// Camera headings measured from the way the winner faces. Every offset the shot
// may use stays inside this front cone, so neither the reveal, the drift nor a
// cover fallback can show the pilot's back.
const opening = 0.5
const settle = 0.28
const drift = 0.56
const cone = 0.9
const room = (reveal: number, aspect: number) =>
  mix(3.6, 5.4, reveal) * Math.min(1.7, aspect < 1 ? 1 / Math.max(0.45, aspect) : 1)
const lift = (reveal: number) => mix(0.05, 0.14, reveal)
const center = (subject: Pilot, reveal: number) =>
  add(subject.p, pt(0, rangerFit.height * mix(0.55, 0.5, reveal)))

/**
 * The yaw the presented winner turns to for the finale. It keeps their own
 * heading when the front is open and otherwise turns them toward the clearest
 * side, so a tight corridor still gets a front three-quarter view.
 */
export function finaleFacing(subject: Pilot, blocks: Terrain, aspect: number) {
  const radius = room(1, aspect)
  const focus = center(subject, 1)
  let best = subject.yaw
  let clearest = -1
  for (let i = 0; i < 16; i++) {
    const facing = subject.yaw + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 8)
    // The reveal opens on one side of the face and drifts across to the other.
    const clear = Math.min(
      ...[opening, settle, settle - drift].map((offset) =>
        trace(focus, aim(facing + offset, lift(1)), blocks, radius, 0.24),
      ),
    )
    if (clear > clearest + 0.05) {
      best = facing
      clearest = clear
    }
    if (clear >= radius * 0.92) break
  }
  return best
}

/**
 * A short push-out reveal that settles into a slow drift across the subject's
 * front. `facing` is the yaw the subject is drawn with, from `finaleFacing`.
 * `still` skips the move for players who prefer reduced motion. Walls pull the
 * camera in rather than letting it clip through cover, and the lens widens
 * to keep the pilot framed.
 */
export function finaleShot(
  subject: Pilot,
  facing: number,
  age: number,
  blocks: Terrain,
  aspect: number,
  still: boolean,
): Shot {
  const reveal = still ? 1 : smooth(age / 2.2)
  const sweep = still ? 0 : drift * Math.tanh(0.2 * Math.max(0, age - 2.2))
  const radius = room(reveal, aspect)
  const focus = center(subject, reveal)
  const offset = mix(opening, settle, reveal) - sweep
  let distance = 0
  let dir = aim(facing + offset, lift(reveal))
  for (const turn of [0, -0.3, 0.3, -0.6, 0.6, -0.9, 0.9]) {
    if (Math.abs(offset + turn) > cone) continue
    const ray = aim(facing + offset + turn, lift(reveal))
    const clear = trace(focus, ray, blocks, radius, 0.24)
    if (clear > distance + 0.05) {
      dir = ray
      distance = clear
    }
    if (clear >= radius * 0.92) break
  }
  distance = Math.max(0.9, distance - 0.15)
  // Widen the lens when cover pulls the camera in so the whole pilot stays
  // between the letterbox bars.
  const frame = rangerFit.height * mix(0.7, 0.82, reveal)
  const fov = clamp((2 * Math.atan2(frame, distance) * 180) / Math.PI, 30, 96)
  return { eye: add(focus, dir, distance), focus, fov, distance }
}
