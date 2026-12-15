import { add, len, pt, sub, type Input, type Pilot, type Point, type State } from './arena.ts'
import { basinDepth } from './basinLayout.ts'

export function newWave(r: number) {
  return [1, -1, 1, -1, 1, -1].map((sign, i) => ({
    p: pt(
      sign * (i < 2 ? 0 : i < 4 ? 18 : -20),
      12,
      sign * (i < 2 ? basinDepth(r) - 39 : i < 4 ? 39 : 8),
    ),
    hp: 60,
    back: 0,
    burst: 6 + i,
  }))
}
export type Wave = ReturnType<typeof newWave>
export function tickWave(s: State) {
  const v = s.valley!
  for (const [i, u] of v.wave.entries()) {
    if (u.back > v.clock) continue
    if (!u.hp) {
      u.hp = 60
      u.burst = v.clock + 8
    }
    const angle = v.clock * 0.4 + i * 4
    u.p.x = Math.sin(angle) * 13 + (i < 2 ? 0 : i < 4 ? 18 : -20) * (i % 2 ? -1 : 1)
    u.p.y = 13 + Math.cos(angle * 2) * 2
    if (v.clock < u.burst) continue
    u.burst = v.clock + 8
    for (const p of s.players) {
      if (p.dead || p.immune || p.ride >= 0) continue
      if (Math.hypot(u.p.x - p.p.x, u.p.z - p.p.z) < 7) p.v.y = 15
    }
  }
}
export function saucerRay(wave: Wave | undefined, origin: Point, dir: Point, limit: number) {
  let result
  for (const u of wave ?? []) {
    if (!u.hp) continue
    const d = sub(u.p, origin),
      along = d.x * dir.x + d.y * dir.y + d.z * dir.z
    if (along <= 0 || along > limit) continue
    const offset = sub(add(origin, dir, along), u.p)
    if (Math.hypot(offset.x, offset.y * 1.65, offset.z) > 2.9) continue
    result = u
    limit = along
  }
  if (result) return { target: result, distance: limit }
  return undefined
}
export function tagSaucer(s: State, p: Pilot, target: Wave[number], damage: number) {
  target.hp = Math.max(0, target.hp - damage)
  if (target.hp) return
  target.back = s.valley!.clock + 4
  p.score++
  s.feed = p.name + ' downed a saucer!'
  s.feedTime = 2.2
}
export function huntSaucers(s: State, p: Pilot, i: Input) {
  const v = s.valley!
  const u = v.wave.filter((a) => a.hp).sort((a, b) => len(sub(a.p, p.p)) - len(sub(b.p, p.p)))[0]
  if (!u) return
  const d = sub(u.p, p.p)
  if (len(d) > 55) return
  const offset = p.ride >= 0 ? 3.3 : 1.18
  i.yaw = Math.atan2(d.x, -d.z)
  i.pitch = Math.atan2(d.y - offset, Math.hypot(d.x, d.z))
  i.fire = (v.clock + p.id * 1.37) % 4 < 1.6
  i.forward = len(d) > 29 ? 0.56 : 0
  i.dash = false
}
