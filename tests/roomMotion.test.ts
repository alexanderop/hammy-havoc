import { describe, expect, it } from 'vitest'
import { Game, pt } from '../src/game'
import { grenade } from '../src/equipment'
import { FootPrediction } from '../src/prediction'
import { RenderMotion } from '../src/renderMotion'

const interval = 1000 / 30
function room() {
  const { state } = new Game({
    players: 2,
    map: 1,
    mode: 0,
    level: 1,
    name: 'Observer',
    skin: 1,
    online: true,
    room: '',
  })
  const guest = state.players[1]
  guest.bot = false
  guest.p = pt()
  guest.v = pt(9)
  guest.pitch = 0
  guest.yaw = Math.PI - 0.1
  const motion = new RenderMotion()
  let previous = structuredClone(state)
  function send(tick: number, jitter = 0) {
    state.time = 180 - tick / 30
    const next = structuredClone(state)
    motion.captureRoom(previous, next, 0, tick * interval + jitter)
    previous = next
  }
  return { guest, send, read: (now: number) => motion.sampleRoom(previous, now).players[1] }
}

describe('observing another player in a room', () => {
  it.each([60, 120])('keeps steady ground speed at %i Hz despite uneven delivery', (fps) => {
    const { guest, send, read } = room()
    const jitter = [0, 1, 13, 0, 8, 3, 0, 15]
    let next = 1,
      x = 0
    for (let frame = 1; frame <= fps * 2; frame++) {
      const now = (frame * 1000) / fps
      if (next * interval + jitter[next % jitter.length] <= now) {
        guest.p.x = next * 0.3
        send(next, jitter[next % jitter.length])
        next++
      }
      const current = read(now).p.x
      if (now > 120) {
        expect(current - x).toBeGreaterThan((0.85 * 9) / fps)
        expect(current - x).toBeLessThan((1.15 * 9) / fps)
      }
      x = current
    }
    expect(read(2500).p.x).toBe(guest.p.x)
    expect(read(2500).v.x).toBe(0)
    expect(guest.v.x).toBe(9)
  })

  it('recovers from updates queued while the arena was loading', () => {
    const { guest, send, read } = room()
    for (let tick = 1; tick <= 20; tick++) {
      guest.p.x = tick * 0.3
      send(tick, Math.max(0, 500 - tick * interval))
    }
    const position = read(20 * interval + 10).p.x
    expect(position).toBeGreaterThan(5.4)
    expect(position).toBeLessThan(6)
    expect(read(20 * interval + 20).p.x).toBeCloseTo(position + 0.09)
  })

  it('never rewinds the actor when a late update follows a stalled frame', () => {
    const { guest, send, read } = room()
    guest.p.x = 0.3
    send(1)
    guest.p.x = 0.6
    send(2)
    expect(read(155).p.x).toBe(0.6)
    guest.p.x = 0.9
    send(3, 80)
    expect(read(180).p.x).toBeGreaterThanOrEqual(0.6)
    expect(read(220).p.x).toBeGreaterThan(0.6)
  })

  it('turns the short way, follows pitch and brakes without overshooting cover', () => {
    const { guest, send, read } = room()
    guest.p.x = 0.04
    guest.v.x = 0
    guest.yaw = -Math.PI + 0.1
    guest.pitch = 0.4
    guest.shield = 17
    send(1)
    const mid = read(50 + interval / 2)
    expect(mid.yaw).toBeCloseTo(Math.PI)
    expect(mid.pitch).toBeCloseTo(0.2)
    expect(mid.v.x).toBeCloseTo(4.5)
    expect(mid.shield).toBe(17)
    for (let ms = 67; ms < 90; ms++) {
      expect(read(ms).p.x).toBeGreaterThanOrEqual(0)
      expect(read(ms).p.x).toBeLessThanOrEqual(0.04)
    }
    expect(read(100).yaw).toBe(guest.yaw)
  })

  it('smooths the offhand independently and immediately honors a stow', () => {
    const { guest, send, read } = room()
    guest.dual = true
    guest.offhand.reload = 1
    send(1)
    guest.offhand.reload = 0.96
    guest.cool = 0.18
    send(2)
    const mid = read(50 + interval * 1.5)
    expect(mid.offhand.reload).toBeCloseTo(0.98)
    expect(mid.cool).toBe(0.18)
    expect(read(50 + interval * 2).offhand.reload).toBeCloseTo(0.96)
    guest.dual = false
    guest.offhand.reload = 0
    send(3)
    expect(read(120).offhand.reload).toBe(0)
  })

  it('holds impact speed until the landing sample and keeps live status', () => {
    const { guest, send, read } = room()
    guest.p.y = 0.25
    guest.v.y = -10
    send(1)
    guest.p.y = guest.v.y = 0
    guest.life = 42
    send(2)
    expect(read(100).p.y).toBeGreaterThan(0)
    expect(read(100).v.y).toBe(-10)
    expect(read(100).life).toBe(42)
    expect(read(117).v.y).toBe(0)
  })

  it('discards history across respawns, gates, seat changes and roster replacements', () => {
    const { guest, send, read } = room()
    let tick = 0
    function snap() {
      guest.p.x += 0.25
      send(++tick)
      expect(read(tick * interval).p.x).toBe(guest.p.x)
    }
    guest.dead = 1
    snap()
    guest.dead = 0
    snap()
    guest.warp = 0.5
    snap()
    guest.ride = 0
    snap()
    guest.ride = -1
    snap()
    guest.bot = true
    snap()
    guest.p.x = 50
    snap()
    guest.p.x = 51
    send(20)
    expect(read(20 * interval).p.x).toBe(51)
  })
})

it('keeps the throwing wrist and grenade on the same timeline between packets, then snaps to a stick', () => {
  const game = new Game({
    players: 2,
    map: 0,
    mode: 0,
    level: 1,
    name: 'Pip',
    skin: 0,
    online: true,
    room: '',
  })
  const { state, inputs } = game
  state.players[0].p = pt()
  state.players[1].bot = false
  game.blocks = []
  inputs[0].grenade = inputs[0].changeBomb = true
  game.step(1 / 60)
  const before = structuredClone(state)
  const motion = new RenderMotion()
  game.step(1 / 60)
  game.step(1 / 60)
  motion.captureRoom(before, state, 0, interval)
  const now = interval * 1.5
  const scene = motion.sampleRoom(state, now)
  const prediction = new FootPrediction()
  prediction.reconcile(state, 0, 0, interval)
  prediction.apply(scene, state, 0, inputs[0], game.blocks, now)
  expect(grenade.duration - scene.players[0].throwTime).toBeCloseTo(1 / 60)
  expect(grenade.fuse - scene.orbs[0].time).toBeCloseTo(1 / 60)
  expect(scene.orbs[0].p.z).toBeCloseTo(state.orbs[0].p.z / 2)
  expect(state.orbs[0].time).toBeCloseTo(grenade.fuse - 2 / 60)
  const stuck = structuredClone(state)
  Object.assign(stuck.orbs[0], { attached: 1, time: 0.72, p: pt(0, 1.37, -1) })
  motion.captureRoom(state, stuck, 0, 2 * interval)
  expect(motion.sampleRoom(stuck, 2 * interval).orbs[0]).toEqual(stuck.orbs[0])
})
