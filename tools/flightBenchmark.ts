// Run through rust/benchmark.sh so native and browser implementations
// must produce the same checksum as the pre-port TypeScript reference.
import { input, pilot, pt } from '../src/arena.ts'
import * as flight from '../src/jetpack.ts'
import * as reference from '../tests/jetpackReference.ts'

function replay(kernel: typeof flight, ticks: number) {
  const dt = 1 / 60
  const p = pilot(0, 0, 'Bench', false, 42, 42, pt())
  const controls = input()
  let sum = 0
  for (let i = 0; i < ticks; i++) {
    const phase = i % 480
    controls.jump = phase === 0 || phase === 400
    controls.fly = phase < 220
    const held = kernel.jump(p, controls, dt, 0)
    kernel.jetThrust(p, held, dt, i % 997 < 140)
    p.p.y += p.v.y * dt
    if (p.p.y <= 0) {
      p.p.y = 0
      p.v.y = 0
      kernel.refuel(p, held, dt)
    }
    sum += p.p.y + p.v.y + p.fuel + p.jumpTime + p.jumpGrace + p.jumpBuffer
  }
  return sum
}

function measure(label: string, kernel: typeof flight) {
  replay(kernel, 100_000)
  const start = performance.now()
  const sum = replay(kernel, 1_000_000)
  const ms = performance.now() - start
  console.log(label, ms.toFixed(2), 'ms')
  return sum
}

const oracle = measure('TypeScript  ', reference)
const wasm = measure('Rust WASM   ', flight)
const native = Number(process.argv[2])
if (oracle !== wasm || native !== wasm) {
  throw new Error('Divergent flight replay ' + JSON.stringify({ oracle, wasm, native }))
}
console.log('Matched 1,000,000-tick flight replay checksum', oracle)
