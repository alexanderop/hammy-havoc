import type { Input, Pilot } from './arena.ts'
import { flightBytes } from './sim/flightBytes.ts'

type Flight = WebAssembly.Exports & {
  memory: WebAssembly.Memory
  init(): number
  jump(
    time: number,
    grace: number,
    buffer: number,
    speed: number,
    height: number,
    pressed: boolean,
    held: boolean,
    dt: number,
  ): number
  thrust(
    fuel: number,
    locked: boolean,
    y: number,
    speed: number,
    held: boolean,
    dt: number,
    lowGravity: boolean,
  ): number
  refuel(fuel: number, locked: boolean, active: boolean, held: boolean, dt: number): number
}

function isFlight(api: WebAssembly.Exports): api is Flight {
  return (
    api['memory'] instanceof WebAssembly.Memory &&
    typeof api['init'] === 'function' &&
    api['init'].length === 0 &&
    typeof api['jump'] === 'function' &&
    api['jump'].length === 8 &&
    typeof api['thrust'] === 'function' &&
    api['thrust'].length === 7 &&
    typeof api['refuel'] === 'function' &&
    api['refuel'].length === 5
  )
}

function loadFlight() {
  const bytes = Uint8Array.from(atob(flightBytes), (c) => c.codePointAt(0)!)
  const { exports } = new WebAssembly.Instance(new WebAssembly.Module(bytes))
  if (!isFlight(exports)) throw new Error('Incompatible flight simulation')
  return exports
}

const flight = loadFlight()
// The module has no imports, async calls or memory growth. Read each
// result immediately, before the next pilot reuses the four slots.
const result = new Float64Array(flight.memory.buffer, flight.init(), 4)
export const [thrustSeconds, refillSeconds, jetCeiling, ledgeGrace] = result

export function jump(p: Pilot, input: Input, dt: number, floor: number) {
  const thrust = flight.jump(
    p.jumpTime,
    p.jumpGrace,
    p.jumpBuffer,
    p.v.y,
    p.p.y - floor,
    input.jump,
    input.fly,
    dt,
  )
  p.jumpTime = result[0]
  p.jumpGrace = result[1]
  p.jumpBuffer = result[2]
  p.v.y = result[3]
  return Boolean(thrust)
}

export function jetThrust(p: Pilot, held: boolean, dt: number, lowGravity = false) {
  p.jet = Boolean(flight.thrust(p.fuel, p.jetLocked, p.p.y, p.v.y, held, dt, lowGravity))
  p.fuel = result[0]
  p.v.y = result[1]
  p.jetLocked = Boolean(result[2])
}

// Ground contact is resolved by the caller after movement and collisions.
export function refuel(p: Pilot, held: boolean, dt: number) {
  p.jetLocked = Boolean(flight.refuel(p.fuel, p.jetLocked, p.jet, held, dt))
  p.fuel = result[0]
}
