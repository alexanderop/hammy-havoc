import { readFileSync } from 'node:fs'
import { stations } from '../src/marigold/receiver'
import { expect, test } from 'vitest'
import {
  Morning,
  objectives,
  warning,
  cloud,
  clear,
  ground,
  flight,
  finale,
  postcards,
  distance,
  nest,
  launch,
  type Controls,
} from '../src/marigold/mission'
import { saved } from '../src/savedSettings'

const move: Controls = { forward: 1, side: 0, turn: 0, jet: false, sprint: false }

function approach(m: Morning) {
  m.faceGoal()
  for (let i = 0; i < 650 && !m.prompt; i++) m.tick(1 / 60, { ...move, jet: m.flying })
  expect(m.prompt, m.goal.title).toBe(m.goal.action)
  expect(m.prompt).not.toBe('')
}
test('walk, drive, reunite six hatchlings and fly to the lighthouse in order', () => {
  const m = new Morning()
  m.interact()
  expect(m.stage).toBe(0)
  for (let stage = 0; stage < flight; stage++) {
    approach(m)
    if (stage === 4) expect(distance(m.follower, nest)).toBeLessThan(5.5)
    m.interact()
    expect(m.stage).toBe(stage + 1)
  }
  approach(m)
  expect(m.stage).toBe(finale - 1)
  m.interact()
  expect(m.dialogue).toBeUndefined()
  expect(m.receiver?.strength).toBeLessThan(10)
  m.interact()
  expect(m.receiver?.response).toBe(false)
  for (const delta of [-3, 7, -9]) {
    m.receiver?.tune(delta)
    expect(m.receiver?.strength).toBe(10)
    m.interact()
    expect(m.receiver?.response).toBe(true)
    expect(m.dialogue).toBe(m.receiver?.station)
    m.interact()
  }
  expect(m.stage).toBe(finale)
  expect(m.dialogue).toBe(warning)
  m.tick(3, move)
  expect(m.dialogue).toBeUndefined()
  m.tick(3, move)
  expect(m.dialogue).toBe(cloud)
})
test('every line has a distinct local recording', () => {
  const script = [...objectives, ...stations, warning, cloud]
  expect(new Set(script.map((cue) => cue.clip)).size).toBe(script.length)
  for (const { clip } of script) {
    const file = new URL('../public/announcer/marigold-' + clip + '.mp3', import.meta.url)
    expect(readFileSync(file).length, clip).toBeGreaterThan(4000)
  }
})
test('every saved stage resumes with a clear path to its next interaction', () => {
  for (let i = 0; i <= flight; i++) {
    const m = new Morning(i)
    expect(clear(m.x, m.z)).toBe(true)
    approach(m)
  }
})
test('falling between rings returns the player to the launch pad', () => {
  const m = new Morning(flight)
  for (let i = 0; i < 125; i++) m.tick(1 / 60, { ...move, jet: true })
  expect(m.stage).toBeGreaterThan(flight)
  for (let i = 0; i < 120; i++) m.tick(1 / 60, { ...move, forward: 0 })
  expect(m.stage).toBe(flight)
  expect(distance(m, launch)).toBe(0)
})
test('cards are reachable, saved once, and never advance the story', () => {
  const m = new Morning()
  for (const [index, p] of postcards.entries()) {
    expect(ground(p.x, p.z) && clear(p.x, p.z)).toBe(true)
    m.x = p.x
    m.z = p.z
    expect(m.prompt).toBe('Read postcard')
    m.interact()
    m.interact()
    expect(m.cardCount).toBe(index + 1)
    expect(m.stage).toBe(0)
  }
  expect(new Morning(0, m.cards).cardCount).toBe(3)
  for (const key of ['marigoldCards', 'marigoldStage'] as const) {
    expect(saved(key, { getItem: () => '9999' })).toBe(0)
  }
})

test('the buggy slows into the bay even when the driver holds forward', () => {
  const m = new Morning(2)
  for (let i = 0; i < 600; i++) m.tick(1 / 60, move)
  expect(m.prompt).toBe('Park and get out')
  expect(m.speed).toBeLessThan(0.1)
  m.interact()
  expect(m.goal.title).toBe('Find the missing hatchling')
})
