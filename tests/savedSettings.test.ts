import { describe, expect, it } from 'vitest'
import { lookCount } from '../src/catalog'
import { defaultPlayers } from '../src/roster'
import { saved } from '../src/savedSettings'

function storage(values: Record<string, string>) {
  return { getItem: (key: string) => values[key] ?? null }
}

describe('saved settings', () => {
  it('resets invalid fields independently and keeps the checkpoint', () => {
    const data = storage({
      nickname: '    ',
      matchPlayers: '9',
      sensitivity: '19',
      rangerLook: String(lookCount),
      matches: '-1',
      wins: '2.5',
      kos: '1e6',
      starfallRoom: '2',
      starfallCore: 'guard',
    })
    expect(saved('nickname', data)).toBe('Hammy')
    expect(saved('matchPlayers', data)).toBe(defaultPlayers)
    expect(saved('sensitivity', data)).toBe(85)
    expect(saved('rangerLook', data)).toBe(0)
    expect(saved('matches', data)).toBe(0)
    expect(saved('wins', data)).toBe(0)
    expect(saved('kos', data)).toBe(0)
    expect(saved('starfallRoom', data)).toBe(2)
    expect(saved('starfallCore', data)).toBe('guard')
  })

  it('keeps valid settings at the limits', () => {
    const data = storage({
      nickname: '  Pip  ',
      sensitivity: '180',
      matchPlayers: '8',
      flightRings: '16',
    })
    expect(saved('nickname', data)).toBe('Pip')
    expect(saved('sensitivity', data)).toBe(180)
    expect(saved('matchPlayers', data)).toBe(8)
    expect(saved('flightRings', data)).toBe(16)
  })

  it('distinguishes a saved flight at stage zero from a missing or corrupted save', () => {
    expect(saved('starfallFlight', storage({ starfallFlight: '0' }))).toBe(0)
    expect(saved('starfallFlight', storage({}))).toBeUndefined()
    for (const value of ['', ' ', '-1', '3', '1.5', 'oops']) {
      const data = storage({ starfallFlight: value, starfallCore: value })
      expect(saved('starfallFlight', data)).toBeUndefined()
      expect(saved('starfallCore', data)).toBeUndefined()
    }
  })
})
