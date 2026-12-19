import { driver, race, standings, type Race } from './simulation.ts'
import { course, tracks } from './tracks/registry.ts'

export const goldenPaw = {
  id: 'golden-paw',
  name: 'Golden Paw Cup',
  tracks: ['sunflower-speedway', 'willow-creek', 'inferno-foundry', 'aurora-run'],
  points: [15, 12, 10, 8, 6, 4, 2, 1],
}
export const raceEvents = [goldenPaw, ...tracks].map(({ id, name }, index) => ({ id, name, index }))

export function eventRace(event: string, level: number, skin: number) {
  const cup = event === goldenPaw.id
  const state = race(level, skin, course(cup ? goldenPaw.tracks[0] : event))
  if (cup) state.cup = { round: 0, points: state.drivers.map(() => 0), awarded: false }
  return state
}

// Freeze unfinished places by distance when the last human finishes or the grace period expires.
export function settleCup(state: Race) {
  const cup = state.cup
  if (!cup || cup.awarded) return
  let deadline = 600
  for (const { finish } of state.drivers) {
    if (finish?.by === 'human') deadline = Math.min(deadline, finish.time + 45)
  }
  if (state.time < deadline && state.drivers.some((p) => !p.bot && !p.finish)) return
  for (const [rank, p] of standings(state).entries()) cup.points[p.id] += goldenPaw.points[rank]
  cup.awarded = true
}
export function cupOrder(state: Race) {
  const order = standings(state)
  const cup = state.cup
  // Stable sort breaks ties by finishing position in the latest round.
  return cup ? order.sort((a, b) => cup.points[b.id] - cup.points[a.id]) : order
}
export function nextRound(state: Race, rematch = false) {
  const cup = state.cup
  if (!cup?.awarded) return
  if (rematch && cup.round !== goldenPaw.tracks.length - 1) return
  const round = rematch ? 0 : cup.round + 1
  const id = goldenPaw.tracks[round]
  if (!id) return
  const next = race(state.level, 0, course(id))
  next.cup = { round, points: rematch ? cup.points.map(() => 0) : [...cup.points], awarded: false }
  next.drivers = state.drivers.map(({ id, name, skin, character, car, bot }) =>
    driver(id, { name, skin, character, car }, bot),
  )
  return next
}
