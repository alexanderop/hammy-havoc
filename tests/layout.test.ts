import { describe, it, expect } from 'vitest'
import { Game } from '../src/game'
import { basin, ctfMode } from '../src/catalog'
import { compileArena } from '../src/maps/compiler'
import { inspectLayout } from '../src/maps/inspect'
import { arenas, layouts, arenaSlot, arenaDefinition } from '../src/maps/registry'
import { readYard } from '../src/maps/freight'
import { existsSync } from 'node:fs'

describe('Arena contracts', () => {
  it.each([...layouts()])('validates map $map, mode $mode, roster $players', (selection) => {
    const a = compileArena(selection)
    const b = compileArena(selection)
    expect(inspectLayout(a).issues).toEqual([])
    expect(a.identity).toEqual(b.identity)
    expect(a.blocks).not.toBe(b.blocks)
    a.pads[0].wait = 10
    expect(b.pads[0].wait).toBe(0)
    expect(b.identity.id).toBe(arenaDefinition(selection.map).id)
  })
  it('plays a larger private valley without changing the registered room', () => {
    const options = {
      map: basin,
      mode: ctfMode,
      players: 8,
      online: false,
      level: 1,
      name: 'Tester',
      room: '',
      skin: 0,
    }
    const original = compileArena(options)
    const expanded = { ...arenas[basin], radius: () => 2 * original.radius }
    const match = new Game(options, expanded)
    expect(match.layout.identity.hash).not.toBe(original.identity.hash)
    expect(match.state.radius).toBe(232)
    expect(match.state.depth).toBe(264)
    expect(inspectLayout(match.layout).issues).toEqual([])
    for (let i = 0; i < 120; i++) match.step(1 / 60)
    for (const p of match.state.players) {
      expect(Math.abs(p.p.x)).toBeLessThan(match.state.radius)
      expect(Math.abs(p.p.z)).toBeLessThan(match.state.depth)
    }
    expect(compileArena(options).identity).toEqual(original.identity)
    expect(() => new Game({ ...options, online: true }, expanded)).toThrow('local only')
  })

  it('resolves every public ID and image', () => {
    for (const [slot, a] of arenas.entries()) {
      expect(arenaSlot(a.id)).toBe(slot)
      for (const image of [a.preview, a.backdrop])
        expect(existsSync('public/art/' + image), image).toBe(true)
    }
    expect(() => arenaDefinition(arenas.length)).toThrow()
  })
  it('rejects broken geometry, duplicate IDs and invalid rosters', () => {
    const selection = { map: 0, mode: 0, players: 4 }
    const d = arenas[0]
    const b = { x: 1, z: 2, w: 3, d: 4, h: 5, id: 'test' }
    expect(() =>
      compileArena(selection, { ...d, terrain: () => [{ ...b, h: Number.NaN }] }),
    ).toThrow()
    expect(() => compileArena(selection, { ...d, terrain: () => [b, b] })).toThrow()
    expect(() => compileArena({ ...selection, players: 5, mode: 2 })).toThrow()
    expect(() => compileArena({ ...selection, mode: 3 })).toThrow()
    expect(() => readYard({ format: 1, ridge: 3, pieces: [{ ...b, w: -2 }] })).toThrow()
  })
})
