import { clamp, type Pilot } from './arena.ts'

// Advance the step cycle by distance travelled, including turns in place.
// Stance feet stay in world space until their half of the gait swings forward.
export class AlienGait {
  phase = 0
  stride = 0
  turn = 0
  lateral = 0
  forward = 0
  drop = 0
  landed = false
  private airborne = false
  private previous?: { x: number; z: number; yaw: number; vy: number }
  private planted = new Map<
    number,
    { x: number; z: number; liftX: number; liftZ: number; swing: boolean }
  >()

  constructor(private heavy: boolean) {}

  update(p: Pilot, dt: number) {
    const last = this.previous,
      x = p.p.x,
      z = p.p.z
    const scale = this.heavy ? 1.77 : 1
    this.previous = { x, z, yaw: p.yaw, vy: p.v.y }
    const da = p.yaw - (last?.yaw ?? p.yaw)
    const rotation = Math.atan2(Math.sin(da), Math.cos(da))
    const speed = Math.hypot(p.v.x, p.v.z)
    const blend = 1 - Math.exp(-dt * 12)
    const distance = last ? Math.hypot(x - last.x, z - last.z) : 0
    const moving = Math.min(1, (speed + (Math.abs(rotation) * 0.45) / Math.max(0.001, dt)) / 3)
    this.stride += (moving - this.stride) * blend
    this.turn += (clamp(rotation / Math.max(0.001, dt * 4), -1, 1) - this.turn) * blend
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw)
    this.lateral += ((p.v.x * c + p.v.z * s) / 5 - this.lateral) * blend
    this.forward += ((p.v.x * s - p.v.z * c) / 5 - this.forward) * blend
    this.landed = !!last && last.vy < -2.4 && p.v.y === 0
    this.drop = this.landed ? 1 : this.drop * Math.exp(-dt * 8)
    this.airborne = p.intent === 'bound' || Math.abs(p.v.y) > 0.45
    if (distance > 2.2 || this.landed || this.airborne) this.planted.clear()
    const step = this.heavy ? 1.23 : 0.77
    const advance = Math.max(distance, Math.abs(rotation) * 0.5 * scale)
    if (!last) this.phase = p.id * 0.71
    else if (!p.jet && !this.airborne) this.phase += (Math.PI * advance) / step
  }

  foot(p: Pilot, index: number, x: number, z: number) {
    // Feet tuck in flight. Drop the old stance targets, then
    // establish new ones from the actual landing instead of dragging toes.
    if (this.airborne) return { x, z, lift: 0, impact: false }
    const scale = this.heavy ? 1.77 : 1
    const angle = this.phase + (index === 0 || index === 3 ? 0 : Math.PI)
    const half = (angle / Math.PI) % 2
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw)
    const homeX = p.p.x + (c * x - s * z) * scale,
      homeZ = p.p.z + (s * x + c * z) * scale
    let anchor = this.planted.get(index)
    if (!anchor) {
      anchor = { x: homeX, z: homeZ, liftX: homeX, liftZ: homeZ, swing: false }
      this.planted.set(index, anchor)
    }
    const swinging = half < 1 && this.stride > 0.14
    const impact = anchor.swing && !swinging && this.stride > 0.4 && !p.jet
    const speed = Math.hypot(p.v.x, p.v.z)
    const lead = (this.heavy ? 0.59 : 0.367) / Math.max(speed, 2)
    if (swinging || impact) {
      if (!anchor.swing) {
        anchor.liftX = anchor.x
        anchor.liftZ = anchor.z
      }
      const t = impact ? 1 : half * half * (3 - 2 * half)
      anchor.x = anchor.liftX + (homeX + p.v.x * lead - anchor.liftX) * t
      anchor.z = anchor.liftZ + (homeZ + p.v.z * lead - anchor.liftZ) * t
    } else if (this.stride < 0.14 || p.jet) {
      anchor.x = homeX
      anchor.z = homeZ
    }
    anchor.swing = swinging
    const dx = (anchor.x - homeX) / scale,
      dz = (anchor.z - homeZ) / scale
    const reach = Math.max(1, Math.hypot(dx, dz) / (this.heavy ? 0.43 : 0.49))
    return {
      x: x + (dx * c + dz * s) / reach,
      z: z + (dz * c - dx * s) / reach,
      lift: swinging ? Math.sin(half * Math.PI) * this.stride : 0,
      impact,
    }
  }
}
