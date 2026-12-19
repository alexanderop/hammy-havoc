import { countdown } from './sim/time.ts'
import { add, handCell, pt, type Block, type Orb, type Pilot } from './arena.ts'
import { around } from './spatial.ts'
import { flux, gear, heated, meteor, type FluxState, type Heated } from './equipment.ts'

// The first few shots are more widely spaced while the turbine spins up.
export function shotInterval(kind: Heated, charge: number) {
  return gear[kind].delay + (kind === 'aurora' ? (1 - charge) * 0.075 : 0)
}

export function heatCell(p: Pilot, kind: Heated, left: boolean) {
  const cell = handCell(p, kind, left)
  const profile = heated[kind]
  const delay = shotInterval(kind, cell.charge)
  cell.charge = kind === 'aurora' ? Math.min(1, cell.charge + 0.25) : 1
  cell.heat = Math.min(1, cell.heat + profile.heat)
  if (cell.heat === 1) {
    cell.vent = profile.ventTime
    cell.charge = 0
  }
  return delay
}

function coolCell(cell: FluxState, kind: 'flux' | Heated, spinning: boolean, dt: number) {
  if (!cell.heat && !cell.charge && !cell.vent) return
  const profile = kind === 'flux' ? flux : heated[kind]
  if (cell.vent) {
    cell.vent = countdown(cell.vent, dt)
    cell.heat = cell.vent / profile.ventTime
  } else {
    cell.heat = Math.max(0, cell.heat - dt * profile.cooling)
    if (kind !== 'flux' && (kind !== 'aurora' || !spinning))
      cell.charge = Math.max(0, cell.charge - dt * 3)
  }
}

export function coolCells(p: Pilot, dt: number) {
  const main = p.slots[p.slot].kind
  const other = p.slots[1 - p.slot].kind
  const leftSpinning = p.dual && p.offhand.cool > 0 && p.ride < 0
  for (const kind of ['flux', 'aurora', 'meteor', 'dragon'] as const) {
    const active = main === kind ? p.cool > 0 && p.ride < 0 : other === kind && leftSpinning
    coolCell(p[kind], kind, active, dt)
  }
  if (main === other && (main === 'flux' || main === 'aurora'))
    coolCell(p.twinCell, main, leftSpinning, dt)
}

export const blastPadding = 0.11

// Only an early contact with scenery can skip. Use the same expanded slab
// faces as the swept collision test, including the sides of raised walkways.
export function skipMeteor(o: Orb, blocks: Block[]) {
  if (o.attached !== -1 || meteor.flight - o.time > meteor.skipTime) return false
  let axis: 'x' | 'y' | 'z' = 'y'
  const { x, y, z } = o.p
  for (const b of around(blocks, o.p, blastPadding)) {
    if (y > b.h + blastPadding || y < (b.bottom ?? 0) - blastPadding) continue
    const dx = Math.abs(x - b.x) - b.w / 2 - blastPadding
    const dz = Math.abs(z - b.z) - b.d / 2 - blastPadding
    if (dx > 1e-5 || dz > 1e-5) continue
    if (Math.abs(dx) < 1e-5) axis = 'x'
    else if (Math.abs(dz) < 1e-5) axis = 'z'
    else continue
    break
  }
  o.attached = -2
  o.v = add(pt(), o.v, 0.8)
  o.v[axis] *= -1
  o.p[axis] += Math.sign(o.v[axis]) * 0.02
  return true
}
