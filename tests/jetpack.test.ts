import { expect, it } from 'vitest'
import { input, pilot, pt } from '../src/arena'
import * as flight from '../src/jetpack'
import * as reference from './jetpackReference'

it('uses the same flight settings in the HUD and simulation', () => {
  expect(flight.thrustSeconds).toBe(reference.thrustSeconds)
  expect(flight.refillSeconds).toBe(reference.refillSeconds)
  expect(flight.jetCeiling).toBe(reference.jetCeiling)
  expect(flight.ledgeGrace).toBe(reference.ledgeGrace)
})

it('matches the TypeScript flight rules at jump, gravity and fuel boundaries', () => {
  const wasm = pilot(0, 0, 'Wasm', false, 42, 42, pt())
  const ts = structuredClone(wasm)
  const controls = input()
  const speeds = [-24, -2, 0, 1, 9.5]
  const heights = [0, 0.18, 0.181, 13, 13.01]
  const fuel = [0, 1, 80, 99.9, 100]
  for (let n = 0; n < 2500; n++) {
    const dt = [1 / 60, 1 / 120, 1 / 30][n % 3]
    const floor = n % 2
    wasm.p.y = ts.p.y = heights[n % heights.length] + floor
    wasm.v.y = ts.v.y = speeds[Math.floor(n / 5) % speeds.length]
    wasm.fuel = ts.fuel = fuel[Math.floor(n / 25) % fuel.length]
    wasm.jetLocked = ts.jetLocked = n % 7 === 0
    controls.jump = n % 4 === 1
    controls.fly = n % 6 < 4
    const thrust = flight.jump(wasm, controls, dt, floor)
    expect(thrust).toBe(reference.jump(ts, controls, dt, floor))
    flight.jetThrust(wasm, thrust, dt, n % 2 === 0)
    reference.jetThrust(ts, thrust, dt, n % 2 === 0)
    if (wasm.p.y === floor) {
      flight.refuel(wasm, thrust, dt)
      reference.refuel(ts, thrust, dt)
    }
    expect([
      wasm.jumpTime,
      wasm.jumpGrace,
      wasm.jumpBuffer,
      wasm.v.y,
      wasm.fuel,
      wasm.jet,
      wasm.jetLocked,
    ]).toEqual([ts.jumpTime, ts.jumpGrace, ts.jumpBuffer, ts.v.y, ts.fuel, ts.jet, ts.jetLocked])
  }
})
