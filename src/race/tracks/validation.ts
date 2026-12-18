import type { Course } from './compiler.ts'
import { grid } from './definition.ts'

export function validateTrack(track: Course) {
  const { length, pose, gap, widthAt } = track
  function ensure(ok: boolean, reason: string) {
    if (!ok) throw new Error(track.name + ' · ' + reason)
  }
  ensure(Number.isFinite(length) && length > 300, 'Invalid length')
  ensure(
    pose(-0.01).position.distanceTo(pose(0.01).position) < 0.03 &&
      pose(-0.01).rotation.angleTo(pose(0.01).rotation) < 0.002,
    'Broken seam',
  )
  function station(d: number, x: number, what: string) {
    const hole = track.dividerAt(d)
    ensure(!hole || Math.abs(x) >= hole + 1.35, what + ' inside divider at ' + d)
    ensure(
      d >= 0 && d < length && Math.abs(x) <= widthAt(d) - 1.35,
      what + ' outside driving lane at ' + d,
    )
  }
  ensure(
    track.sections[0]?.d === 0 &&
      track.sections.every((s, i) => s.d < length && (!i || s.d > track.sections[i - 1].d)),
    'Sections must start at zero and follow the lap',
  )
  ensure(
    new Set(track.sections.map((s) => s.name)).size === track.sections.length,
    'Duplicate section',
  )
  for (const { d, x } of grid) station(track.wrap(d), x, 'Start')
  ensure(track.gates.length > 0 && track.gates[0].d > 0, 'Missing opening row')
  for (const g of track.gates) {
    ensure(g.double === undefined || g.lanes.includes(g.double), 'Double box outside row')
    for (const x of g.lanes) station(g.d, x, 'Box')
  }
  for (const c of track.coins) station(c.d, c.x, 'Coin')
  for (const pad of track.pads) station(pad.d, pad.x, 'Boost')
  for (const p of track.presses) station(p.d, p.x, 'Press')
  for (const k of track.kickers) station(k.d, k.x, 'Kicker')
  for (const ride of track.rides) {
    station(ride.start, ride.x, 'Ride')
    station(ride.end, ride.x, 'Ride')
    ensure(ride.end - ride.start >= 46, 'Ride needs space to climb and descend')
    for (let d = ride.start; d < ride.end; d++) {
      station(d, ride.x, 'Ride')
      ensure(!track.breakAt(d), 'Ride over missing deck at ' + d)
    }
  }
  for (const r of track.ramps) station(r, 0, 'Jump')
  for (const r of track.gliders) ensure(track.ramps.includes(r), 'Missing glider ramp')
  for (const [a, b] of [
    ...(track.current ? [track.current] : []),
    ...(track.split ? [track.split] : []),
    ...track.breaks,
    ...track.fluxZones,
    ...track.widths,
    ...track.openEdges,
    ...track.strips.map((s) => [s.start, s.end]),
  ]) {
    ensure(0 <= a && a < b && b <= length, 'Invalid interval ' + a + ' – ' + b)
  }
  for (const s of track.strips)
    for (let d = s.start; d <= s.end; d++)
      ensure(Math.abs(s.x) + s.radius <= widthAt(d), 'Surface beyond verge at ' + d)
  for (const [a, b, width] of track.widths)
    ensure(width >= 6 && width <= 20 && b - a >= 48, 'Invalid road width at ' + a)
  for (const [a, b] of track.breaks) {
    ensure(
      track.ramps.some((d) => d < a && a - d < 14 && b - d <= 32),
      'Unreachable deck at ' + b,
    )
    ensure(b < length - 40, 'Missing deck too close to finish')
  }
  const samples = []
  for (let d = 0; d < length; d += 5) {
    const p = pose(d).position
    ensure(
      Number.isFinite(p.x + p.y + p.z) && Math.abs(track.bendAt(d)) * widthAt(d) < 0.48,
      'Unsafe bend at ' + d,
    )
    for (const other of samples) {
      if (Math.abs(gap(d, other.d)) < 48) continue
      if (Math.hypot(p.x - other.p.x, p.z - other.p.z) < widthAt(d) + widthAt(other.d)) {
        ensure(Math.abs(p.y - other.p.y) > 18, 'Low crossing at ' + d + ' over ' + other.d)
      }
    }
    samples.push({ d, p })
  }
}
