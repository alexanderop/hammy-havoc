import type { Block } from './arena.ts'
import type { CampaignState } from './campaign.ts'

// The hull is a private campaign environment, outside the multiplayer map list.
export const ship = -1
export const beam = 19,
  length = 90,
  deckHeight = 16
export const locks = [0, 5, -5, 4, -4]
export const widths = [12, 12, 17, 19, 12, 19]
export const heights = [9, 7, 16, 16, 11, 16]
export const breach = { near: -9, far: -20 }
export const relays = [
  { x: -7.5, y: 1.9, z: 17 },
  { x: 7.5, y: 1.9, z: 17 },
]
export const relayHealth = 42
export const dropTime = 3.7
export const layouts = ['clear', 'escape', 'reactor', 'cross', 'commander', 'rescue'] as const
export function overGap(z: number) {
  return z < breach.near && z > breach.far
}
export const hatchZ = (room: number) => 60 - room * 30
export const podZ = -86
export const doorDuration = 0.72
export const compartments = [
  'Airlock',
  'Cryo Bay',
  'Engineering',
  'Hull Breach',
  'Security',
  'Hangar',
]
export function shipLayout(): Block[] {
  const b: Block[] = []
  function box(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    kind: Block['kind'] = 'cargo',
    bottom?: number,
  ) {
    b.push({ x, z, w, d, h, kind, ...(bottom !== undefined && { bottom }) })
  }
  for (const side of [-1, 1]) box(0, (length + 1) * side, beam * 2, 2, deckHeight, 'hull')
  widths.forEach((width, n) => {
    const z = 75 - 30 * n
    for (const side of [-1, 1]) box((width + 5) * side, z, 10, 30, deckHeight, 'hull')
    box(0, z, width * 2, 30, deckHeight + 2, 'hull', heights[n])
  })
  locks.forEach((x, index) => {
    const z = hatchZ(index)
    for (const k of [-1, 1]) {
      const span = beam - 3.5 - k * x
      box(k * (beam - span * 0.5), z, span, 1, deckHeight, 'hull')
      box(x + k * 1.75, z, 3.5, 0.58, 5.8, 'hatch')
    }
    box(x, z, 7, 1, deckHeight, 'hull', 5.8)
  })
  box(0, 80, 10.5, 0.78, 9, 'hull', 4.72)
  for (const k of [-1, 1]) {
    box(k * 4.74, 80, 0.72, 1.26, 9, 'hull')
    box(k * 17, -4.5, 2.1, 9, 4.8, 'hull')
    box(k * 17, -25, 2.1, 10, 4.8, 'hull')
  }
  // The boarding tunnel opens into a crossfire, then splits around cryo.
  for (const k of [-1, 1]) {
    box(k * 8.6, 85, 6.8, 10, 7, 'bulk')
    box(k * 9.7, 46, 3.2, 14, 5.2, 'stasis')
    box(k * 10, -46, 4, 16, 3.6, 'walkway', 3.04)
    box(k * 15, -76, 7, 18, 4.6, 'walkway', 4)
    for (const z of [-40, -51]) box(k * 9.8, z, 1.3, 1.3, 3.04, 'bulk')
    box(k * 12.7, 12, 4.5, 13, 4.6, 'walkway', 4)
    box(k * 14, 12, 2, 2, 4, 'bulk')
  }
  box(0, 46, 6.7, 12, 7, 'bulk')
  box(0, 12, 5.6, 5.6, 16, 'coil')
  for (const relay of relays) box(relay.x, relay.z, 2.4, 2.4, 3.65, 'relay')
  box(0, -45, 16, 4, 3.6, 'walkway', 3.04)
  box(-1, -38, 3.8, 3, 2.3, 'bulk')
  // Stepped flanking route to the security overlook.
  for (let n = 0; n < 16; n++) box(-9.8, -31.6 - n * 0.4, 3.6, 0.4, (n + 1) * 0.225, 'step')
  for (const [x, z, w, d, h] of [
    [-5, 77, 3.4, 3, 1.36],
    [7, 73, 3.6, 3, 2.2],
    [-8, 67, 3.5, 4, 2.5],
    [-6, 37, 2.6, 2, 1.35],
    [9, 55, 2.2, 2, 1.48],
    [-10, 23, 3.4, 2.8, 1.68],
    [5, 7.5, 3.2, 2.8, 1.5],
    [-11, -6, 2.5, 3, 1.45],
    [9, -24, 3.4, 3, 1.45],
    [7, -37, 3, 3, 1.3],
    [-6, -52, 3, 3, 1.5],
    [5, -70, 3.1, 3.4, 1.36],
    [-7, -75, 3, 3, 2.4],
    [9, -80, 4, 4, 2.7],
    [-10, -68, 2, 3, 1.3],
  ])
    box(x, z, w, d, h)
  box(0, podZ, 3.6, 3.6, 4.65, 'pod')
  return b
}
export function opening(c: CampaignState, n: number) {
  if (n !== c.stage) return Number(n < c.stage)
  const v = Math.min(1, c.openTime / doorDuration)
  return v * v * (3 - 2 * v)
}
export function syncHatches(blocks: Block[], c: CampaignState) {
  for (const b of blocks) {
    if (b.kind !== 'hatch') continue
    const n = (60 - b.z) / 30,
      x = locks[n]
    b.x = x + Math.sign(b.x - x) * (1.75 + opening(c, n) * 3.52)
  }
}
