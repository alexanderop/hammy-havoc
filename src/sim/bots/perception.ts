import {
  add,
  aim,
  detectionRange,
  len,
  pilotCenterHeight,
  pt,
  sub,
  trace,
  type Block,
  type Pilot,
  type Point,
  type State,
} from '../../arena.ts'
import { allied } from '../../flags.ts'
import { rangerFit } from '../../rangerFit.ts'
import { contact } from '../../tracker.ts'
import { sandBlocks } from '../../valley.ts'
import { awareness, type Skill } from './tuning.ts'

export type Awareness = {
  focus: number
  watching: number
  lastKnown: Point | undefined
  remaining: number
}

export type Target = { pilot: Pilot; distance: number }
export type Situation = {
  state: State
  blocks: Block[]
  pilot: Pilot
  visible: Target | undefined
  target: Target | undefined
  lead: Point | undefined
  skill: Skill
  zone: boolean
  dt: number
}

const viewLimit = Math.cos(awareness.halfView)

// Only a current visual contact grants a live pilot reference. Radar and
// remembered positions can steer a search, but can never authorize a shot.
export function observe(s: State, blocks: Block[], p: Pilot, memory: Awareness, dt: number) {
  const mounted = p.ride >= 0
  const height = mounted ? (p.seat === 'gunner' ? 2.5 : 2.84) : rangerFit.camera
  const eye = add(p.p, pt(0, height))
  const facing = aim(p.yaw, 0)
  const range = mounted ? awareness.mounted : awareness.onFoot
  let best = Infinity
  let visible: Target | undefined
  let radar: Point | undefined
  let nearest = Infinity
  for (const q of s.players) {
    if (p === q || allied(p, q) || q.dead || q.immune || (mounted && p.ride === q.ride)) continue
    const diff = sub(q.p, p.p)
    const horizontal = Math.hypot(diff.x, diff.z)
    const signal = contact(p, q)
    if (signal) {
      // A rim marker supplies a bearing only. Radar never gives exact elevation.
      const distance = signal === 'edge' ? detectionRange : horizontal
      if (distance < nearest) {
        nearest = distance
        radar = add(p.p, pt(diff.x, 0, diff.z), distance / (horizontal || 1))
      }
    }
    if (horizontal > range || facing.x * diff.x + facing.z * diff.z < horizontal * viewLimit)
      continue
    const distance = len(diff)
    const score = distance - (memory.focus === q.id ? awareness.keepTargetBonus : 0)
    if (distance >= range || score >= best || sandBlocks(s, p.p, q.p)) continue
    const offset = sub(add(q.p, pt(0, pilotCenterHeight(q))), eye)
    const length = len(offset)
    if (trace(eye, add(pt(), offset, 1 / (length || 1)), blocks, length) < length - 0.02) continue
    best = score
    visible = { pilot: q, distance }
  }
  const id = visible?.pilot.id ?? -1
  memory.watching = visible && id === memory.focus ? memory.watching + dt : 0
  memory.focus = id
  if (visible || radar) {
    memory.lastKnown = visible ? { ...visible.pilot.p } : radar
    memory.remaining = visible ? awareness.sightMemory : awareness.radarMemory
  } else if ((memory.remaining -= dt) <= 0) {
    memory.lastKnown = undefined
  }
  return visible
}
