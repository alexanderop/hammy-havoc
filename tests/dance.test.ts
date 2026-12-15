import { describe, it, expect } from 'vitest'
import { Game, input, pt } from '../src/game'
import { parseInput, parseRoomMessage } from '../src/roomProtocol'
import { applyHit } from '../src/vitals'
import { RenderMotion } from '../src/renderMotion'
import { danceCamera, dancePose } from '../src/dance'
import { beat, heartbeatTrack, phrase } from '../src/heartbeat'
import { Motion, animate } from '../src/motion'
import { hamster } from '../src/hamster'
import { dispose } from '../src/sculpt'
import { rangerFit } from '../src/rangerFit'

const dt = 1 / 60
function arena() {
  const game = new Game({
    players: 2,
    map: 1,
    mode: 0,
    name: 'Guest',
    skin: 1,
    level: 1,
    online: true,
    room: 'ROOM1',
  })
  const guest = game.state.players[1]
  guest.bot = false
  guest.p = pt(3, 0, -3)
  game.inputs[1].first = true
  return { game, guest, controls: game.inputs[1] }
}

describe('Heartbeat dance', () => {
  it('latches a single tap between packets and sends the dance clock to an observer', () => {
    const { game, guest } = arena()
    const tap = parseInput('{"dance":true}', input())
    game.inputs[1] = parseInput('{}', tap)
    game.step(dt)
    game.step(dt)
    expect(guest.dance).toBeCloseTo(dt * 2)
    expect(game.inputs[1].dance).toBe(false)
    const received = parseRoomMessage(
      JSON.stringify({ id: 0, options: game.options, state: game.state }),
    )
    expect(received?.state.players[1].dance).toBe(guest.dance)
    expect(parseInput('{"dance":1}', input()).dance).toBe(false)
    game.inputs[1].dance = true
    game.step(dt)
    expect(guest.dance).toBe(0)
  })

  it('interpolates a stationary pose across both local ticks and room snapshots', () => {
    const { game, guest } = arena()
    const motion = new RenderMotion()
    guest.dance = 1
    motion.capture(game.state)
    const before = structuredClone(game.state)
    game.step(dt)
    expect(motion.sample(game.state, 0.5).players[1].dance).toBeCloseTo(1 + dt / 2, 5)
    game.step(dt)
    motion.captureRoom(before, game.state, 0, 100)
    expect(motion.sampleRoom(game.state, 100 + 2 * dt * 1000).players[1].dance).toBeCloseTo(
      1 + dt,
      5,
    )
  })

  it('lets movement, taking damage and a second tap immediately interrupt the dance', () => {
    const { game, guest, controls } = arena()
    const start = { ...guest.p }
    controls.dance = true
    for (let i = 0; i < 460; i++) game.step(dt)
    expect(guest.dance).toBeGreaterThan(phrase)
    expect(guest.first).toBe(true)
    expect(guest.p).toEqual(start)
    controls.forward = 1
    game.step(dt)
    expect(guest.dance).toBe(0)
    expect(guest.p.z).toBeLessThan(start.z)
    controls.forward = 0
    controls.dance = true
    game.step(dt)
    expect(guest.dance).toBeGreaterThan(0)
    applyHit(guest, 1)
    expect(guest.dance).toBe(0)
    guest.dead = 0.1
    controls.dance = true
    for (let i = 0; i < 15; i++) game.step(dt)
    expect(guest.dance).toBe(0)
  })

  it('keeps at least one foot planted, lifts each knee and forms a heart every eight beats', () => {
    const { guest } = arena()
    const rig = hamster(guest.skin, 0.39),
      motion = new Motion()
    let flashes = 0
    let visible = false
    const lifted = new Set<number>()
    for (let i = 1; i <= 450; i++) {
      guest.dance = i * dt
      animate(rig, motion, guest, dt, i * dt)
      if (!visible && rig.heart.visible) flashes++
      visible = rig.heart.visible
      const feet = rig.legs.map((l) => l.foot.position.y)
      expect(Math.min(...feet)).toBeCloseTo(rangerFit.ankle)
      feet.forEach((y, k) => {
        if (y > 0.48) lifted.add(k)
      })
    }
    expect(flashes).toBe(2)
    expect(lifted.size).toBe(2)
    expect(dancePose(beat).hand(1).x).toBeCloseTo(-dancePose(9 * beat).hand(-1).x)
    expect(dancePose(phrase).hand(1)).toEqual(dancePose(0).hand(1))
    guest.dance = 0
    for (let n = 0; n < 10; n++) animate(rig, motion, guest, dt, n * dt)
    expect(rig.heart.visible).toBe(false)
    expect(motion.danceWeight).toBe(0)
    dispose(rig.group)
  })

  it('finds a clear angle when the front view is blocked', () => {
    const { guest } = arena()
    guest.p = pt()
    const front = danceCamera(guest, 0, [], 1.6)
    expect(front.eye.z).toBeLessThan(-3)
    const offset = danceCamera(guest, 0, [{ x: 0, z: -2, w: 1, d: 1, h: 4 }], 1.6)
    expect(Math.abs(offset.eye.x)).toBeGreaterThan(2)
    expect(offset.distance).toBeCloseTo(front.distance)
  })

  it('loops an original, bounded audio phrase on the same beat as the pose', () => {
    const track = heartbeatTrack(24_000)
    expect(track.length).toBe(phrase * 24_000)
    expect(track.some((value) => Math.abs(value) > 0.3)).toBe(true)
    expect(track.every((value) => Math.abs(value) <= 1)).toBe(true)
    expect(track.at(-1)).toBeCloseTo(0)
  })
})
