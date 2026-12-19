import { expect, it } from 'vitest'
import { simulationHz } from '../src/performance'
import { countdown } from '../src/sim/time'

it(
  'expires timers on the first tick covering the full duration',
  { repeats: 199, shrink: true },
  ({ random }) => {
    // Compute the expected deadline with integer milliseconds, independently of
    // the repeated subtraction used by the simulation.
    const milliseconds = random.int(1, 60_000)
    const ticks = Math.ceil((milliseconds * simulationHz) / 1000)
    const dt = 1 / simulationHz
    let remaining = milliseconds / 1000
    for (let n = 1; n < ticks; n++) remaining = countdown(remaining, dt)
    expect(remaining).toBeGreaterThan(0)
    remaining = countdown(remaining, dt)
    expect(remaining).toBe(0)
    expect(countdown(remaining, dt)).toBe(0)
  },
)
