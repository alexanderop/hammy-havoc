import type { Block } from '../../arena.ts'
import { escortMode } from '../../matchRules.ts'
import type { ArenaDefinition } from '../definition.ts'

export const leg = 48
export const districts = ['Sunflower Market', 'Wheelworks', 'Grand Greenhouse']
// Each turn follows a 12-16-20 triangle. Distance is measured along the rail.
export function rail(distance: number) {
  const stage = Math.min(2, Math.floor(distance / leg))
  const t = distance - stage * leg
  const side = stage === 1 ? -1 : 1
  const bend = Math.max(0, 20 - Math.abs(t - 24))
  return {
    x: side * 0.6 * bend,
    y: 0,
    z: 60 - stage * 40 - t + Math.min(40, Math.max(0, t - 4)) * 0.2,
  }
}

export function startBay(id: number, attacking: number, stage: number) {
  const attack = id % 2 === attacking
  // Defenders face down the open side of the next crossing.
  const x =
    attack || stage === 2
      ? [-1.5, 1.5, -4.5, 4.5][id >> 1]
      : (stage === 0 ? -1 : 1) * (12 + (id >> 1) * 2)
  return { x, y: 0, z: attack ? 70 - stage * 40 : stage === 2 ? -71 : -7 - stage * 40 }
}

export const bloomworks: ArenaDefinition = {
  id: 'bloomworks',
  name: 'Bloomworks',
  version: 2,
  look: 'bloomworks',
  badge: 'Escort',
  preview: 'bloomworks.webp',
  backdrop: 'bloomworks.webp',
  accent: '#ffce42',
  modes: [escortMode],
  features: { onFoot: true },
  flagInset: 5,
  radius: () => 28,
  depth: () => 76,
  starts: () => Array.from({ length: 8 }, (_, id) => startBay(id, 0, 0)),
  terrain() {
    const blocks: Block[] = []
    function add(
      kind: Block['kind'] & string,
      x: number,
      z: number,
      w: number,
      d: number,
      h: number,
      bottom = 0,
    ) {
      const part: Block = { kind, x, z, w, d, h, ...(bottom && { bottom }) }
      blocks.push(part)
      return part
    }
    for (const sign of [-1, 1]) {
      for (const row of [-61, 61]) add('pod', 10 * sign, row, 2.6, 2.6, 1.2)
      for (let j = 0; j < 3; j++) add('pod', 25 * sign, -55 + j * 12, 3, 3, 1.3)
      add('station', 26 * sign, 0, 1.9, 18, 8)
      add('rim', 28.3 * sign, 0, 0.6, 152, 4)
      add('rim', 0, 76.3 * sign, 56, 0.6, 4)
      add('arch', 0, sign * 66, 18, 1.8, 7.2, 5.6)
      for (const x of [-10, 10]) add('tower', x, sign * 66, 3, 4, 7.2)
    }
    for (const [j, z] of [40, 0, -40].entries()) {
      const s = j === 1 ? -1 : 1
      // An inside shortcut, outside alley and broad lane under the elevated crossing.
      add('station', -7 * s, z, 9, 10, 5.4)
      add('bulk', 4 * s, z, 4.2, 5, 2.4).breakable = 'reactor'
      if (j === 1) add('bulk', 0, 0, 4.6, 4, 3.15).breakable = 'reactor'
      for (const end of [-1, 1]) {
        add('tower', -19 * s, z + 9 * end, 8, 10, 9)
        add('island', 17 * s, z + 11 * end, 6, 6, 4)
        add('bench', -11 * s, z + 11 * end, 4, 3, 1.6).breakable = 'conduit'
        add('base', 22 * s, z + 4 * end, 4, 4, 5.4)
        add('step', 10 * s, z + 10 * end, 3, 3, 0.2)
        blocks.at(-1)!.launch = { x: 1.9 * s, y: 20, z: -11.6 * end }
      }
      add('bridge', 9 * s, z, 22, 4, 5.4, 4.9)
      for (let n = 1; n <= 23; n++)
        add('step', -7 * s, z + 5 + (23.5 - n) * 0.46, 3, 0.46, n * 0.23)
      add('walkway', -2.25 * s, z, 0.5, 4, 5.4, 4.9)
      if (j < 2) {
        for (const x of [-10, 10]) add('tower', x, z - 20, 3, 4, 9)
        add('arch', 0, z - 20, 18, 3, 9, 7)
      }
    }
    return blocks
  },
  pickups(place) {
    for (const z of [40, 0, -40]) {
      const s = z === 0 ? -1 : 1
      place('refill', -14 * s, z)
      place('bloom', 12 * s, z, 5.4)
      place('refill', 24 * s, z)
    }
  },
}
