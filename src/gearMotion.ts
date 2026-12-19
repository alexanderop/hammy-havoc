import { bash, gear, type Slot, type Weapon } from './equipment'

function ease(t: number, from: number, to: number) {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)))
  return x * x * (3 - 2 * x)
}

export const pipSeat = 0.58
// The Pip's springy outer shell leads the wrist. The amber cell stays with
// the support glove until the seat cue, even on a late multiplayer snapshot.
export function pipMotion(reload: number, age: number, empty: boolean, swapTime = 0) {
  // Rise from below the frame, overshoot by a few degrees and then settle.
  const draw =
    ease(swapTime, 0.041, 0.23) - 0.075 * (ease(swapTime, 0, 0.04) - ease(swapTime, 0.04, 0.085))
  const snap = (0.25 + 0.75 * ease(age, 0, 0.044)) * (1 - ease(age, 0.044, 0.132))
  const settle = ease(age, 0.09, 0.135) - ease(age, 0.135, 0.19)
  const open = empty ? 1 - ease(reload, 0.74, 0.8) : 0
  const shell = Math.max(open, (0.37 + 0.63 * ease(age, 0, 0.027)) * (1 - ease(age, 0.032, 0.083)))
  const turn = ease(reload, 0, 0.22) - ease(reload, 0.67, 1)
  const reach = ease(reload, 0.04, 0.19) - ease(reload, 0.63, 0.91)
  const pull = ease(reload, 0.18, 0.34) - ease(reload, 0.4, pipSeat)
  const seat = ease(reload, 0.53, pipSeat) - ease(reload, pipSeat, 0.68)
  const flip = empty ? ease(reload, 0.6, 0.735) - ease(reload, 0.765, 0.93) : 0
  return { draw, kick: snap - 0.13 * settle, shell, turn, reach, pull, seat, flip }
}

// A short wind-up, contact and follow-through. The compact Pip sweeps up,
// long rigs turn across the screen and the heavy pod takes longer to settle.
const arcs = {
  pistol: { yaw: 0.42, pitch: 0.86, roll: -0.32, settle: 0.38 },
  arc: { yaw: 1.03, pitch: 0.25, roll: -0.35, settle: 0.43 },
  thorn: { yaw: 0.59, pitch: 0.95, roll: -0.27, settle: 0.4 },
  striker: { yaw: 0.94, pitch: 0.24, roll: -0.52, settle: 0.41 },
  pulse: { yaw: 1.04, pitch: 0.18, roll: -0.46, settle: 0.42 },
  shotgun: { yaw: 0.86, pitch: 0.31, roll: -0.57, settle: 0.45 },
  sniper: { yaw: 1.18, pitch: 0.13, roll: -0.31, settle: 0.46 },
  rocket: { yaw: 0.76, pitch: 0.14, roll: -0.35, settle: 0.5 },
  bloom: { yaw: 0.84, pitch: 0.26, roll: -0.78, settle: 0.39 },
  flux: { yaw: 0.45, pitch: 0.8, roll: -0.44, settle: 0.39 },
  aurora: { yaw: 0.94, pitch: 0.23, roll: -0.61, settle: 0.41 },
  meteor: { yaw: 0.72, pitch: 0.15, roll: -0.31, settle: 0.5 },
  dragon: { yaw: 0.84, pitch: 0.27, roll: -0.38, settle: 0.48 },
  sword: { yaw: 0.12, pitch: 0.18, roll: 1.26, settle: 0.4 },
} as const
export function bashMotion(kind: Weapon, remaining: number) {
  const t = bash.duration - remaining
  const arc = arcs[kind]
  const wind = ease(t, 0, 0.065) - ease(t, 0.065, bash.contact)
  const drive = ease(t, 0.066, bash.contact) - ease(t, 0.19, arc.settle)
  const follow = ease(t, bash.contact, 0.235) - ease(t, 0.235, arc.settle)
  const swing = drive + 0.32 * follow - 0.23 * wind
  return {
    wind,
    drive,
    follow,
    swing,
    pitch: arc.pitch * swing,
    yaw: arc.yaw * swing,
    roll: arc.roll * swing,
  }
}

export function pipPreview(time: number) {
  const t = (time % 4.5) - 1.05
  const { reload } = gear.pistol
  if (t < 0 || t >= 0.95 + reload) return { ammo: 3, age: Infinity, reload: 0 }
  const shot = Math.min(2, Math.floor(t / 0.32))
  return { ammo: 2 - shot, age: t - shot * 0.32, reload: Math.max(0, (t - 0.95) / reload) }
}

// Slide back into the shoulder before the barrel climbs. The return passes
// through neutral once. Short automatic cycles finish before the next shot.
export function recoilMotion(kind: Weapon, age: number) {
  const duration = Math.min(gear[kind].delay, kind === 'sniper' ? 0.46 : 0.36)
  if (kind === 'sword' || age >= duration) return { push: 0, climb: 0 }
  const t = age / duration
  const peak = Math.min(0.27, 0.052 / duration)
  const push = (0.45 + 0.55 * ease(t, 0, peak * 0.56)) * (1 - ease(t, peak * 0.56, 0.56))
  const lift = (0.12 + 0.88 * ease(t, 0, peak)) * (1 - ease(t, peak, 0.72))
  const rebound = ease(t, 0.52, 0.73) - ease(t, 0.73, 1)
  return { push: push - 0.07 * rebound, climb: lift - 0.115 * rebound }
}

export function carbineReload(t: number) {
  const turn = ease(t, 0, 0.23) - ease(t, 0.72, 0.97)
  const reach = ease(t, 0.06, 0.24) - ease(t, 0.71, 0.93)
  const pull = ease(t, 0.23, 0.39) - ease(t, 0.49, 0.69)
  const seat = ease(t, 0.635, 0.69) - ease(t, 0.69, 0.79)
  // Shared displacement keeps the cell in the palm until the latch closes.
  return {
    turn,
    reach,
    pull,
    seat,
    x: -0.28 * pull,
    y: -0.64 * pull + 0.014 * seat,
    z: 0.13 * pull,
  }
}

// Timed in seconds for firing, fraction of the current reload for handling.
// Sampling the clocks directly also works on the first frame after a room update.
export function stroke(t: number, start: number, peak: number, end: number) {
  return ease(t, start, peak) - ease(t, peak, end)
}

export function popcornMotion(age: number, reload: number, ammo: number, reserve = Infinity) {
  const count = Math.min(reserve, Math.max(0, gear.shotgun.size - ammo))
  const progress = Math.max(0, Math.min(1, (reload - 0.18) / 0.56)) * count
  const loaded = Math.floor(progress)
  const cycle = progress - loaded
  const present = ease(reload, 0, 0.18) - ease(reload, 0.76, 0.97)
  const feed = stroke(cycle, 0.08, 0.69, 1)
  const pump = Math.max(
    ease(age, 0.17, 0.31) - ease(age, 0.375, 0.51),
    stroke(reload, 0.775, 0.86, 0.945),
  )
  return {
    pump,
    present,
    feed,
    insert: progress > 0 && loaded < count && cycle < 0.69,
    rounds: ammo + loaded + Number(cycle >= 0.69),
    lock: stroke(age, 0.44, 0.51, 0.63) + stroke(reload, 0.9, 0.945, 1),
  }
}

export const cometEject = 0.09
export function cometMotion(age: number, reload: number) {
  const present = ease(reload, 0, 0.19) - ease(reload, 0.8, 1)
  const reach = ease(reload, 0.04, 0.2) - ease(reload, 0.57, 0.69)
  const pull = ease(reload, 0.2, 0.34) - ease(reload, 0.405, 0.55)
  const seat = stroke(reload, 0.5, 0.55, 0.63)
  const rack = ease(reload, 0.56, 0.69) - ease(reload, 0.817, 0.955)
  const bolt = stroke(reload, 0.69, 0.79, 0.855)
  return {
    present,
    reach,
    pull,
    seat,
    rack,
    slide: Math.max(bolt, stroke(age, 0.012, cometEject, 0.238)),
    x: -0.29 * pull,
    y: -0.75 * pull + 0.03 * seat,
    z: 0.22 * pull,
    latch: stroke(reload, 0.815, 0.855, 0.935),
  }
}

export function bloomMotion(t: number) {
  const fold = ease(t, 0, 0.2) - ease(t, 0.32, 0.47)
  const flick = stroke(t, 0.22, 0.415, 0.69)
  const catchGrip = stroke(t, 0.58, 0.72, 0.91)
  const open = ease(t, 0.12, 0.35) - ease(t, 0.69, 0.95)
  return { fold, flick, catchGrip, open }
}

export function drawMotion(remaining: number) {
  return ease(remaining, 0.045, 0.23) - 0.07 * stroke(remaining, 0, 0.045, 0.11)
}

// Keep the old model through the first third of a confirmed switch. Run
// between ticks and room packets, but never finish later than the game.
export class SwapMotion {
  private last: Slot | undefined
  private duration = 0
  private handoff = 0
  private elapsed = 0
  private previous = 0
  outgoing: Slot | undefined
  lower = 0
  drawTime = 0

  advance(slot: Slot, remaining: number, dt: number) {
    if (remaining === 0) {
      this.outgoing = undefined
      this.lower = this.drawTime = 0
    } else {
      if (remaining > this.previous || slot.kind !== this.last?.kind) {
        this.duration = remaining
        this.elapsed = 0
        this.outgoing = remaining >= 0.12 ? this.last : undefined
        this.handoff = this.outgoing ? remaining * 0.34 : 0
      } else this.elapsed += dt
      const handoff = this.handoff
      if (this.elapsed >= handoff) this.outgoing = undefined
      this.lower = this.outgoing ? ease(this.elapsed, 0, handoff) : 0
      // The weapon-specific wrist, slide and ignition curves use a 230 ms clock.
      this.drawTime = this.outgoing
        ? 0
        : 0.23 *
          Math.min(1, Math.max(0, (this.duration - this.elapsed) / (this.duration - handoff)))
    }
    this.previous = remaining
    this.last = slot
  }
}

export function carbineRack(t: number) {
  return stroke(t, 0.795, 0.855, 0.906)
}
