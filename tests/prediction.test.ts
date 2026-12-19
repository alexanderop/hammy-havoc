import { describe, expect, it } from 'vitest'
import { Game, input, pt, type State } from '../src/game'
import { FootPrediction } from '../src/prediction'

const tick = 1000 / 60

function room() {
  const game = new Game({
    players: 2,
    name: 'Observer',
    level: 1,
    room: 'ROOMS',
    mode: 0,
    map: 1,
    online: true,
    skin: 1,
  })
  const { state } = game
  const local = state.players[1]
  local.bot = false
  local.p = pt()
  local.yaw = 0
  game.blocks = []
  state.vehicles = []
  const prediction = new FootPrediction()
  const control = { ...input(), forward: 1 }
  function draw(now: number) {
    const scene = { ...state, players: state.players.slice() }
    prediction.apply(scene, state, 1, control, game.blocks, now)
    expect(scene.players[0]).toBe(state.players[0])
    return scene.players[1]
  }
  draw(0)
  return { game, local, state, prediction, draw, control }
}

describe('local movement prediction', () => {
  it('predicts a grapple tap once across multiple ticks without pulling the snapshot', () => {
    const { game, control, local, draw, prediction, state } = room()
    game.blocks = [{ x: 0, z: -19, w: 15, d: 2, h: 7 }]
    Object.assign(control, { grapple: true, first: true, pitch: 0, forward: 0 })
    prediction.send(control, tick * 3)
    const pose = draw(tick * 3)
    expect(pose.grapple?.released).toBe(0)
    expect(local.grapple).toBeUndefined()
    game.inputs[1] = { ...control }
    for (let n = 0; n < 3; n++) game.step(tick / 1000)
    expect(local.grapple).toEqual(pose.grapple)
    control.grapple = false
    const before = structuredClone(state)
    prediction.reconcile(state, 1, 1, 3 * tick)
    draw(tick * 7)
    expect(state).toEqual(before)
  })

  it('moves smoothly between 60 Hz ticks before a server response and leaves snapshots untouched', () => {
    const { state, draw } = room()
    const before = structuredClone(state)
    const half = draw(tick / 2)
    const full = draw(tick)
    expect(full.p.z).toBeLessThan(half.p.z)
    expect(half.p.z).toBeCloseTo(full.p.z / 2)
    expect(state).toEqual(before)
  })

  it('replays only outstanding movement over the latest corrected position', () => {
    const { game, state, prediction, draw, control, local } = room()
    const first = prediction.send(control, 2 * tick)
    draw(2 * tick)
    control.right = 1
    control.forward = 0
    const second = prediction.send(control, 4 * tick)
    draw(4 * tick)
    expect(first.seq).toBe(1)
    expect(second.seq).toBe(2)
    // The correction is too large to smooth. Retain the two rightward ticks
    // while discarding both forward ticks the server has already processed.
    local.p = pt(1, 0, 0)
    prediction.reconcile(state, 1, first.seq, 4 * tick)
    const predicted = draw(4 * tick)
    expect(predicted.p.x).toBeGreaterThan(1)
    expect(predicted.p.z).toBeCloseTo(0)
    game.move(local, second, 1 / 60)
    game.move(local, second, 1 / 60)
    expect(predicted.p).toEqual(local.p)
    prediction.reconcile(state, 1, second.seq, 4 * tick)
    expect(draw(4 * tick).p).toEqual(local.p)
  })

  it('uses the same jump, dash and collision rules as the server without repeating a tap', () => {
    const { game, prediction, draw, control, local } = room()
    game.blocks.push({ x: 0, z: -2, h: 5, w: 4, d: 1 })
    control.dash = control.jump = control.fly = true
    const packet = prediction.send(control, 4 * tick)
    const predicted = draw(4 * tick)
    for (let n = 0; n < 4; n++) {
      local.dash = Math.max(0, local.dash - 1 / 60)
      game.move(local, packet, 1 / 60)
      packet.jump = false
    }
    expect(predicted.p).toEqual(local.p)
    expect(predicted.v).toEqual(local.v)
    expect(predicted.p.y).toBeGreaterThan(0)
    expect(predicted.p.z).toBeCloseTo(-0.98)
    expect(control.jump).toBe(true)
  })

  it.each([60, 120])('keeps walking through 100 ms of round-trip delay at %i Hz', (fps) => {
    const { game, local, state, prediction, control } = room()
    // Send at 30 Hz and deliver each acknowledgment 100 ms after sampling
    // the input. The first six movement steps happen before any reply.
    const packets: { at: number; snapshot: State; ack: number }[] = []
    let latest = structuredClone(state)
    let z = 0
    for (let frame = 1; frame <= fps; frame++) {
      const now = (frame * 1000) / fps
      if (frame % (fps / 30) === 0) {
        const packet = prediction.send(control, now)
        game.move(local, packet, 1 / 60)
        game.move(local, packet, 1 / 60)
        packets.push({ at: frame + fps / 10, snapshot: structuredClone(state), ack: packet.seq })
      }
      if (packets[0]?.at === frame) {
        const update = packets.shift()!
        latest = update.snapshot
        prediction.reconcile(latest, 1, update.ack, now)
      }
      const scene = { ...latest, players: latest.players.slice() }
      prediction.apply(scene, latest, 1, control, game.blocks, now)
      const next = scene.players[1].p.z
      expect(next).toBeLessThan(z)
      if (frame <= fps / 10) expect(latest.players[1].p.z).toBe(0)
      z = next
    }
    expect(Math.abs(z - local.p.z)).toBeLessThan(0.2)
  })

  it('settles small corrections without turning them into permanent drift', () => {
    const { local, control, draw, state, prediction } = room()
    control.forward = 0
    draw(10)
    local.p = pt(0.25)
    prediction.reconcile(state, 1, 0, 10)
    expect(draw(10).p.x).toBeCloseTo(0)
    expect(draw(50).p.x).toBeGreaterThan(0.1)
    expect(draw(180).p.x).toBeCloseTo(0.25, 1)
    expect(local.p.x).toBe(0.25)
  })

  it('discards stale controls after a disconnect, teleport or change of seat', () => {
    const { local, draw, control, state, prediction } = room()
    expect(draw(90).p.z).toBeLessThan(0)
    expect(draw(250).p).toEqual(local.p)
    expect(draw(300).p).toEqual(local.p)
    prediction.reconcile(structuredClone(state), 1, 0, 320)
    draw(320)
    expect(draw(360).p.z).toBeLessThan(0)
    local.p = pt(8)
    prediction.reconcile(state, 1, 0, 370)
    expect(draw(370).p).toEqual(local.p)
    local.ride = 0
    prediction.reconcile(state, 1, 0, 390)
    expect(draw(390)).toBe(local)
    local.ride = -1
    control.forward = 0
    prediction.reconcile(state, 1, 0, 400)
    expect(draw(440).p).toEqual(local.p)
    local.dead = 1
    expect(draw(450)).toBe(local)
  })
})
