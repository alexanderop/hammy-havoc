import { detectionRange, rushing, type Pilot, type Point } from './arena'
import { allied } from './flags'

const alertRange = detectionRange * 1.5

export function contact(me: Pilot, other: Pilot) {
  if (other.dead || other.id === me.id || (me.ride >= 0 && me.ride === other.ride)) return
  const distance = Math.hypot(me.p.x - other.p.x, me.p.z - other.p.z)
  if (distance > alertRange) return
  if (allied(me, other)) return distance <= detectionRange ? 'friendly' : undefined
  const loud =
    other.sprint ||
    rushing(other) ||
    other.jet ||
    other.cool > 0 ||
    (other.dual && other.offhand.cool > 0) ||
    other.ride >= 0
  if (distance > detectionRange) return loud ? 'edge' : undefined
  return loud || Math.hypot(other.v.x, other.v.y, other.v.z) > 0.5 ? 'hostile' : undefined
}

// The camera looks along -Z at yaw zero. Project onto its right and forward
// axes so the heading follows local look input even between room updates.
export function trackerProjection(origin: Point, yaw: number) {
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw)
  return (point: Point, clampToRim = false) => {
    const x = point.x - origin.x,
      z = point.z - origin.z
    const distance = Math.hypot(x, z)
    if (!clampToRim && distance > detectionRange) return
    const scale = 45 / Math.max(distance, detectionRange)
    return {
      left: 50 + (x * cos + z * sin) * scale + '%',
      top: 50 + (z * cos - x * sin) * scale + '%',
    }
  }
}
