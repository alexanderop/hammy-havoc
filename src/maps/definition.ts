import type { Block, Pad, Point } from '../arena.ts'
import type { RidgeGate, Terrain } from '../basinLayout.ts'
import type { Ride } from '../vehicles.ts'

export type Theme =
  | 0
  | 1
  | 2
  | 'cove'
  | 'basin'
  | 'pool'
  | 'heaven'
  | 'canopy'
  | 'overdrive'
  | 'bloomworks'
  | 'frostline'
  | 'stormhold'
export type Placement = (kind: Pad['kind'], x: number, z: number, height?: number) => void
export interface ArenaDefinition {
  id: string
  name: string
  version: number
  preview: string
  backdrop: string
  theme: Theme
  architecture?: 'freight' | 'shore'
  accent: string
  modes: readonly number[]
  /** Exact head count of a local mission. It replaces the usual roster limits. */
  roster?: number
  radius(players: number): number
  depth(radius: number): number
  terrain(radius: number): Terrain
  pickups(place: Placement, radius: number, blocks: Block[]): void
  flagInset: number
  water?: (x: number, z: number, radius: number) => number
  features: {
    onFoot?: boolean
    aircraft?: boolean
    mech?: boolean
    valley?: boolean
    chomp?: boolean
    barriers?: boolean
    gates?: (radius: number) => RidgeGate[]
  }
  starts(radius: number, depth: number): Point[]
  /** Exact parking spots. They replace the usual fleet, even on an `onFoot` map. */
  parking?: () => { kind: Ride; at: Point; yaw: number }[]
}
export function squareRadius(players: number) {
  return players <= 4 ? 18 + 6 * players : 42 + 4 * (players - 4)
}
export function edgeStarts(radius: number, depth: number) {
  const edge = radius - 3,
    end = depth - 3
  const offset = radius === squareRadius(2) ? -14 : 0
  return [
    [0, end],
    [offset, -end],
    [edge, 0],
    [-edge, offset],
    [edge, end],
    [-edge, -end],
    [edge, -end],
    [-edge, end],
  ].map(([x, z]) => ({ x, y: 0, z }))
}
