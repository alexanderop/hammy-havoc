import { atDeadline } from './deadline'
import { describe, expect, it } from 'vitest'
import { finalJump } from '../src/race/tracks/auroraRun/definition'
import { finishReplay } from '../src/race/replay'
import { RaceInputs } from '../raceRooms'
import { defaultCourse } from '../src/race/tracks/registry'
import { inputDevice } from '../src/race/input'
import { raceMotion } from '../src/race/motion'
import { drawPower, powers, sharedPowers } from '../src/race/powerDeck'
import { incomingCrown, incomingPower } from '../src/race/racePowers'
import { parseFrame, parseAction, parseJoin, raceProtocol } from '../src/race/protocol'
import {
  boxRespawnTicks,
  chassis,
  coinLimit,
  coinRespawnTicks,
  controls,
  driver,
  hopHeight,
  lap,
  laps,
  race,
  peelLife,
  coinKickTime,
  fluxTime,
  hopTime,
  recoveryTime,
  rollTime,
  starTime,
  specs,
  standings,
  step,
  tick,
  tier,
} from '../src/race/simulation'

const {
  bendAt,
  coins,
  fluxZones,
  gap,
  length,
  pose,
  ramps,
  gliders: [skyRamp],
} = defaultCourse
function practice(random = () => 0) {
  const state = race()
  state.time = 1
  const p = driver(0, { name: 'Pilot', character: 'ranger', car: 'buggy', skin: 0 }, false)
  state.drivers = [p]
  const input = { ...controls(), gas: true }
  function frames(count: number) {
    for (let i = 0; i < count; i++) step(state, [input], random)
  }
  const advance = (seconds: number) => frames(Math.round(seconds / tick))
  return { state, p, input, advance, frames }
}
describe('hosted race controls', () => {
  it('coasts when a driver stops sending controls and accepts new input after the stall', () => {
    const { state, p, input } = practice()
    const inputs = new RaceInputs()
    inputs.receive(0, input, 1000)
    inputs.advance(state, 1033)
    const initial = p.speed
    inputs.advance(state, 1499)
    const moving = p.speed
    expect(moving).toBeGreaterThan(initial)
    inputs.advance(state, 1500)
    expect(p.speed).toBeLessThan(moving)
    inputs.receive(0, input, 1510)
    inputs.advance(state, 1543)
    expect(p.speed).toBeGreaterThan(moving)
  })

  it('honors short drift and item taps without sticking or spending the reserve', () => {
    const { state, p } = practice()
    const inputs = new RaceInputs()
    p.speed = 40
    p.power = 'Banana'
    p.reserve = 'Aegis'
    inputs.receive(0, { ...controls(), drift: true, use: true }, 1000)
    inputs.receive(0, controls(), 1010)
    inputs.advance(state, 1033)
    expect(p.hop).toBeGreaterThan(0)
    expect(p.driftHeld).toBe(false)
    expect(p.power).toBe('Aegis')
    inputs.advance(state, 1066)
    expect(p.power).toBe('Aegis')
  })
})

describe('Aurora Run', () => {
  function driveLine(start: number, x: number, speed = 55) {
    const run = practice()
    const { p, input, advance } = run
    Object.assign(p, { d: start, x, speed, coins: 5 })
    function until(end: number, dive = false) {
      for (let i = 0; i < 600 && p.d < end; i++) {
        const target = x + Math.sign(x) * defaultCourse.dividerAt(p.d + 17)
        const demand = (target - p.x) * 0.115 - p.side * 0.031 + bendAt(p.d + 13) * p.speed * 0.55
        input.steer = Math.max(-1, Math.min(1, demand))
        input.brake = dive && p.gliding && p.vy <= 0
        advance(tick)
      }
      expect(p.d).toBeGreaterThanOrEqual(end)
      expect(p.fall).toBe(0)
    }
    return { ...run, until }
  }

  it.each([55, 75])('trades the airborne double for a faster diving exit at %i m/s', (speed) => {
    const high = driveLine(skyRamp - 0.2, -8, speed)
    const low = driveLine(skyRamp - 0.2, 6, speed)
    high.until(1081)
    expect(high.p.doubleRoll).toBe(true)
    low.until(1107, true)
    expect(low.p.air).toBe(0)
    expect(low.p.notice).toBe('Boost pad')
    high.until(1170)
    low.until(1170)
    expect(high.p.reserve).not.toBe('')
    expect(low.p.power).toBe('')
    expect(low.state.time).toBeLessThan(high.state.time)
    const grounded = driveLine(1079.8, -8, speed)
    grounded.until(1081)
    expect(grounded.p.roll).toBe(0)
  })
  it('lets both fork routes rejoin with distinct rewards and guards the opening', () => {
    const left = driveLine(1650, -6)
    const right = driveLine(1650, 6)
    left.until(1821)
    right.until(1821)
    expect(left.p.boost).toBeGreaterThan(1)
    expect(right.p.roll).toBeGreaterThan(0)
    left.until(1911)
    right.until(1911)
    expect(right.p.power).not.toBe('')
    expect(left.state.time).toBeLessThan(right.state.time)
    const centre = driveLine(1785, 0)
    centre.advance(tick)
    expect(Math.abs(centre.p.x)).toBeGreaterThan(defaultCourse.dividerAt(centre.p.d))
  })
  it.each(defaultCourse.rides)(
    'mounts the $kind from its ramp and tricks off before the exit',
    (lane) => {
      const { p, input, until, advance } = driveLine(lane.start - 32, lane.x)
      until(lane.start + 48)
      expect(p.rides).toBe(1)
      expect(p.speed).toBeGreaterThan(75)
      expect(p.air).toBeGreaterThan(2)
      input.drift = true
      advance(tick)
      expect(p.ride).toBe(0)
      expect(p.trick).toBe(true)
      input.drift = false
      input.steer = 0
      advance(1.3)
      expect(p.stunts).toBe(1)
      expect(p.fall).toBe(0)
      const miss = driveLine(lane.start + 48, lane.x)
      miss.advance(tick)
      expect(miss.p.ride).toBe(0)
      expect(Math.abs(miss.p.x - lane.x)).toBeGreaterThan(2)
    },
  )
  it('charges on a straight, jumps on release and accepts a separate trick tap', () => {
    const { p, input, advance } = practice()
    p.speed = 48
    input.drift = true
    advance(0.65)
    expect(p.drift).toBe(0)
    input.steer = 1
    input.drift = false
    advance(tick)
    expect(p.vy).toBeGreaterThan(0)
    expect(p.side).toBeGreaterThan(0)
    input.drift = true
    advance(tick)
    expect(p.trick).toBe(true)
    input.drift = false
    input.steer = 0
    advance(0.8)
    expect(p.stunts).toBe(1)
    expect(p.boost).toBeGreaterThan(1)
  })
  it('opens the home jump only on the last lap and only in the centre', () => {
    for (const n of [0, 1, 2])
      for (const x of [0, 6]) {
        const { p, advance } = driveLine(length * n + finalJump - 0.2, x)
        p.lapTimes = Array.from({ length: n }, () => 40)
        advance(tick)
        expect(p.vy > 0).toBe(n === 2 && !x)
      }
  })
  it('lands the last trick in time for a boosted run to the flag', () => {
    const { p, input, advance, state } = driveLine(2 * length + finalJump - 0.2, 0, 79)
    state.time = 108
    p.lapTimes = [40, 40]
    p.lastLap = 80
    p.boost = 1.1
    input.drift = true
    advance(tick)
    input.drift = false
    advance(0.85)
    expect(p.stunts).toBe(1)
    expect(p.finish).toBeNull()
    expect(p.boost).toBeGreaterThan(1)
    advance(0.5)
    expect(p.finish?.time).toBeGreaterThan(108)
  })
  it('blocks one seeker per held peel and promotes the reserve after the third', () => {
    const { p, state, advance } = practice()
    state.drivers.push(driver(1, undefined, false))
    p.power = 'Bunch'
    p.reserve = 'Surge'
    p.d = 126
    for (let i = 1; i <= 3; i++) {
      state.orbs.push({
        owner: 1,
        target: 0,
        kind: 'Tracker',
        age: 0,
        d: p.d - 0.1,
        x: p.x,
        side: 0,
      })
      advance(tick)
      expect(p.stun).toBe(0)
      expect(p.blocks).toBe(i)
      expect(p.power).toBe(i === 3 ? 'Surge' : 'Bunch')
    }
    expect(p.spent).toBe(0)
    expect(p.reserve).toBe('')
  })
  it('scatters recoverable coins, repairs at the cap and expires leftovers', () => {
    const { p, state, input, advance } = practice()
    state.drivers.push(driver(1, undefined, false))
    p.d = 126
    p.coins = 10
    state.peels.push({ owner: 1, d: p.d, x: p.x, life: 5 })
    advance(tick)
    expect(p.coins).toBe(0)
    expect(state.loose).toHaveLength(3)
    const q = state.drivers[1]
    Object.assign(q, {
      coins: 10,
      d: state.loose[0].d - 0.1,
      x: state.loose[0].x,
      shield: 45,
      hit: 1,
      speed: 45,
    })
    advance(tick)
    expect(q.shield).toBe(53)
    expect(state.loose).toHaveLength(2)
    input.gas = false
    q.speed = 0
    advance(5.1)
    expect(state.loose).toHaveLength(0)
  })
  it('replays only the closing seconds without mutating race results or leaking across restarts', () => {
    const { p, state } = practice()
    const clip = finishReplay()
    clip.capture(state, 0)
    p.lapTimes = [40, 42]
    for (let i = 0; i < 420; i++) {
      state.time = 82 + i * tick
      p.d = i
      clip.capture(state, 0)
    }
    p.finish = { by: 'human', time: 89 }
    p.lapTimes.push(7)
    expect(clip.begin()).toBe(true)
    const first = clip.sample(0)?.frame
    expect(first?.time).toBeCloseTo(84, 1)
    expect(first?.drivers[0].lapTimes).toEqual([40, 42])
    expect(clip.sample(3)?.frame.drivers[0].d).toBeGreaterThan(200)
    expect(clip.sample(4)).toBeUndefined()
    expect(p.finish.time).toBe(89)
    clip.clear()
    expect(clip.begin()).toBe(false)
  })
  it('joins without a seam, and crossing the elevated bridge does not change progress', () => {
    expect(pose(-0.02).position.distanceTo(pose(0.02).position)).toBeCloseTo(0.04, 2)
    expect(pose(-0.02).rotation.angleTo(pose(0.02).rotation)).toBeLessThan(0.001)
    expect(gap(length - 10, 3)).toBeCloseTo(13)
    expect(gap(10, length - 3)).toBeCloseTo(-13)
    expect(pose(1063).position.y - pose(112).position.y).toBeGreaterThan(70)
    expect(gap(112, 1063)).toBeGreaterThan(900)
  })
  it('holds the grid, rewards a timed launch, then honors braking', () => {
    const { p, state, input, advance } = practice()
    state.time = -1.9
    input.gas = false
    advance(1.3)
    input.gas = true
    advance(0.5)
    expect(p.speed).toBe(0)
    advance(0.55)
    expect(p.boost).toBeGreaterThan(0)
    expect(p.speed).toBeGreaterThan(14)
    input.brake = true
    advance(0.6)
    expect(p.speed).toBe(0)
  })
  it('gives the player a launch advantage on Easy and a contested start on higher levels', () => {
    const launches = [0, 1, 2].map((level) => {
      const state = race(level)
      while (state.time < 0) step(state, [])
      return state.drivers.filter((q) => q.boost).length
    })
    expect(launches[0]).toBe(0)
    expect(launches[1]).toBeGreaterThan(0)
    expect(launches[2]).toBeGreaterThan(launches[1])
  })
  it('turns a charged slide into a speed boost only on release', () => {
    const { p, input, advance } = practice()
    p.d = 156
    p.speed = 44
    input.steer = 0.35
    input.drift = true
    advance(1.1)
    expect(tier(p)).toBe(1)
    expect(p.boost).toBe(0)
    const speed = p.speed
    input.drift = false
    advance(tick)
    expect(p.speed).toBeGreaterThan(speed + 7)
    expect(p.boost).toBeGreaterThan(0.6)
    expect(tier(p)).toBe(0)
  })
  it('opens the line with countersteer and preserves charge only while feathering the brake', () => {
    const { p, input, advance } = practice()
    p.d = 180
    p.speed = 48
    input.steer = 1
    input.drift = true
    advance(0.18)
    const inward = p.side
    input.steer = -1
    advance(0.24)
    expect(p.drift).toBe(1)
    expect(p.side).toBeLessThan(inward)
    p.charge = 1.8
    const speed = p.speed
    input.brake = true
    advance(0.23)
    expect(p.speed).toBeLessThan(speed)
    expect(tier(p)).toBe(2)
    input.gas = false
    advance(tick)
    expect(p.boost).toBe(0)
    expect(p.charge).toBe(0)
  })
  it('turns the nose before the tyres bite and straightens after a tap', () => {
    const { p, input, advance } = practice()
    p.speed = 48
    input.steer = 1
    advance(0.12)
    expect(p.heading).toBeGreaterThan(0.06)
    expect(p.side).toBeLessThan(p.speed * Math.sin(p.heading))
    input.steer = 0
    const x = p.x
    advance(0.85)
    expect(p.x).toBeGreaterThan(x + 1)
    expect(Math.abs(p.heading)).toBeLessThan(0.02)
  })
  it('holds the long left sweeper to release an Aurora boost', () => {
    const { p, input, advance } = practice()
    p.d = 1370
    p.x = 6
    p.speed = 50
    input.steer = -1
    input.drift = true
    advance(0.2)
    input.steer = 0
    advance(2.2)
    expect(tier(p)).toBe(3)
    input.drift = false
    advance(tick)
    expect(p.boost).toBeGreaterThan(2)
    expect(p.notice).toBe('Aurora drift')
  })
  it('a short straight hop clears a peel without starting a drift or repeating', () => {
    const { state, p, input, advance } = practice()
    p.speed = 48
    state.peels.push({ owner: 1, x: p.x, d: p.d + 5.5, life: 3 })
    input.drift = true
    advance(0.12)
    expect(hopHeight(p)).toBeGreaterThan(0.4)
    advance(0.21)
    expect(p.hop).toBe(0)
    expect(p.drift).toBe(0)
    expect(p.stun).toBe(0)
    expect(state.peels).toHaveLength(1)
  })
  it('buffers a directional trick just before the ramp, but not a held drift', () => {
    for (const early of [false, true]) {
      const { p, input, advance } = practice()
      p.speed = 50
      p.d = ramps[0] - (early ? 18 : 5)
      input.drift = true
      input.steer = -1
      advance(0.05)
      input.steer = 0
      input.drift = early
      advance(0.4)
      expect(p.air).toBeGreaterThan(0)
      expect(p.gliding).toBe(false)
      expect(p.trick).toBe(!early)
      if (!early) expect(p.trickSide).toBe(-1)
    }
  })
  it('unfolds a steerable sail only on the high crossing and lets the driver dive', () => {
    const glide = practice()
    const dive = practice()
    for (const { p, input, advance } of [glide, dive]) {
      p.d = skyRamp - 1
      p.speed = 50
      p.x = 0
      input.drift = true
      advance(0.1)
      input.drift = false
      advance(0.72)
      expect(p.gliding).toBe(true)
      expect(p.air).toBeGreaterThan(4)
      expect(p.trick).toBe(true)
    }
    dive.input.steer = 1
    dive.input.brake = true
    glide.advance(0.3)
    dive.advance(0.3)
    expect(dive.p.x).toBeGreaterThan(glide.p.x)
    expect(dive.p.air).toBeLessThan(glide.p.air)
    dive.advance(0.4)
    glide.advance(0.4)
    expect(dive.p.air).toBe(0)
    expect(dive.p.gliding).toBe(false)
    expect(dive.p.boost).toBeGreaterThan(1)
    expect(glide.p.gliding).toBe(true)
    glide.advance(0.9)
    expect(glide.p.air).toBe(0)
    expect(glide.p.gliding).toBe(false)
    expect(glide.p.boost).toBeGreaterThan(1)
  })
  it('preserves one quick hop between input samples and clears it on pause', () => {
    const device = inputDevice()
    device.key('ShiftRight', true)
    device.key('ShiftRight', false)
    expect(device.read().input.drift).toBe(true)
    expect(device.read().input.drift).toBe(false)
    device.key('ShiftLeft', true)
    device.reset()
    expect(device.read().input.drift).toBe(false)
  })
  it('keeps rapid item taps distinct when the second arrives on the very next tick', () => {
    const { state, p } = practice()
    const device = inputDevice()
    p.power = 'Banana'
    p.reserve = 'Aegis'
    const tap = () => {
      device.key('KeyE', true)
      device.key('KeyE', false)
      step(state, [device.read().input])
    }
    tap()
    expect(p.power).toBe('Aegis')
    tap()
    step(state, [device.read().input])
    expect(p.power).toBe('')
    expect(p.bubble).toBeGreaterThan(0)
    expect(state.peels).toHaveLength(1)
  })
  it('limits render movement between snapshots and keeps the finish and rescue off the host state', () => {
    const { state, p } = practice()
    const project = raceMotion()
    p.speed = 48
    const start = p.d
    const frame = (dt: number) => project(state, dt).drivers[0]
    expect(frame(tick / 2).d).toBeGreaterThan(start)
    const limit = frame(4 * tick).d
    expect(frame(1).d).toBe(limit)
    expect(p.d).toBe(start)
    p.fall = 0.4
    p.x = -14
    expect(frame(tick).x).toBeGreaterThan(p.x)
    expect(p.x).toBe(-14)
    expect(p.air).toBe(0)
    p.fall = 0
    p.finish = { by: 'human', time: state.time }
    const finished = frame(tick)
    expect(finished.d).toBe(start)
    finished.d += 10
    expect(p.d).toBe(start)
  })
  it('gives both karts one boost for contact in a flux tunnel', () => {
    const { state, p, advance } = practice()
    const q = driver(1, undefined, false)
    state.drivers.push(q)
    p.d = q.d = fluxZones[0][0] + 30
    p.x = 0
    q.x = 2.8
    p.speed = q.speed = 47
    advance(tick)
    for (const car of [p, q]) {
      expect(car.boost).toBeGreaterThan(0)
      expect(car.hit).toBe(0)
    }
    const before = p.boost
    p.x = q.x
    advance(tick)
    expect(p.boost).toBeLessThan(before)
  })
  it('holds a banana until a pursuer enters the lane and spends it once', () => {
    const { state, p, advance } = practice()
    const bot = driver(1)
    bot.d = 170
    bot.speed = p.speed = 40
    p.d = 150
    bot.x = 5
    p.x = -4
    bot.power = 'Banana'
    bot.reserve = 'Star'
    state.drivers.push(bot)
    advance(tick)
    expect(bot.power).toBe('Banana')
    p.x = bot.x
    advance(tick)
    expect(bot.power).toBe('Star')
    expect(state.peels).toHaveLength(1)
  })
  it('recovers off an open edge and cannot skip a lap', () => {
    const { p, advance } = practice()
    p.coins = coinLimit
    p.d = 455
    p.x = 13
    p.side = 17
    p.speed = 44
    advance(0.2)
    expect(p.fall).toBeGreaterThan(0)
    expect(p.coins).toBe(0)
    advance(1.2)
    expect(p.fall).toBe(0)
    expect(Math.abs(p.x)).toBeLessThan(1)
    expect(p.safe).toBeGreaterThan(0)
    expect(lap(p)).toBe(1)
  })
  it('rewards a new drift tap in flight and resets the stunt on touchdown', () => {
    const { p, input, advance } = practice()
    p.d = ramps[0] - 1
    p.speed = 50
    p.x = 1
    advance(0.17)
    expect(p.air).toBeGreaterThan(0)
    input.drift = true
    advance(0.1)
    expect(p.trick).toBe(true)
    input.drift = false
    advance(1.15)
    expect(p.air).toBe(0)
    expect(p.trick).toBe(false)
    expect(p.boost).toBeGreaterThan(1.5)
  })
  it('ignores mouse and Space presses even with a rival directly ahead', () => {
    const { p, state } = practice()
    const q = driver(1, undefined, false)
    q.d = p.d + 12
    q.x = p.x
    state.drivers.push(q)
    p.power = 'Nova'
    const device = inputDevice()
    for (const key of ['Mouse', 'Space']) {
      device.key(key, true)
      for (let i = 0; i < 30; i++) step(state, [device.read().input])
      device.key(key, false)
      expect(q.shield).toBe(specs[q.car].armor)
      expect(p.power).toBe('Nova')
    }
  })
  it('handles a Nova hit across the lap seam and recovers the shield', () => {
    const { p, input, state, advance } = practice()
    const q = driver(1, undefined, false)
    p.d = length - 12
    p.x = q.x = 0
    q.d = 6
    q.shield = 50
    state.drivers.push(q)
    p.power = 'Nova'
    input.gas = false
    input.use = true
    advance(tick)
    expect(q.stun).toBeGreaterThan(0)
    expect(p.kos).toBe(1)
    advance(3)
    expect(q.shield).toBe(specs[q.car].armor)
  })
  it('awards each road coin to the first crossing and makes it available again', () => {
    const { state, p, advance } = practice()
    const q = driver(1, undefined, false)
    state.drivers.push(q)
    const coin = coins[0]
    p.d = coin.d - 0.6
    q.d = coin.d - 0.2
    p.x = coin.x - 1.6
    q.x = coin.x + 1.6
    p.speed = q.speed = 48
    advance(tick)
    expect([p.coins, q.coins]).toEqual([0, 1])
    expect(state.coinTimers[0]).toBe(coinRespawnTicks)
    p.d = coin.d - 0.2
    advance(tick)
    expect(p.coins).toBe(0)
    state.drivers.pop()
    p.x = 8
    advance(coinRespawnTicks * tick)
    p.x = coin.x
    p.d = length + coin.d - 0.2
    advance(tick)
    expect(p.coins).toBe(1)
  })
  it('automatically collects a whole trail with full slots, then resets only on knockout', () => {
    const { state, p, advance } = practice()
    p.power = 'Banana'
    p.reserve = 'Star'
    p.d = coins[0].d - 0.1
    p.x = coins[0].x
    p.speed = specs[p.car].max
    advance(0.45)
    expect(p.coins).toBe(3)
    expect(p.coinKick).toBeGreaterThan(0)
    expect([p.power, p.reserve]).toEqual(['Banana', 'Star'])
    const q = driver(1, undefined, false)
    q.d = p.d - 10
    state.drivers.push(q)
    const pulse = () => {
      q.power = 'Nova'
      step(state, [controls(), { ...controls(), use: true }])
    }
    pulse()
    expect(p.coins).toBe(3)
    advance(tick)
    pulse()
    expect(p.stun).toBeGreaterThan(0)
    expect(p.coins).toBe(0)
    expect(p.coinKick).toBe(0)
    p.x = 9
    advance(2.5)
    expect(p.speed).toBeCloseTo(specs[p.car].max)
  })
  it('raises cruising speed by 1% per coin and still gives a kick at the cap', () => {
    const { p, advance } = practice()
    for (const n of [0, 4, coinLimit]) {
      p.coins = n
      p.speed = 50
      p.x = 0
      p.d = 140
      advance(0.55)
      expect(p.speed).toBeCloseTo(50 * (1 + n / 100))
    }
    p.x = coins[0].x
    p.d = coins[0].d - 0.1
    advance(0.15)
    expect(p.coins).toBe(coinLimit)
    expect(p.speed).toBeGreaterThan(55)
    expect(p.boost).toBe(0)
  })
  it('gives a straight launch time to spend the first draw before the pack attacks', () => {
    const state = race()
    const pilot = driver(0, { name: 'Pip', car: 'buggy', skin: 0, character: 'ranger' }, false)
    state.drivers[0] = pilot
    const input = { ...controls(), gas: true }
    // A high roll gives the trailing bot a Star at the first double.
    const draw = () => 0.9
    while (!pilot.power && state.time < 5) step(state, [input], draw)
    expect(pilot.power).toBeTruthy()
    expect(pilot.reserve).toBe('')
    for (let i = 0; i < 0.5 / tick; i++) step(state, [input], draw)
    step(state, [{ ...input, use: true }], draw)
    expect(pilot.power).toBe('')
    expect(pilot.stun).toBe(0)
  })
  it('awards each box to the first kart across, then restores it for a later racer', () => {
    const { state, p, advance } = practice()
    const rival = driver(1, undefined, false)
    const neighbour = driver(2, undefined, false)
    const pursuer = driver(3, undefined, false)
    const late = driver(4, undefined, false)
    state.drivers.push(rival, neighbour, pursuer, late)
    p.x = rival.x = pursuer.x = late.x = 0
    neighbour.x = 4.5
    p.d = 51.5
    rival.d = neighbour.d = 51.9
    pursuer.d = 51
    p.speed = rival.speed = neighbour.speed = pursuer.speed = 40
    advance(tick)
    expect(rival.doubleRoll).toBe(true)
    expect(neighbour.roll).toBe(rollTime)
    expect(neighbour.doubleRoll).toBe(false)
    expect(p.roll).toBe(0)
    advance(tick)
    expect(pursuer.roll).toBe(0)
    advance((boxRespawnTicks - 3) * tick)
    expect(state.boxTimers.filter(Boolean)).toHaveLength(2)
    advance(tick)
    late.d = 51.9
    late.speed = 40
    advance(tick)
    expect(late.doubleRoll).toBe(true)
  })
  it('leaves a box for the next kart when the first already has two items', () => {
    const { state, p, advance } = practice()
    const rival = driver(1, undefined, false)
    state.drivers.push(rival)
    p.power = 'Banana'
    p.reserve = 'Star'
    p.d = 51.9
    rival.d = 51.5
    rival.x = p.x
    rival.speed = p.speed = 40
    advance(tick)
    expect(p.roll).toBe(0)
    expect(rival.roll).toBe(rollTime)
  })
  it('fills both slots at a stacked pair and promotes the second item on a fresh press', () => {
    const draws = [0.65, 0.35]
    const { p, input, advance } = practice(() => draws.shift() ?? 0)
    p.d = 51.9
    p.x = 0
    p.speed = 40
    advance(tick)
    expect(p.doubleRoll).toBe(true)
    advance(rollTime + tick)
    expect([p.power, p.reserve]).toEqual(['Banana', 'Aegis'])
    input.use = true
    advance(0.15)
    expect([p.power, p.reserve]).toEqual(['Aegis', ''])
    expect(p.bubble).toBe(0)
    input.use = false
    advance(tick)
    input.use = true
    advance(tick)
    expect(p.bubble).toBeGreaterThan(0)
    expect(p.power).toBe('')
  })
  it('allows using the first item while a double box fills only the vacant slot', () => {
    const { p, input, advance } = practice()
    p.power = 'Banana'
    p.d = 51.9
    p.x = 0
    p.speed = 40
    advance(tick)
    expect(p.roll).toBe(rollTime)
    expect(p.doubleRoll).toBe(false)
    input.use = true
    advance(rollTime + tick)
    expect([p.power, p.reserve]).toEqual(['Surge', ''])
  })
  it('fills the reserve from a second single box and leaves a full pair alone', () => {
    for (const [roll, item, reserve] of [
      [0, 'Surge', 'Surge'],
      [0.35, 'Aegis', 'Aegis'],
      [0.5, 'Nova', 'Nova'],
      [0.65, 'Banana', 'Aegis'],
      [0.99, 'Vault', 'Vault'],
    ] as const) {
      const { p, advance } = practice(() => roll)
      p.d = 51.9
      p.speed = 40
      advance(tick)
      expect(p.roll).toBe(rollTime)
      expect(p.power).toBe('')
      advance(rollTime + tick)
      expect(p.power).toBe(item)
      p.d = defaultCourse.gates[1].d - 0.1
      p.x = 0
      advance(tick)
      expect(p.roll).toBe(rollTime)
      advance(rollTime + tick)
      expect([p.power, p.reserve]).toEqual([item, reserve])
      p.d = defaultCourse.gates[2].d - 0.1
      p.x = -8
      advance(tick)
      expect(p.roll).toBe(0)
      expect([p.power, p.reserve]).toEqual([item, reserve])
    }
  })
  it('uses the position at pickup even if the front and back swap during the spin', () => {
    const state = race()
    state.time = 1
    for (const p of state.drivers) {
      p.bot = false
      p.d = 51.5 + p.id * 0.05
      p.x = p.id === 7 ? -9 : p.id === 0 ? 9 : 0
      p.speed = 40
    }
    const last = state.drivers[0]
    const first = state.drivers[7]
    step(state, [])
    last.d = 100
    first.d = 45
    for (let i = 0; i < rollTime / tick; i++) step(state, [], () => 0.75)
    expect(first.power).toBe('Banana')
    expect(last.power).toBe('Star')
  })
  it('spends once per press and protects against a same-tick Nova regardless of seat order', () => {
    const { state, p, input, advance } = practice()
    p.x = -4.5
    p.d = 51
    p.speed = 44
    advance(rollTime + 0.08)
    expect(p.power).toBe('Surge')
    input.use = true
    advance(0.1)
    expect(p.power).toBe('')
    expect(p.boost).toBeGreaterThan(2)
    const q = driver(1, undefined, false)
    q.power = 'Aegis'
    q.d = p.d + 8
    state.drivers.push(q)
    p.power = 'Nova'
    advance(tick)
    expect(p.power).toBe('Nova')
    input.use = false
    advance(tick)
    step(state, [
      { ...controls(), use: true },
      { ...controls(), use: true },
    ])
    expect(p.wave).toBeGreaterThan(0)
    expect(q.shield).toBe(specs[q.car].armor)
    expect(q.bubble).toBeGreaterThan(0)
  })
  it('spins a pursuer across the lap seam and consumes the peel once', () => {
    const { state, p, input, advance } = practice()
    const q = driver(1, undefined, false)
    state.drivers.push(q)
    p.d = length + 2
    p.lapTimes = [1]
    p.x = q.x = 0
    q.coins = 8
    q.d = length - 9
    q.speed = 45
    p.power = 'Banana'
    input.use = true
    advance(tick)
    expect(state.peels).toHaveLength(1)
    expect(state.peels[0].owner).toBe(p.id)
    advance(0.15)
    expect(state.peels).toHaveLength(0)
    expect(q.stun).toBeGreaterThan(0)
    expect(q.coins).toBe(0)
    expect(p.kos).toBe(1)
    expect(p.stun).toBe(0)
  })
  it('lets airborne racers clear a peel and expires missed traps', () => {
    const { state, p, input, advance } = practice()
    const q = driver(1, undefined, false)
    state.drivers.push(q)
    p.d = 40
    p.x = q.x = 0
    q.d = 36
    q.air = 4
    q.speed = 42
    p.power = 'Banana'
    input.use = true
    advance(0.15)
    expect(state.peels).toHaveLength(1)
    advance(peelLife)
    expect(state.peels).toHaveLength(0)
    expect(p.kos).toBe(0)
  })
  it('boosts through a peel and spins a rival on contact only while Star is active', () => {
    const { state, p, input, advance } = practice()
    const q = driver(1, undefined, false)
    state.drivers.push(q)
    p.d = 100
    p.x = q.x = 0
    q.d = 109
    p.speed = 50
    p.power = 'Star'
    q.power = 'Banana'
    input.use = true
    step(state, [input, { ...controls(), use: true }])
    advance(0.2)
    expect(p.speed).toBeGreaterThan(specs[p.car].max)
    expect(state.peels).toHaveLength(0)
    expect(p.shield).toBe(specs[p.car].armor)
    expect(q.stun).toBeGreaterThan(0)
    expect(p.kos).toBe(1)
    advance(starTime)
    expect(p.star).toBe(0)
    q.power = 'Nova'
    q.d = p.d - 10
    step(state, [input, { ...controls(), use: true }])
    expect(p.shield).toBeLessThan(specs[p.car].armor)
  })
  it.each(chassis)(
    'finishes a three-lap %s race with seven opponents and stable finish order',
    (car) => {
      const state = race(1)
      const p = driver(0, { car, skin: 0, character: 'ranger', name: 'Pip' }, false)
      state.drivers[0] = p
      let draw = 0
      const random = () => (draw = (draw + 0.37) % 1)
      for (let i = 0; i < 12_000; i++) {
        const bend = bendAt(p.d + 10)
        const steer = Math.min(1, Math.max(-1, bend * 28 - p.x * 0.12 - p.side * 0.04))
        step(state, [{ ...controls(), gas: true, steer, use: !!p.power }], random)
      }
      const order = standings(state)
      expect(order).toHaveLength(8)
      let previousTime = 0
      for (const q of order) {
        expect(q.lapTimes).toHaveLength(laps)
        if (!q.finish) throw new Error(q.name + ' did not finish')
        expect(q.finish.time).toBeGreaterThan(90)
        expect(q.d).toBeCloseTo(length * laps)
        expect(q.finish.time).toBeGreaterThanOrEqual(previousTime)
        previousTime = q.finish.time
      }
    },
  )
})
describe('comeback items', () => {
  it('reserves the strongest draws for the back and increases recovery odds with the gap', () => {
    const state = race()
    state.time = 45
    const pool = (rank: number, gap: number) =>
      Array.from({ length: 1000 }, (_, i) => drawPower(rank, gap, (i + 0.5) / 1000, '', state))
    const leader = pool(1, 0)
    const close = pool(8, 20)
    const distant = pool(8, 300)
    const cometCount = (items: string[]) => items.filter((item) => item === 'Comet').length
    expect(cometCount(leader)).toBe(0)
    expect(leader).not.toContain('Star')
    expect(leader).not.toContain('Storm')
    expect(leader).not.toContain('Crown')
    expect(cometCount(close)).toBeGreaterThan(100)
    expect(cometCount(distant)).toBeGreaterThan(cometCount(close))
    expect(distant).not.toContain('Banana')
    expect(new Set([1, 2, 4, 6, 8].flatMap((rank) => pool(rank, 20)))).toEqual(new Set(powers))
    for (const [i] of distant.entries())
      expect(drawPower(8, 300, i / 1000, 'Comet', state)).not.toBe('Comet')
  })
  it.each(sharedPowers)(
    'locks %s at the start, while held and for 30 seconds after use',
    (power) => {
      const { state, p, input, advance } = practice()
      const available = () =>
        Array.from({ length: 1000 }, (_, i) => drawPower(7, 90, i / 1000, '', state)).includes(
          power,
        )
      state.time = 29
      expect(available()).toBe(false)
      state.time = 30
      expect(available()).toBe(true)
      p.power = 'Surge'
      p.reserve = power
      expect(available()).toBe(false)
      input.use = true
      advance(tick)
      expect(p.power).toBe(power)
      expect(available()).toBe(false)
      input.use = false
      advance(tick)
      input.use = true
      advance(tick)
      expect(p.power).toBe('')
      input.gas = input.use = false
      expect(atDeadline(30, (n) => advance(n * tick), available)).toEqual([false, true, true])
    },
  )
  it('keeps a second projectile or trap out of the reserve', () => {
    const state = race()
    state.time = 45
    const draws = Array.from({ length: 1000 }, (_, i) =>
      drawPower(4, 50, i / 1000, 'Tracker', state),
    )
    expect(draws).toContain('Surge')
    for (const attack of ['Banana', 'Bloom', 'Skipper', 'Swarm', 'Mine', 'Tracker', 'Crown'])
      expect(draws).not.toContain(attack)
  })
  it('turns the last kart into a protected autopilot and gives control back after overtaking', () => {
    const { state, p, input, advance } = practice(() => 0.99)
    state.time = 40
    p.d = 420
    p.x = 10
    p.coins = 4
    p.roll = tick
    p.rollPlace = 8
    p.rollGap = 140
    for (let i = 1; i < 8; i++) {
      const q = driver(i, undefined, false)
      q.d = p.d + 20 * i
      q.x = 0
      state.drivers.push(q)
    }
    advance(tick)
    expect(p.power).toBe('Comet')
    input.use = true
    input.gas = false
    input.brake = true
    input.steer = 1
    state.peels.push({ owner: 1, d: 423, x: 5, life: 5 })
    advance(1)
    expect(p.speed).toBeGreaterThan(90)
    expect(Math.abs(p.x)).toBeLessThan(0.2)
    expect(p.shield).toBe(specs[p.car].armor)
    expect(p.fall).toBe(0)
    expect(p.kos).toBeGreaterThan(0)
    advance(1.7)
    expect(standings(state)[0]).toBe(p)
    expect(p.comet).toBe(0)
    expect(p.speed).toBeLessThan(68)
    expect(p.x).toBeGreaterThan(0)
  })
  it('finishes in Comet without skipping timing or leaving the kart transformed', () => {
    const { p, input, advance } = practice()
    p.d = length * laps - 10
    p.lapTimes = [40, 40]
    p.power = 'Comet'
    input.use = true
    advance(0.6)
    expect(p.finish?.time).toBeGreaterThan(0)
    expect(p.comet).toBe(0)
    expect(p.d).toBe(length * laps)
  })
  it.each(['Nova', 'Aegis', ''] as const)(
    'warns the actual leader across laps and allows a %s counter',
    (defense) => {
      const { state, p, input, advance } = practice()
      const near = driver(1, undefined, false)
      const leader = driver(2, undefined, false)
      state.drivers.push(near, leader)
      p.d = length - 20
      near.d = length - 10
      leader.d = length + 37
      leader.lapTimes = [30]
      leader.coins = 9
      p.power = 'Crown'
      input.use = true
      advance(0.4)
      expect(incomingCrown(state, leader)).toBe(true)
      expect(incomingCrown(state, near)).toBe(false)
      expect(leader.stun).toBe(0)
      leader.power = defense
      step(state, [controls(), controls(), { ...controls(), use: true }])
      advance(1)
      expect(state.orbs).toHaveLength(0)
      expect(leader.coins).toBe(defense ? 9 : 0)
      expect(!!leader.stun).toBe(!defense)
    },
  )
  it('warns only the chased driver and lets a dropped peel catch the Tracker across the lap line', () => {
    const { state, p, input, advance } = practice()
    const chaser = driver(1, undefined, false)
    state.drivers.push(chaser)
    chaser.d = length - 40
    p.d = length + 2
    p.lapTimes = [42]
    p.x = chaser.x = 0
    p.speed = 47
    p.power = 'Banana'
    chaser.power = 'Tracker'
    step(state, [input, { ...controls(), use: true }])
    expect(incomingPower(state, p)).toBe('Tracker')
    expect(incomingPower(state, chaser)).toBe('')
    input.use = true
    advance(0.5)
    expect(p.notice).toBe('Tracker blocked')
    expect(state.orbs).toHaveLength(0)
    expect(state.peels).toHaveLength(0)
    expect(p.stun).toBe(0)
    expect(incomingPower(state, p)).toBe('')
  })
  it('keeps a peel outside the incoming lane and lets the Tracker arrive', () => {
    const { state, p, advance } = practice()
    state.drivers.push(driver(1, undefined, false))
    p.d = 140
    p.x = 3
    state.peels.push({ owner: 0, d: 130, x: -3, life: 5 })
    state.orbs.push({ owner: 1, target: 0, kind: 'Tracker', age: 0, d: 120, x: 3, side: 0 })
    advance(0.3)
    expect(p.stun).toBeGreaterThan(0)
    expect(state.peels).toHaveLength(1)
  })
  it('shields against a same-tick Storm and recovers after shrinking', () => {
    const { state, p, input, advance } = practice()
    const q = driver(1, undefined, false)
    const r = driver(2, undefined, false)
    state.drivers.push(q, r)
    p.power = 'Storm'
    q.power = 'Aegis'
    r.d = 320
    r.speed = 50
    input.use = true
    step(state, [input, input, input])
    expect(q.shock).toBe(0)
    expect(r.shock).toBeGreaterThan(3)
    expect(r.speed).toBeLessThan(40)
    advance(3.3)
    expect(r.shock).toBe(0)
  })
  it('phases past traffic and steals a spare without replacing either primary', () => {
    const { state, p, input, advance } = practice()
    const q = driver(1, undefined, false)
    state.drivers.push(q)
    p.power = 'Ghost'
    p.reserve = 'Storm'
    q.power = 'Surge'
    q.reserve = 'Aegis'
    input.use = true
    advance(tick)
    expect(p.ghost).toBeGreaterThan(0)
    expect([p.power, p.reserve, q.power, q.reserve]).toEqual(['Storm', 'Aegis', 'Surge', ''])
  })
  it('runs all eight Orbit beats from one press without consuming the reserve', () => {
    const { state, p, input, advance } = practice()
    p.power = 'Orbit'
    p.reserve = 'Vault'
    input.use = true
    input.gas = false
    advance(0.8)
    expect(state.peels).toHaveLength(1)
    advance(1.5)
    expect(p.wave).toBeGreaterThan(0)
    advance(3.4)
    expect(p.star).toBeGreaterThan(0)
    expect(p.bubble).toBeGreaterThan(0)
    expect(p.orbit).toBe(0)
    expect(p.power).toBe('Vault')
  })
  it.each(powers)('replicates %s activation and expiry to the room', (power) => {
    const state = race()
    state.time = 15
    for (const q of state.drivers) {
      q.bot = false
      q.d = 100 + q.id * 18
    }
    state.drivers[0].power = power
    const frame = { room: 'ABCDE', id: 0, host: 0, started: true, state }
    step(state, [{ ...controls(), use: true }])
    expect(parseFrame(JSON.stringify(frame))).toEqual(frame)
    if (power === 'Trio' || power === 'Bunch') {
      expect(state.drivers[0].spent).toBe(1)
      for (let i = 0; i < 2; i++) {
        step(state, [])
        step(state, [{ ...controls(), use: true }])
      }
      expect(state.drivers[0].spent).toBe(0)
    }
    expect(state.drivers[0].power).not.toBe(power)
    for (let i = 0; i < 720; i++) step(state, [])
    expect(state.orbs).toHaveLength(0)
    expect(parseFrame(JSON.stringify(frame))).toEqual(frame)
  })
})
describe('race room messages', () => {
  it('accepts trimmed chat and rejects spoofed senders, invalid votes and forced starts', () => {
    expect(parseAction(JSON.stringify({ chat: '  Hi  ' }))).toEqual({ chat: 'Hi' })
    for (const invalid of [
      { chat: '  ' },
      { chat: 'x'.repeat(161) },
      { chat: 'Hi', name: 'Spoof' },
      { vote: 999, ready: true },
      'start',
    ])
      expect(() => parseAction(JSON.stringify(invalid))).toThrow()
  })

  it('roundtrips complete frames and rejects forged controls or incompatible grids', () => {
    const state = race(2)
    state.drivers[0].power = 'Banana'
    state.drivers[0].reserve = 'Star'
    state.drivers[0].coins = 5
    state.coinTimers[1] = 92
    state.boxTimers[1] = 23
    state.readyAt.Storm = 75
    state.drivers[2].doubleRoll = true
    state.drivers[1].star = starTime
    state.drivers[2].roll = rollTime
    state.peels.push({ owner: 1, x: -3, d: 452, life: 4 })
    const frame = { room: 'ABC23', id: 0, host: 0, started: true, state }
    expect(parseFrame(JSON.stringify(frame))).toEqual(frame)
    state.boxTimers.push(0)
    expect(parseFrame(JSON.stringify(frame))).toBeUndefined()
    state.boxTimers.pop()
    state.boxTimers[1] = boxRespawnTicks + 1
    expect(parseFrame(JSON.stringify(frame))).toBeUndefined()
    state.boxTimers[1] = 0
    state.drivers[0].heading = 12
    expect(parseFrame(JSON.stringify(frame))).toBeUndefined()
    state.drivers[0].heading = 0
    state.orbs.push({ owner: 0, target: -1, kind: 'Crown', age: 0.1, d: 40, x: 0, side: 0 })
    expect(parseFrame(JSON.stringify(frame))).toBeUndefined()
    state.orbs.pop()
    state.drivers[0].comet = 60
    expect(parseFrame(JSON.stringify(frame))).toBeUndefined()
    state.drivers[0].comet = 0
    state.drivers[0].coins = 11
    expect(parseFrame(JSON.stringify(frame))).toBeUndefined()
    state.drivers[0].coins = 5
    state.coinTimers.pop()
    expect(parseFrame(JSON.stringify(frame))).toBeUndefined()
    state.coinTimers.push(0)
    expect(() =>
      parseAction(JSON.stringify({ ...controls(), coins: 10, reserve: 'Star' })),
    ).toThrow()
    state.peels[0].owner = 8
    expect(parseFrame(JSON.stringify(frame))).toBeUndefined()
    state.peels[0].owner = 1
    state.drivers[1].star = starTime + 1
    expect(parseFrame(JSON.stringify(frame))).toBeUndefined()
    state.drivers[1].star = 0
    expect(() => parseAction(JSON.stringify({ ...controls(), fire: true }))).toThrow()
    expect(() => parseAction(JSON.stringify({ ...controls(), power: 'Star' }))).toThrow()
    state.drivers.pop()
    expect(parseFrame(JSON.stringify(frame))).toBeUndefined()
    expect(() => parseAction(JSON.stringify({ ...controls(), steer: 9 }))).toThrow()
    expect(() =>
      parseJoin(
        JSON.stringify({
          car: 'plane',
          skin: 0,
          name: 'Test',
          level: 1,
          protocol: raceProtocol,
          room: '',
        }),
      ),
    ).toThrow()
  })
})

describe('Slipstream deadlines', () => {
  it.each([
    ['hop', hopTime],
    ['flux', fluxTime],
    ['coinKick', coinKickTime],
    ['ghost', 3],
    ['shock', 3.2],
    ['ink', 3.4],
    ['star', starTime],
    ['boost', 2.4],
    ['stun', 0.74],
    ['safe', 3.25],
    ['bubble', 4.2],
    ['hit', 1],
    ['show', 0.85],
    ['wave', 0.62],
    ['fall', recoveryTime],
    ['comet', 0.65],
    ['fever', 5],
    ['chomp', 4],
    ['orbit', 5.6],
  ] as const)('expires %s on its first eligible tick', (key, seconds) => {
    const { p, input, frames } = practice()
    input.gas = false
    p[key] = seconds
    expect(atDeadline(seconds, frames, () => !!p[key])).toEqual([true, false, false])
  })

  it('reveals the item on the last tick of a roll', () => {
    const { p, input, frames } = practice()
    input.gas = false
    p.roll = rollTime
    expect(atDeadline(rollTime, frames, () => !!p.power)).toEqual([false, true, true])
  })

  it.each([-1, 0, 1])('allows a coin pickup %i ticks from respawn', (offset) => {
    const { p, state, input, frames } = practice()
    input.gas = false
    const coin = coins[0]
    state.coinTimers[0] = coinRespawnTicks
    frames(coinRespawnTicks + offset - 1)
    p.d = coin.d - 0.2
    p.x = coin.x
    p.speed = 40
    frames(1)
    expect(p.coins).toBe(offset < 0 ? 0 : 1)
  })

  it('starts Slipstream when the grid countdown reaches zero', () => {
    const { p, state, frames } = practice()
    state.time = -3.2
    expect(atDeadline(3.2, frames, () => p.speed > 0)).toEqual([false, true, true])
  })

  it.each([-1, 0, 1])('allows a box pickup %i ticks from respawn', (offset) => {
    const { p, state, input, frames } = practice()
    input.gas = false
    const box = defaultCourse.boxes[0]
    state.boxTimers[0] = boxRespawnTicks
    frames(boxRespawnTicks + offset - 1)
    p.d = box.d - 0.2
    p.x = box.x
    p.speed = 40
    frames(1)
    expect(!!p.roll).toBe(offset >= 0)
  })

  it.each([
    ['peels', peelLife],
    ['loose', 5],
  ] as const)('clears %s when their lifetime ends', (kind, seconds) => {
    const { p, state, input, frames } = practice()
    input.gas = false
    const item = { owner: p.id, x: 0, d: p.d + 40, life: seconds }
    state[kind].push(item)
    expect(atDeadline(seconds, frames, () => state[kind].length)).toEqual([1, 0, 0])
  })

  it.each([
    ['Bloom', 1.1],
    ['Skipper', 2.6],
  ] as const)('expires a missed %s projectile', (kind, seconds) => {
    const { p, state, input, frames } = practice()
    input.gas = false
    state.orbs.push({ kind, owner: p.id, target: -1, x: 0, d: p.d, side: 0, age: 0 })
    expect(atDeadline(seconds, frames, () => state.orbs.length)).toEqual([1, 0, 0])
  })
})
