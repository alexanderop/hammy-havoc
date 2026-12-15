import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { Journey, idle } from '../src/voyage/journey'
import { chapters, story } from '../src/voyage/chapters'
import { dialogue, replies } from '../src/voyage/dialogue'
import { range } from '../src/voyage/routes'
import { logbook } from '../src/voyage/save'

test('all twelve chapters have a place and every scripted call has a local performance', () => {
  expect(story.map((c) => c.id)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1))
  const lines = new Set(chapters.flatMap((c) => c.stops.map((s) => s.voice)))
  for (const name of Object.keys(dialogue)) {
    expect([...lines, ...Object.keys(replies)], name).toContain(name)
    const file = name === 'again' ? 'marigold-greeting' : 'voyage-' + name
    expect(
      readFileSync(new URL('../public/announcer/' + file + '.mp3', import.meta.url)).length,
      file,
    ).toBeGreaterThan(4000)
  }
})

test('the flight log restores each mission independently, rejects corrupt data and remembers finds on replay', () => {
  const state = new Map([
    ['aurelia.2.stage', '-1'],
    ['aurelia.3.stage', '4200'],
    ['aurelia.0.next', 'hello'],
  ])
  const save = logbook({
    getItem: (key) => state.get(key) ?? null,
    setItem: (key, value) => {
      state.set(key, value)
    },
  })
  expect(save.next()).toBe(1)
  expect(save.entry(2).stage).toBe(0)
  expect(save.entry(3).stage).toBe(0)
  save.save(2, 2, 2, 74)
  save.save(3, 4, 0, 35)
  expect(save.entry(2)).toEqual({ stage: 2, cards: 2, seconds: 74, complete: false })
  save.save(2, 8, 1, 206, true)
  expect(save.entry(2)).toEqual({ stage: 0, cards: 3, seconds: 206, complete: true })
  expect(save.next()).toBe(3)
  expect(save.entry(3).stage).toBe(4)
  save.save(2, 0, 0, 0)
  expect(save.entry(2).cards).toBe(3)
  expect(save.entry(2).complete).toBe(true)
})

function solve(m: Journey) {
  const panel = m.panel
  if (!panel) return
  if (panel.task === 'power') m.press(panel.values.findIndex((v) => v !== 0))
  else if (panel.task === 'align' && Math.abs(panel.pointer - panel.window) < 0.06) m.press()
  else if (panel.task === 'echo' && panel.preview < 0) m.press(panel.pattern[panel.entered])
}
// Drive via controls only. Never assign the player position or advance a stage directly.
test.each([1, -1])('travel from the reef to the epilogue, branch %i', (side) => {
  for (const chapter of chapters) {
    const m = new Journey(chapter)
    const seen = new Set<number>()
    for (let f = 0; f < 30_000 && !m.finished; f++) {
      seen.add(m.stage)
      if (m.goal.fork && !m.forked) m.choose(side)
      if (m.panel) {
        solve(m)
        m.tick(1 / 30, idle)
        continue
      }
      if (m.prompt) {
        m.interact()
        continue
      }
      const fire = m.drones.length > 0
      const next = m.gateTarget
      const rise = next
        ? m.p.y + 1 < next.y
        : ['tide', 'surge', 'wrecks'].includes(m.goal.hazard ?? '')
      const forward =
        fire || (next && range(m.p, next) < 2 && Math.abs(m.p.y + 1 - next.y) > 3) ? 0 : 1
      m.tick(1 / 30, { ...idle, guide: true, forward, fire, rise })
      m.effects = []
    }
    expect(m.finished, chapter.place + ' · ' + m.goal.title).toBe(true)
    expect(seen.size).toBe(chapter.stops.length)
  }
})

test('an unfinished route, a live collector or a missed gate prevents an early exit', () => {
  for (const stage of [0, 1, 3]) {
    const m = new Journey(chapters[0], stage)
    m.p = { ...m.goal }
    m.interact()
    expect(m.stage).toBe(stage)
  }
})

test('the shallow crossing takes the ranger below the waterline and back onto dry land', () => {
  const m = new Journey(chapters[0], 1)
  m.choose(0)
  let splashed = false
  for (let frame = 0; frame < 3000 && !m.inArena; frame++) {
    m.tick(1 / 30, { ...idle, guide: true, forward: 1 })
    if (m.wading && m.effects.includes('splash')) splashed = true
    m.effects = []
  }
  expect(splashed).toBe(true)
  expect(m.inArena).toBe(true)
  expect(m.wading).toBe(false)
  expect(m.mode).toBe('walk')
})
test('boosting a buggy lets the ranger board the moving freight train before the siding', () => {
  const m = new Journey(chapters[2], 4)
  for (let frame = 0; frame < 1200 && !m.prompt; frame++)
    m.tick(1 / 30, { ...idle, guide: true, forward: 1, boost: true })
  expect(m.prompt).toBe('Jump aboard')
  expect(m.near).toBeGreaterThan(50)
  m.interact()
  expect(m.mode).toBe('rail')
})

test('the elevated train gets ambushed along the journey, then starts moving again', () => {
  const m = new Journey(chapters[4], 2)
  const stops: number[] = []
  for (let i = 0; i < 3200 && !m.prompt; i++) {
    const wave = m.wave
    m.tick(1 / 30, { ...idle, guide: true, fire: m.drones.length > 0 })
    if (m.wave !== wave) stops.push(m.progress)
  }
  expect(stops.map((v) => Math.round(v * 100))).toEqual([19, 54, 89])
  expect(m.prompt).toBe('Defend the last carriage')
})
