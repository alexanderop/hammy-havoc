import { availableName, cleanName } from '../src/names'
import { describe, expect, it } from 'vitest'
import { lookCount } from '../src/catalog'
import { defaultPlayers } from '../src/roster'
import { saved } from '../src/savedSettings'

function storage(values: Record<string, string>) {
  return { getItem: (key: string) => values[key] ?? null }
}

describe('saved settings', () => {
  it('defaults old or corrupt graphics preferences independently', () => {
    expect(saved('arenaGraphics', storage({}))).toBe('Balanced')
    expect(saved('arenaReplay', storage({}))).toBe('off')
    expect(saved('arenaGraphics', storage({ arenaGraphics: 'High' }))).toBe('Balanced')
    expect(saved('arenaReplay', storage({ arenaReplay: 'yes' }))).toBe('off')
    expect(saved('arenaGraphics', storage({ arenaGraphics: 'Ultra' }))).toBe('Ultra')
  })
  it('resets invalid fields independently', () => {
    const data = storage({
      nickname: '    ',
      matchPlayers: '9',
      sensitivity: '19',
      rangerLook: String(lookCount),
      matches: '-1',
      wins: '2.5',
      kos: '1e6',
    })
    expect(saved('nickname', data)).toBe('Hammy')
    expect(saved('matchPlayers', data)).toBe(defaultPlayers)
    expect(saved('sensitivity', data)).toBe(85)
    expect(saved('rangerLook', data)).toBe(0)
    expect(saved('matches', data)).toBe(0)
    expect(saved('wins', data)).toBe(0)
    expect(saved('kos', data)).toBe(0)
  })

  it('keeps valid settings at the limits', () => {
    const data = storage({
      nickname: '  Pip  ',
      sensitivity: '180',
      matchPlayers: '8',
      wins: '16',
    })
    expect(saved('nickname', data)).toBe('Pip')
    expect(saved('sensitivity', data)).toBe(180)
    expect(saved('matchPlayers', data)).toBe(8)
    expect(saved('wins', data)).toBe(16)
  })
})

it('keeps duplicate names distinct without splitting emoji', () => {
  expect(availableName('Sparrow', 1, ['Sparrow', 'Sparrow 2'])).toBe('Sparrow 3')
  expect(availableName('abcdefghijk🌍', 1, ['abcdefghijk🌍'])).toBe('abcdefghijk 2')
  expect(cleanName('abcdefghijklm🌍')).toBe('abcdefghijklm')
  expect(cleanName('  Star\u202Efox  ')).toBe('Starfox')
})
