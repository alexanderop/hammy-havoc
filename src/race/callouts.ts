import type { Course } from './tracks/compiler.ts'
import { lap, laps, type Driver, type Race } from './simulation.ts'
import { currentLane } from './tracks/definition.ts'

export function routeTip(p: Driver, track: Course, time: number) {
  if (p.stun || p.fall || p.finish || p.comet || p.d < 0 || !track.split) return ''
  const d = track.wrap(p.d)
  const { current, split, gliders } = track
  if (p.ride)
    return track.rides[p.ride - 1].kind === 'rail'
      ? 'Rail · Tap Drift to leap'
      : 'Wall · Tap Drift to leap'
  if (d >= gliders[0] - 122 && d < gliders[0] - 31) return '← Glide ×2   /   Dive →'
  if (p.gliding && d < gliders[0] + 78) return '← Items   /   Brake + → Turbo'
  if (d >= split[0] - 126 && d < split[0]) return '← Boost   /   Items →'
  if (current && d >= current[0] && d < current[0] + 96)
    return Math.abs(p.x - currentLane(time)) < 3.1 ? 'Riding the current' : 'Follow the teal arrows'
  const finish = track.kickers.find((k) => k.final)
  if (finish && d > finish.d - 134 && d < finish.d && lap(p) > 1)
    return lap(p) === laps ? 'Centre jump · Trick to finish' : 'Centre jump opens next lap'
  return ''
}

export function sector(p: Driver, track: Course, time: number) {
  const n = track.sections.length - 1
  const i = p.splits.length - 1
  if (n < 1 || i < 0 || time - p.splits[i] > 1.45 || p.fall || p.stun) return ''
  const name = track.sections[1 + (i % n)].name
  if (i < n) return name
  const duration = (j: number) =>
    p.splits[j] -
    (j % n ? p.splits[j - 1] : p.lapTimes.slice(0, Math.floor(j / n)).reduce((a, b) => a + b, 0))
  const delta = duration(i) - duration(i - n)
  return name + ' · ' + (delta < 0 ? '−' : '+') + Math.abs(delta).toFixed(2) + 's'
}

export function pursuer(p: Driver, state: Race) {
  if (state.time < 3 || p.fall || p.finish || p.stun) return
  let nearest = 25
  let behind: Driver | undefined
  for (const q of state.drivers) {
    const gap = p.d - q.d
    if (q.finish || q.fall || q.ghost || gap < 2 || gap >= nearest || q.speed < p.speed - 2)
      continue
    nearest = gap
    behind = q
  }
  if (behind)
    return {
      side: behind.x < p.x ? 'left' : 'right',
      name: behind.name,
      metres: Math.ceil(nearest),
    }
  return undefined
}
