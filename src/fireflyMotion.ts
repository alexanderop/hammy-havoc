import { gear } from './equipment'

// Driven by the current frame, so a late room snapshot, interrupted reload or
// swap can go straight to the right pose without replaying missed events.
function ease(x: number, lo: number, hi: number) {
  const u = Math.min(1, Math.max(0, (x - lo) / (hi - lo)))
  return u * u * (3 - 2 * u)
}

export const sealAt = 0.69
export function fireflyMotion(reload: number, age: number, carried = false) {
  // Fast push, slower shoulder recovery and a small undershoot.
  const recoil =
    (0.32 + 0.68 * ease(age, 0, 0.055)) * (1 - ease(age, 0.055, 0.27)) -
    0.12 * (ease(age, 0.19, 0.29) - ease(age, 0.29, 0.46))
  const turn = ease(age, 0.115, 0.48) + 0.023 * (ease(age, 0.4, 0.48) - ease(age, 0.48, 0.58))
  const lift = ease(reload, 0.045, 0.235) - ease(reload, 0.76, 1)
  const reach = ease(reload, 0.055, 0.23) - ease(reload, 0.74, 0.95)
  const pull = ease(reload, 0.235, 0.41) - ease(reload, 0.53, sealAt)
  const dip = ease(reload, 0.32, 0.47) - ease(reload, 0.49, 0.61)
  const snap = ease(reload, 0.635, sealAt) - ease(reload, sealAt, 0.78)
  return {
    recoil,
    turn,
    lift,
    reach,
    snap,
    // The full-body rig holds the launcher diagonally across the chest.
    // Bring the pod around the torso instead of pulling it into the shoulder.
    x: carried ? -0.23 * pull : -0.55 * pull - 0.18 * dip,
    y: -0.09 * pull - (carried ? 0.7 : 0.96) * dip,
    z: carried ? -0.43 * pull - 0.31 * dip : 0.21 * pull + 0.13 * dip,
    twist: 0.13 * pull + 0.32 * dip,
  }
}

export function fireflyPreview(time: number) {
  const { delay, reload } = gear.rocket
  const t = (time % (3.6 + delay + reload)) - 1.5
  if (t < 0 || t >= delay + reload) return { ammo: 2, age: Infinity, reload: 0 }
  if (t < delay) return { ammo: 1, age: t, reload: 0 }
  return { ammo: 0, age: t - delay, reload: (t - delay) / reload }
}
