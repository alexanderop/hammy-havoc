// Repeated 1/60 s steps can leave a tiny positive remainder on the last tick.
// Keep the tolerance far below one tick so off-grid durations still round up.
const tolerance = 1e-9

export function countdown(remaining: number, dt: number) {
  const next = remaining - dt
  return next > tolerance ? next : 0
}

export function snapSecond(seconds: number) {
  const whole = Math.round(seconds)
  return Math.abs(seconds - whole) < tolerance ? whole : seconds
}
