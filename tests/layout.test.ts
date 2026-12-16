import { describe, it, expect } from 'vitest'
import { Game, pilot } from '../src/game'
import { equip } from '../src/equipment'
import { pairPad } from '../src/combat'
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
  it.each([
    ['skyfall-isles', 'pistol'],
    ['neon-heights', 'pulse'],
    ['sunspire-basin', 'pistol'],
    ['sunspire-basin', 'pulse'],
  ] as const)('offers a matching pickup on either side of %s for %s', (id, kind) => {
    const player = pilot(0, 0, 'Pip', false)
    player.slots[0] = equip(kind)
    for (const selection of layouts()) {
      if (selection.map !== arenaSlot(id)) continue
      const { pads } = compileArena(selection)
      const pair = pads.filter((pad) => pad.kind === kind)
      expect(pair).toHaveLength(2)
      const [a, b] = pair
      expect(a.p).toEqual({ x: -b.p.x, y: 0, z: -b.p.z })
      for (const pad of pair) {
        player.p = { ...pad.p }
        expect(pairPad(player, pads)).toBe(pad)
      }
    }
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
