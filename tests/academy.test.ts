import { expect, test } from 'vitest'
import { Course, missions, practiceOptions, type Mission } from '../src/academy'
import { Game, input, type Input } from '../src/game'
import { simulationHz } from '../src/performance'

const lobby = {
  name: 'Sunny',
  skin: 21,
  room: 'ABCDE',
  online: true,
  players: 8,
  mode: 2,
  map: 1,
  level: 2,
}
function begin(id: Mission['id']) {
  const mission = missions.find((m) => m.id === id)!
  const game = new Game(practiceOptions(lobby, mission))
  const course = new Course(mission, game.state)
  const [pilot, mochi] = game.state.players
  function play(action: Partial<Input>, frames = 1) {
    game.inputs[0] = { ...input(), yaw: pilot.yaw, pitch: pilot.pitch, first: true, ...action }
    for (let i = 0; i < frames && !course.complete; i++) {
      game.step(1 / simulationHz)
      course.advance()
      game.shots.length = 0
    }
    return course.index
  }
  return { game, course, pilot, mochi, play }
}

test('practice is local, preserves the Ranger and leaves the lobby alone', () => {
  const { game, course, play } = begin('splash')
  expect(game.options).toMatchObject({
    name: 'Sunny',
    skin: 21,
    online: false,
    room: '',
    players: 2,
    level: 0,
  })
  expect(lobby.online).toBe(true)
  expect(game.state.players).toHaveLength(1)
  play({}, simulationHz * 181)
  expect(game.state.winner).toBe(-1)
  expect(course.index).toBe(0)
})

test('cross the pool, dash, sprint, jump, burn fuel, land and dance', () => {
  const { course, play } = begin('splash')
  expect(play({ forward: 1 }, 48)).toBe(1)
  expect(play({ dash: true })).toBe(2)
  expect(play({ dash: true, forward: 1 }, 24)).toBe(3)
  expect(play({ jump: true, fly: true })).toBe(4)
  expect(play({ fly: true }, 44)).toBe(5)
  expect(play({}, 180)).toBe(6)
  play({ dance: true }, 120)
  expect(course.complete).toBe(true)
})

test('Mochi waits while shields recover, then counts a real knockout', () => {
  const { play, course, pilot, mochi } = begin('duel')
  expect(pilot.shield).toBeLessThan(90)
  expect(play({}, 245)).toBe(1)
  expect(mochi.bot).toBe(false)
  expect(play({ first: false })).toBe(2)
  expect(play({ zoom: true })).toBe(3)
  expect(play({ zoom: true, fire: true }, 6)).toBe(3)
  play({ zoom: true, fire: true, yaw: Math.atan2(2.4, 12) }, 180)
  expect(pilot.kos).toBe(1)
  expect(course.complete).toBe(true)
})

test('load, swap, select a sticky, throw, strike and take the sword', () => {
  const { play, course } = begin('kit')
  expect(play({ reload: true }, 95)).toBe(1)
  expect(play({ swap: true }, 18)).toBe(2)
  expect(play({ changeBomb: true })).toBe(3)
  expect(play({ grenade: true }, 75)).toBe(4)
  expect(play({ melee: true }, 65)).toBe(5)
  play({ forward: 1 }, 42)
  play({ take: true })
  expect(course.complete).toBe(true)
})

test('zone and flag tasks require actual points', () => {
  const zone = begin('zone')
  expect(zone.play({ forward: 1 }, 78)).toBe(1)
  zone.play({}, 200)
  expect(zone.course.complete).toBe(true)
  const flag = begin('flags')
  expect(flag.play({ forward: 1 }, 68)).toBe(1)
  flag.play({ forward: -1 }, 365)
  expect(flag.game.state.ctf?.scores[0]).toBe(1)
  expect(flag.course.complete).toBe(true)
})

test('drive, reboard after an early exit, boost, switch and dismount', () => {
  const { play, course } = begin('buggy')
  expect(play({ take: true })).toBe(1)
  expect(play({ take: true })).toBe(1)
  expect(course.current?.title).toBe('Board the Riptide')
  expect(play({ take: true })).toBe(1)
  expect(play({ forward: 1 }, 36)).toBe(2)
  expect(play({ forward: 1, dash: true })).toBe(3)
  expect(play({ swap: true })).toBe(4)
  play({ take: true })
  expect(course.complete).toBe(true)
})
test('strafe and fire in a Manta', () => {
  const { play, course } = begin('skimmer')
  expect(play({ take: true })).toBe(1)
  expect(play({ right: -1 }, 30)).toBe(2)
  expect(play({ fire: true }, 24)).toBe(3)
  play({ take: true })
  expect(course.complete).toBe(true)
})
test('take off, roll, fire and descend in the Kestrel', () => {
  const { play, course } = begin('plane')
  expect(play({ take: true })).toBe(1)
  expect(play({ fly: true }, 70)).toBe(2)
  expect(play({ swap: true }, 60)).toBe(3)
  expect(play({ rocket: true })).toBe(4)
  play({ descend: true }, 30)
  expect(course.complete).toBe(true)
})
test('Crownwing can leap and land a dive at the training spawn', () => {
  const { play, course } = begin('mech')
  expect(play({ take: true })).toBe(1)
  expect(play({ fire: true }, 15)).toBe(2)
  expect(play({ fly: true, jump: true }, 40)).toBe(3)
  play({ melee: true }, 75)
  expect(course.complete).toBe(true)
})
test('launch to the island, collect the crab, then return', () => {
  const { play, course } = begin('crab')
  expect(play({ take: true })).toBe(1)
  expect(play({ forward: 1 }, 28)).toBe(2)
  play({ forward: -1, right: -1 }, 40)
  play({ take: true })
  expect(course.complete).toBe(true)
})
test('down a saucer in Invasion', () => {
  const { play, course } = begin('invasion')
  play({ fire: true }, 120)
  expect(course.complete).toBe(true)
})
test('beat an active bot in the rematch', () => {
  const { play, course, pilot, mochi } = begin('final')
  expect(mochi.bot).toBe(true)
  for (let i = 0; i < simulationHz * 25 && !course.complete; i++) {
    const x = mochi.p.x - pilot.p.x,
      z = mochi.p.z - pilot.p.z
    play({
      yaw: Math.atan2(x, -z),
      pitch: Math.atan2(mochi.p.y - pilot.p.y - 0.25, Math.hypot(x, z)),
      fire: true,
    })
  }
  expect(course.complete).toBe(true)
})

test('an early swap prompts recovery without awarding a reload', () => {
  const { course, play } = begin('kit')
  expect(play({ swap: true }, 24)).toBe(0)
  expect(course.current?.title).toBe('Find your Carbine')
  expect(play({ swap: true }, 24)).toBe(0)
  expect(course.current?.title).toBe('Top up your gear')
  expect(play({ reload: true }, 95)).toBe(1)
})
test('changing seats before driving gives a way back to the wheel', () => {
  const { course, play } = begin('buggy')
  play({ take: true })
  expect(play({ swap: true })).toBe(1)
  expect(course.current?.title).toBe('Take the wheel')
  expect(play({ swap: true })).toBe(1)
  expect(course.current?.title).toBe('Roll out')
})
test('Mochi reaching ten points does not end the rematch', () => {
  const { course, game, mochi, play } = begin('final')
  mochi.score = 10
  expect(play({}, 2)).toBe(0)
  expect(game.state.winner).toBe(-1)
  expect(course.complete).toBe(false)
})
