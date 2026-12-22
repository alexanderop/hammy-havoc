import { describe, expect, it } from 'vitest'
import { buildMission } from '../src/campaign/kit/build'
import { looks } from '../src/campaign/kit/drawing'
import { blankMap } from '../src/campaign/kit/draftFile'
import { mapLook } from '../src/mapLook'
import { arenas } from '../src/maps/registry'

// The server only knows the name of a look, so nothing else would notice a typo.
describe('looks', () => {
  it.each(arenas.map((arena) => [arena.name, arena] as const))('%s has a look.ts', (_, arena) => {
    expect(mapLook(arena).center).not.toBe('')
  })

  it.each(looks)('a mission can be drawn in %s', (name) => {
    const map = blankMap.replace(/^look: .*/, 'look: ' + name)
    const { mission, problems } = buildMission('draft', map)
    expect(problems).toEqual([])
    expect(mapLook(mission.arena).grade.light).toHaveLength(2)
  })

  it('names the missing file', () => {
    expect(() => mapLook({ look: 'atlantis' })).toThrow('No look.ts for atlantis')
  })
})
