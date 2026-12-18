import { currentLane, rideHeight } from './tracks/definition.ts'
import type { Course } from './tracks/compiler.ts'
import type { Controls, Driver } from './simulation.ts'
import { boost, tell } from './racePowers.ts'

export const springTime = 0.55
export function chargeJump(p: Driver, input: Controls, dt: number) {
  if (
    p.stun ||
    p.fall ||
    p.ride ||
    p.air ||
    p.vy ||
    p.comet ||
    p.drift ||
    input.brake ||
    p.speed < 18
  ) {
    p.spring = 0
    return
  }
  if (input.drift) {
    if (Math.abs(input.steer) < 0.2) p.spring = Math.min(springTime, p.spring + dt)
    else if (p.spring < springTime) p.spring = 0
    return
  }
  if (p.spring >= springTime && input.gas) {
    p.vy = 9.6
    p.side += input.steer * 10
    p.heading = p.heading * 0.7 + input.steer * 0.12
    p.trickSide = Math.sign(input.steer)
    tell(p, 'Charge jump')
  }
  p.spring = 0
}

export function riding(p: Driver, track: Course, tapped: boolean, brake: boolean, dt: number) {
  const lane = track.rides[p.ride - 1]
  if (!lane) return false
  const d = track.wrap(p.d)
  if (tapped || brake || p.stun || p.comet || d >= lane.end || d < lane.start) {
    p.ride = 0
    if (tapped || brake) {
      const direction =
        lane.kind === 'wall' ? -Math.sign(lane.x) : Math.sign(p.steer) || -Math.sign(lane.x)
      p.heading = direction * 0.23
      p.side = direction * 12
    }
    if (!p.stun && !p.comet && !brake) {
      p.vy = tapped ? 10 : 6
      p.trick = tapped
      p.trickSide = Math.sign(p.steer)
      boost(
        p,
        tapped ? 1.4 : 0.9,
        tapped ? (lane.kind === 'wall' ? 'Wall trick' : 'Rail trick') : 'Launch',
      )
    } else p.vy = 0
    return false
  }
  p.air = Math.max(p.air - dt * 10, rideHeight(lane, d))
  p.x += (lane.x - p.x) * (1 - Math.exp(-dt * 12))
  p.side = p.heading = 0
  p.boost = Math.max(p.boost, 0.22)
  return true
}

export function catchRide(p: Driver, track: Course, before: number) {
  if (p.comet || p.ride || p.stun || p.gliding || !(p.hop || p.air || p.drift)) return
  for (const [index, lane] of track.rides.entries()) {
    const ahead = track.gap(before, lane.start)
    if (ahead <= 0 || ahead > p.d - before || Math.abs(p.x - lane.x) > 2.9 || p.air > 3.5) continue
    p.ride = index + 1
    if (p.trick) p.stunts++
    p.trick = false
    p.vy = p.hop = p.charge = p.drift = p.spring = 0
    boost(p, 1, lane.kind === 'rail' ? 'Rail grind' : 'Wall ride')
    break
  }
}

export function keepOnDeck(p: Driver, track: Course) {
  if (!p.ride) {
    const d = track.wrap(p.d)
    for (const lane of track.rides) {
      if (d <= lane.start || d >= lane.end) continue
      const wall = lane.kind === 'wall'
      const height = rideHeight(lane, d)
      if (height < 0.15 || p.air >= height) continue
      const margin = wall ? 3.55 : 2.45
      const side = wall ? -Math.sign(lane.x) : Math.sign(p.x - lane.x) || 1
      if ((p.x - lane.x) * side >= margin) continue
      p.x = lane.x + side * margin
      if (p.side * side < 0) p.side = p.heading = 0
    }
  }
  const gap = track.dividerAt(p.d)
  if (!gap) return
  const edge = gap + Math.min(1.35, gap * 2)
  if (Math.abs(p.x) >= edge) return
  const side = Math.sign(p.x) || Math.sign(p.side) || -1
  p.x = side * edge
  if (p.side * side < 0) p.side = p.heading = 0
}

export function racingLine(p: Driver, track: Course, time: number, line: number) {
  const d = track.wrap(p.d)
  const { split, current, gliders } = track
  if (split && d >= split[0] - 65 && d < split[1]) {
    const side = d >= split[0] ? Math.sign(p.x) || -1 : p.reserve || p.id % 3 === 0 ? -1 : 1
    return side * (5.6 + track.dividerAt(d + 18))
  }
  if (current && d > current[0] && d < current[1] && p.id % 2 === 0) return currentLane(time + 0.32)
  if (track.rides.length > 0) {
    const fromRamp = d - gliders[0]
    if (fromRamp >= -60 && fromRamp < 108) return p.power || p.id % 2 === 0 ? 6 : -8
    for (const lane of track.rides)
      if (d > lane.start - 72 && d < lane.start && p.id % 2 === 1) return lane.x
  }
  return line
}
