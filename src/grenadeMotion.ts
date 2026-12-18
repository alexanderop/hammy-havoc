import { grenade } from './equipment'

const ease = (age: number, start: number, end: number) => {
  const x = Math.min(1, Math.max(0, (age - start) / (end - start)))
  return x * x * (3 - 2 * x)
}

export const gripScale = 0.278
export const release = 0.15
export const travelDuration = 0.14
export function throwMotion(remaining: number) {
  const age = grenade.duration - remaining
  const lift = ease(age, 0.024, 0.108)
  const drive = ease(age, 0.095, 0.196)
  const follow = ease(age, 0.175, 0.27)
  const recover = ease(age, 0.235, grenade.recovery)
  const lower = ease(age, 0, 0.14) - recover
  const open = ease(age, release - 0.021, release + 0.041)
  const reach = ease(age, 0, 0.083) - recover
  return { age, lift, drive, follow, lower, open, reach }
}
