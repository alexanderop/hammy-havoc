import { describe, expect, it } from 'vitest'
import { Game, pt } from '../src/game'
import { RenderMotion } from '../src/renderMotion'

function session() {
  const match = new Game({
    map: 0,
    players: 2,
    level: 1,
    mode: 0,
    skin: 5,
    name: 'Pip',
    online: false,
    room: '',
  })
  match.blocks = []
  match.state.players.length = 1
  const p = match.state.players[0]
  p.p = pt()
  const i = match.inputs[0]
  const step = (frames = 1) => {
    for (let n = 0; n < frames; n++) match.step(1 / 60)
  }
  function tap() {
    i.jump = i.fly = true
    step()
    i.fly = false
  }
  return { match, p, i, step, tap }
}

describe('on foot', () => {
  it('jumps without using thrust and carries takeoff speed before steering back', () => {
    const { p, i, step, tap } = session()
    i.forward = 1
    step(16)
    tap()
    i.forward = 0
    step(21)
    expect(p.p.y).toBeGreaterThan(1.8)
    expect(p.p.y).toBeLessThan(2)
    expect(p.v.z).toBeLessThan(-5)
    i.forward = -1
    step(12)
    expect(p.v.z).toBeGreaterThan(4)
    step(14)
    expect(p.p.y).toBe(0)
    expect(p.fuel).toBe(100)
  })
  it('gives a fresh tap just after a ledge or just before contact a single jump', () => {
    const { match, p, i, step, tap } = session()
    match.blocks = [{ x: 0, z: 0, w: 2, d: 2, h: 2 }]
    p.p.y = 2
    i.forward = 1
    step(16)
    expect(p.p.y).toBeLessThan(2)
    tap()
    expect(p.v.y).toBeGreaterThan(9)
    i.forward = 0
    step(51)
    expect(p.p.y).toBeGreaterThan(0)
    expect(p.v.y).toBeLessThan(-7)
    tap()
    step(8)
    expect(p.v.y).toBeGreaterThan(5)
    expect(p.jet).toBe(false)
    expect(p.fuel).toBe(100)
    step(60)
    expect(p.p.y).toBe(0)
  })
  it('hands off a held jump to the finite pack, then requires a release', () => {
    const { p, i, step } = session()
    i.fly = i.jump = true
    step(9)
    expect(p.fuel).toBe(100)
    step(5)
    expect(p.jet).toBe(true)
    step(87)
    expect(p.fuel).toBe(0)
    expect(p.jetLocked).toBe(true)
    step(275)
    expect(p.p.y).toBe(0)
    expect(p.fuel).toBe(100)
    expect(p.jetLocked).toBe(true)
    i.fly = false
    step()
    expect(p.jetLocked).toBe(false)
  })
  it('keeps airborne taps responsive high above the landing surface', () => {
    const { p, tap } = session()
    p.p.y = 9
    p.v.y = -12
    tap()
    expect(p.jet).toBe(true)
    expect(p.v.y).toBeGreaterThan(-12)
  })
  it('brakes and counter-strafes without a long skid or diagonal speed bonus', () => {
    const { p, i, step } = session()
    i.right = i.forward = 1
    step(22)
    expect(Math.hypot(p.v.x, p.v.z)).toBeCloseTo(8.7, 2)
    i.right = -1
    i.forward = 0
    step(2)
    expect(p.v.x).toBeLessThan(-3)
    i.right = 0
    step(7)
    expect(Math.hypot(p.v.x, p.v.z)).toBeLessThan(0.1)
  })
  it('sustains sprint without repeated dash impulses and lowers speed when aiming', () => {
    const { p, i, step } = session()
    i.dash = true
    i.forward = 1
    step()
    expect(p.v.z).toBe(-32)
    step(136)
    expect(p.sprint).toBe(true)
    expect(p.dash).toBe(0)
    expect(p.v.z).toBeCloseTo(-11.6)
    i.zoom = true
    step(10)
    expect(p.sprint).toBe(false)
    expect(p.v.z).toBeCloseTo(-8.7, 1)
  })
  it('smooths the local room camera between snapshots without delaying teleports', () => {
    const { match, p, i, step } = session()
    const before = structuredClone(match.state)
    i.forward = 1
    step(2)
    const motion = new RenderMotion()
    motion.captureRoom(before, match.state, 0)
    expect(motion.sample(match.state, 0.5).players[0].p.z).toBeCloseTo(p.p.z / 2)
    p.p.z = 16
    expect(motion.sample(match.state, 0.5).players[0].p.z).toBe(16)
  })
})

it('slides from a sprint, stays under low cover, then stands after clearing it', () => {
  const { match, p, i, step } = session()
  i.dash = true
  i.forward = 1
  step(40)
  i.dash = false
  i.crouch = true
  step()
  expect(p.slideTime).toBeGreaterThan(0)
  expect(-p.v.z).toBeGreaterThan(11)
  match.blocks = [{ x: 0, z: p.p.z, w: 5, d: 2, bottom: 2.1, h: 3 }]
  i.crouch = false
  step()
  expect(p.crouched).toBe(true)
  step(45)
  expect(p.crouched).toBe(false)
})
it('can tuck legs over a lip higher than a normal jump', () => {
  const { match, p, i, step, tap } = session()
  match.blocks = [{ x: 0, z: -4, w: 5, d: 2, h: 2.4 }]
  i.forward = 1
  tap()
  step(15)
  i.crouch = true
  step(25)
  expect(p.p.y).toBe(2.4)
})
it('sends a descending pilot back up a gravity lift unless tethered below', () => {
  for (const hooked of [false, true]) {
    const { match, p, step } = session()
    match.blocks = [
      { kind: 'board', gravityLift: true, launch: pt(0, 18), x: 0, z: 0, w: 4, d: 4, h: 0.2 },
    ]
    p.p.y = 4
    p.v.y = -3
    if (hooked)
      p.grapple = { kind: 'surface', index: 0, at: pt(0, 0.2), age: 0.2, flight: 0.1, released: 0 }
    step(2)
    expect(p.v.y > 0).toBe(!hooked)
  }
})
