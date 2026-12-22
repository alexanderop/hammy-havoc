import type { State, Point } from './arena'
import { inside } from './campaign/mission'
import { gear } from './equipment'
import type { MapLook } from './mapLook'

export function locationName(s: State, at: Point, look: Pick<MapLook, 'center' | 'place'>) {
  const area = s.campaign?.mission.areas?.find(({ zone }) => inside(at, zone))
  if (area) return area.name
  const { x, y, z } = at
  const side = z < 0 ? 'North' : 'South'
  const lane = x < 0 ? 'West' : 'East'
  const landmark = look.place?.(at)
  if (landmark) return landmark
  if (Math.abs(z) > s.depth * 0.72 && Math.abs(x) < s.radius * 0.34) return side + ' base'
  if (Math.hypot(x, z) < 5) return s.ball ? 'Ball spawn' : look.center
  const sector = Math.abs(x) > Math.abs(z) ? lane : side
  const item = s.supplies?.find((item) => Math.hypot(x - item.p.x, z - item.p.z) < 3)
  if (item) return sector + (item.kind === 'shield' ? ' overshield' : ' grenades')
  const pad = s.pads.find((pad) => Math.hypot(x - pad.p.x, z - pad.p.z) < 3.2)
  if (pad) return sector + ' ' + (pad.kind === 'refill' ? 'supply' : gear[pad.kind].name)
  if (Math.abs(x) > s.radius * 0.35 && Math.abs(z) > s.depth * 0.35)
    return side + ' ' + lane.toLowerCase() + ' corner'
  return sector + (y > 3.5 ? ' high ground' : ' lane')
}
