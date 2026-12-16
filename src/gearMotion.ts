import { bash, gear, type Weapon } from './equipment'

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
    ease(swapTime, 0.041, 0.23) - 0.11 * (ease(swapTime, 0, 0.04) - ease(swapTime, 0.04, 0.085))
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
