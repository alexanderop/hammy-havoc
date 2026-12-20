import { describe, expect, it } from 'vitest'
import { Game, pt } from '../src/game'
import { finaleCast, finaleFacing, finaleShot, finaleState } from '../src/cinematic'
import { aim } from '../src/arena'

function finished(mode = 0) {
  const game = new Game({
    players: 4,
    map: 1,
    mode,
    name: 'Guest',
    skin: 1,
    level: 1,
    online: false,
    room: '',
  })
  return game.state
}

describe('given a finished free-for-all', () => {
  it('frames the local pilot when they won', () => {
    const s = finished()
    s.winner = 0
    expect(finaleCast(s, 0)).toMatchObject({ subject: 0 })
    expect([...finaleCast(s, 0).celebrating]).toEqual([0])
  })

  it('frames the living winner, not the local loser', () => {
    const s = finished()
    s.winner = 2
    const cast = finaleCast(s, 0)
    expect(cast.subject).toBe(2)
    expect(cast.celebrating.has(0)).toBe(false)
  })

  it('falls back to a living pilot after a draw or a fallen winner', () => {
    const s = finished()
    s.winner = -2
    expect(finaleCast(s, 1)).toMatchObject({ subject: 1 })
    expect(finaleCast(s, 1).celebrating.size).toBe(0)
    s.winner = 3
    s.players[3].dead = 2
    s.players[0].dead = 2
    const cast = finaleCast(s, 0)
    expect(cast.celebrating.size).toBe(0)
    expect(s.players[cast.subject].dead).toBe(0)
  })
})

describe('given the final tick', () => {
  it('calms a presentation copy without touching match state', () => {
    const s = finished()
    s.winner = 0
    const runner = s.players[1]
    runner.v = pt(8, 3, 2)
    runner.sprint = runner.jet = runner.triggerDown = runner.zoom = true
    runner.cool = 0.2
    runner.meleeTime = 0.3
    const before = structuredClone(s)
    const calm = finaleState(s)
    expect(calm.players[1]).toMatchObject({
      v: { x: 0, y: 0, z: 0 },
      sprint: false,
      jet: false,
      triggerDown: false,
      zoom: false,
      cool: 0,
      meleeTime: 0,
    })
    expect(calm.players[1].p).toEqual(runner.p)
    expect(calm.orbs).toEqual([])
    expect(s).toEqual(before)
  })
})

describe('given the victory shot', () => {
  const star = () => ({ ...finished().players[0], p: pt(), yaw: 0 })

  it('pushes out and then orbits while motion is allowed', () => {
    const open = finaleShot(star(), 0, 0, [], 1.6, false)
    const settled = finaleShot(star(), 0, 2.2, [], 1.6, false)
    const later = finaleShot(star(), 0, 6, [], 1.6, false)
    expect(settled.distance).toBeGreaterThan(open.distance)
    expect(Math.hypot(later.eye.x - settled.eye.x, later.eye.z - settled.eye.z)).toBeGreaterThan(1)
  })

  it('holds one framing for reduced motion', () => {
    const first = finaleShot(star(), 0, 0, [], 1.6, true)
    const later = finaleShot(star(), 0, 9, [], 1.6, true)
    expect(later.eye).toEqual(first.eye)
    expect(later.fov).toBe(first.fov)
  })

  it('keeps the camera out of cover beside the winner', () => {
    const open = finaleShot(star(), 0, 3, [], 1.6, true)
    const wall = { x: open.eye.x, z: open.eye.z, w: 1.4, d: 1.4, h: 6 }
    const shot = finaleShot(star(), 0, 3, [wall], 1.6, true)
    const inside =
      Math.abs(shot.eye.x - wall.x) < wall.w / 2 && Math.abs(shot.eye.z - wall.z) < wall.d / 2
    expect(inside).toBe(false)
    expect(shot.distance).toBeGreaterThan(0.85)
  })

  it('widens the lens instead of cropping the pilot when cover is close', () => {
    const open = finaleShot(star(), 0, 3, [], 1.6, true)
    const boxed = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
      x: Math.sin((i * Math.PI) / 4) * 3.4,
      z: Math.cos((i * Math.PI) / 4) * 3.4,
      w: 1.8,
      d: 1.8,
      h: 6,
    }))
    const tight = finaleShot(star(), 0, 3, boxed, 1.6, true)
    expect(tight.distance).toBeLessThan(open.distance)
    expect(tight.fov).toBeGreaterThan(open.fov)
    // Half the frame height at the subject's distance still covers a standing pilot.
    const half = (shot: typeof open) => Math.tan((shot.fov * Math.PI) / 360) * shot.distance
    expect(half(tight)).toBeGreaterThan(1.6)
    expect(half(open)).toBeGreaterThan(1.6)
  })

  it('widens the orbit for portrait phones', () => {
    expect(finaleShot(star(), 0, 3, [], 0.5, true).distance).toBeGreaterThan(
      finaleShot(star(), 0, 3, [], 1.6, true).distance,
    )
  })

  // Camera direction measured against the way the pilot faces: 1 is head-on, below 0 is behind.
  const frontness = (shot: ReturnType<typeof finaleShot>, facing: number) => {
    const front = aim(facing, 0)
    const x = shot.eye.x - shot.focus.x
    const z = shot.eye.z - shot.focus.z
    return (x * front.x + z * front.z) / Math.hypot(x, z)
  }

  it('shows the winner from the front for the whole title and drift', () => {
    for (const still of [false, true])
      for (let age = 0; age <= 14; age += 0.1) {
        const shot = finaleShot(star(), 0, age, [], 1.6, still)
        expect(frontness(shot, 0)).toBeGreaterThan(0.6)
      }
  })

  it('keeps cover fallbacks in front of the winner', () => {
    const open = finaleShot(star(), 0, 0.8, [], 1.6, false)
    const wall = { x: open.eye.x, z: open.eye.z, w: 2.4, d: 2.4, h: 6 }
    const shot = finaleShot(star(), 0, 0.8, [wall], 1.6, false)
    expect(frontness(shot, 0)).toBeGreaterThan(0.6)
  })

  it('turns a winner who faces a wall toward the open side of a corridor', () => {
    const corridor = [
      { x: 0, z: -1.4, w: 6, d: 0.8, h: 6 },
      { x: -1.6, z: 3, w: 0.8, d: 12, h: 6 },
      { x: 1.6, z: 3, w: 0.8, d: 12, h: 6 },
    ]
    const facing = finaleFacing(star(), corridor, 1.6)
    expect(Math.cos(facing)).toBeLessThan(-0.7)
    for (const age of [0, 0.8, 1.7]) {
      const shot = finaleShot(star(), facing, age, corridor, 1.6, false)
      expect(frontness(shot, facing)).toBeGreaterThan(0.6)
      expect(shot.distance).toBeGreaterThan(2.5)
    }
    // Facing the wall, the only shots that fit would be from behind or squeezed against it.
    expect(finaleShot(star(), 0, 1.7, corridor, 1.6, false).distance).toBeLessThan(1.6)
  })

  it('keeps the winner facing their own way when the front is open', () => {
    expect(finaleFacing(star(), [], 1.6)).toBe(0)
  })
})
