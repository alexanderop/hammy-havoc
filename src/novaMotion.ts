// The server, room snapshots and both character views use seconds since press.
export const novaReach = 5.3
export const novaContact = 0.2
export const novaRecovery = 0.58
export type NovaSwing = { age: number; x: number; z: number; opponent?: number; clash?: boolean }

function ease(t: number, a: number, b: number) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

// Integrate consecutive samples through the normal arena collision pass.
type Position = { x: number; z: number }
export function novaTravel(swing: NovaSwing, dt: number, from: Position, opponent?: Position) {
  const step = ease(swing.age + dt, 0, novaContact) - ease(swing.age, 0, novaContact)
  if (!step || !opponent) return step
  // Opposing lunges must meet without the two Rangers crossing through
  // each other. Only shorten the original path, never follow a sidestep.
  const length = Math.hypot(swing.x, swing.z)
  if (!length) return 0
  const gap = ((opponent.x - from.x) * swing.x + (opponent.z - from.z) * swing.z) / length
  return Math.min(step, Math.max(0, gap - 1.35) / length)
}

export function novaMotion(swing?: NovaSwing) {
  const t = swing?.age ?? Infinity
  const coil = ease(t, 0, 0.102) - ease(t, 0.102, novaContact)
  const cut = ease(t, 0.108, 0.239) - ease(t, 0.324, 0.565)
  const flash = ease(t, 0.118, novaContact) - ease(t, 0.211, 0.34)
  const drop = ease(t, 0.31, 0.437) - ease(t, 0.437, novaRecovery)
  const block = swing?.clash ? ease(t, novaContact, 0.265) - ease(t, 0.27, 0.47) : 0
  return { coil, cut: cut - 0.64 * block, flash, drop, block }
}
