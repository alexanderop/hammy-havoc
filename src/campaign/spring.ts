export type Sprung = { at: number; rate: number }
export const still = (at = 0): Sprung => ({ at, rate: 0 })
const substep = 1 / 120

/** Damped spring with fixed substeps, so slow motion and 30 FPS look the same. */
export function settle(
  s: Sprung,
  target: number,
  [hertz, damping]: [hertz: number, damping: number],
  dt: number,
) {
  const stiff = (2 * Math.PI * hertz) ** 2,
    drag = 4 * Math.PI * damping * hertz
  for (let left = dt; left > 0; left -= substep) {
    const step = Math.min(left, substep)
    s.rate += ((target - s.at) * stiff - s.rate * drag) * step
    s.at += s.rate * step
  }
  return s.at
}
