import { expect, it } from 'vitest'
import { DamageView } from '../src/damageView'
import { Game, pt, type Shot } from '../src/game'
import { arenaSlot } from '../src/maps/registry'
import { advanceVitals, applyHit, flashDuration } from '../src/vitals'

function poolMatch() {
  return new Game({
    map: arenaSlot('splash-club')!,
    mode: 0,
    players: 8,
    level: 2,
    name: 'Pip',
    skin: 0,
    online: false,
    room: '',
  })
}

it('keeps the visor steady during overlapping volleys in an eight-player pool', () => {
  const match = poolMatch()
  const pilot = match.state.players[0]
  const view = new DamageView()
  const controls = match.inputs[0]
  controls.first = controls.fire = true
  controls.forward = 1
  controls.pitch = -0.1
  let crossfire = 0
  for (let frame = 0; frame < 240 && !pilot.dead; frame++) {
    match.step(1 / 60)
    const previous = view.impact
    view.advance(pilot, match.shots.splice(0), 1 / 60)
    if (pilot.dead) break
    expect(Math.abs(view.impact - previous)).toBeLessThan(0.25)
    if (view.incoming.size > 1 && pilot.sinceHit === 0 && previous === 1) {
      expect(view.impact).toBe(1)
      crossfire++
    }
  }
  expect(crossfire).toBeGreaterThan(2)
})

it.each([30, 60, 120])('eases a single hit in and out at %i fps without a shot event', (fps) => {
  const pilot = poolMatch().state.players[0]
  const view = new DamageView()
  applyHit(pilot, 9)
  const dt = 1 / fps
  view.advance(pilot, [], dt)
  expect(view.impact).toBeGreaterThan(0)
  expect(view.impact).toBeLessThan(0.5)
  for (let frame = 1; frame <= Math.ceil(flashDuration * fps); frame++) {
    advanceVitals(pilot, dt)
    view.advance(pilot, [], dt)
    if (frame === Math.round(0.1 * fps)) expect(view.impact).toBe(1)
  }
  expect(view.impact).toBe(0)
})

it('shows simultaneous attackers, merges pellets and clears stale directions', () => {
  const pilot = poolMatch().state.players[0]
  const view = new DamageView()
  const hit: Shot = {
    id: 1,
    hit: pilot.id,
    kind: 'shotgun',
    start: pt(-5, 1, pilot.p.z),
    end: pilot.p,
    ko: false,
  }
  applyHit(pilot, 9)
  view.advance(
    pilot,
    [
      hit,
      { ...hit, extra: true },
      { ...hit, id: 0 },
      { ...hit, hit: 4 },
      { ...hit, id: 3, mend: 5 },
    ],
    1 / 60,
  )
  view.advance(pilot, [{ ...hit, id: 2, start: pt(5, 1, pilot.p.z) }], 1 / 60)
  expect(view.incoming.size).toBe(2)
  expect(view.incoming.get(1)?.bearing).toBeCloseTo(-Math.PI / 2)
  expect(view.incoming.get(2)?.bearing).toBeCloseTo(Math.PI / 2)
  view.advance(pilot, [], 0.84)
  expect([...view.incoming.keys()]).toEqual([2])
  pilot.dead = 2.7
  view.advance(pilot, [hit], 1 / 60)
  expect(view.incoming.size).toBe(0)
  expect(view.impact).toBe(0)
})
