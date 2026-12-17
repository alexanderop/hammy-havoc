import { race, step } from '../src/race/simulation.ts'
import { tracks } from '../src/race/tracks/registry.ts'
for (const track of tracks) {
  const state = race(1, 0, track)
  const sections = track.sections.map(({ name, d }) => ({
    name,
    d,
    samples: 0,
    speed: 0,
    falls: 0,
    hits: 0,
  }))
  const latest = [...sections].reverse()
  let seed = 9
  const draw = () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647
  const last = state.drivers.map(() => ({ fall: 0, hit: 0 }))
  while (state.time < 300 && state.drivers.some((p) => !p.finish)) {
    step(state, [], draw)
    for (const p of state.drivers) {
      if (state.time < 0 || p.finish) continue
      const d = track.wrap(p.d)
      const section = latest.find((s) => s.d <= d) ?? sections[0]
      section.samples++
      section.speed += p.speed
      const before = last[p.id]
      if (p.fall && !before.fall) section.falls++
      if (p.hit > before.hit) section.hits++
      before.fall = p.fall
      before.hit = p.hit
    }
  }
  console.log(
    track.name,
    Math.round(track.length) + ' m · Normal · fastest lap',
    Math.min(...state.drivers.flatMap((p) => p.lapTimes)).toFixed(2) + ' s',
  )
  console.table(
    sections.map((s) => ({
      section: s.name,
      'km/h': Math.round((3.6 * s.speed) / s.samples),
      falls: s.falls,
      hits: s.hits,
    })),
  )
}
