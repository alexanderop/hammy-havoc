import { simulationHz } from '../src/performance'

// Start immediately after activation. Fractional durations expire on the first
// tick that covers the full duration, never on a rounded-down tick.
export function atDeadline<T>(seconds: number, step: (ticks: number) => void, read: () => T) {
  step(Math.ceil(seconds * simulationHz) - 1)
  const before = read()
  step(1)
  const on = read()
  step(1)
  return [before, on, read()]
}
