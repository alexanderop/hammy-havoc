import type { Block } from '../arena.ts'
import { indexTerrain } from '../spatial.ts'

const prefix = 'gate:'
/** Collision needs unique names, and one gate can be made of several blocks. */
export const gateId = (name: string, part: number) => prefix + name + ':' + part
export const gateName = ({ id = '' }: Block) => id.slice(prefix.length).split(':')[0]

/** Rubble hangs overhead until the story lets it fall, so a mission starts with it open. */
export const rubbleName = (area: string) => area + '!'

/** Takes open gates out of the terrain. The game and its view each keep their own copy. */
export function missionGates(blocks: Block[]) {
  const gates = blocks.filter((b) => b.kind === 'gate')
  let seen = ''
  return (open: readonly string[]) => {
    if (gates.length === 0) return
    const key = open.join('|')
    if (key === seen) return
    seen = key
    for (const gate of gates) {
      const slot = blocks.indexOf(gate)
      const away = open.includes(gateName(gate))
      if (slot !== -1 && away) blocks.splice(slot, 1)
      else if (slot === -1 && !away) blocks.push(gate)
    }
    indexTerrain(blocks)
  }
}
