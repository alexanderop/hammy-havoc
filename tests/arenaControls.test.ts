import { describe, expect, it } from 'vitest'
import {
  actions,
  conflicts,
  defaults,
  lookup,
  readControls,
  storageKey,
  lookScale,
} from '../src/arenaControls'

const read = (profile?: unknown, profileKey = storageKey) =>
  readControls({
    getItem(key) {
      if (key === 'sensitivity') return '117'
      return key === profileKey && profile ? JSON.stringify(profile) : null
    },
  })

describe('arena controls', () => {
  it.each(['Standard', 'Gaming'] as const)(
    'keeps %s shortcuts unambiguous in every role',
    (preset) => {
      const bindings = defaults(preset)
      for (const action of actions)
        for (const code of bindings[action.id]) {
          if (code) expect(conflicts(bindings, action, code)).toEqual([])
        }
      const foot = lookup(bindings, 'solo')
      expect(foot.get('KeyF')).toBe('KeyF')
      expect(foot.has('KeyY')).toBe(false)
      expect(foot.get('Mouse1')).toBe(preset === 'Gaming' ? 'KeyP' : 'KeyG')
      expect(foot.get('Mouse3')).toBe(preset === 'Gaming' ? 'KeyG' : undefined)
      expect(foot.get('Mouse4')).toBe(preset === 'Gaming' ? 'KeyF' : undefined)
      expect(foot.get('Mouse2')).toBe('Aim')
      expect(lookup(bindings, 'paired').get('Mouse2')).toBe('KeyT')
      expect(lookup(bindings, 'ability').get('Mouse2')).toBe('KeyY')
      expect(lookup(bindings, 'damage').get('Wheel')).toBe('KeyG')
      expect(lookup(bindings, 'escortPair').get('Mouse2')).toBe('KeyT')
      expect(lookup(bindings, 'escortPair').get('KeyY')).toBe('KeyY')
      expect(lookup(bindings, 'ability').get('KeyZ')).toBe('KeyZ')
      expect(lookup(bindings, 'plane').get('Mouse2')).toBe('Rocket')
      expect(lookup(bindings, 'mech').get('Mouse2')).toBe('KeyC')
    },
  )
  it('restores custom bindings and rejects damaged, reserved and conflicting input', () => {
    const initial = read()
    expect(initial.look).toBe(117)
    const profile = { ...initial, preset: 'Standard', bindings: defaults('Standard'), invert: true }
    profile.bindings.grapple[0] = 'KeyK'
    expect(read(profile)).toEqual(profile)
    for (const invalid of ['Escape', 'KeyG', 'Mouse6', 'KeyUnknown']) {
      profile.bindings.grapple[0] = invalid
      expect(read(profile)).toEqual(initial)
    }
    expect(read({ bindings: {} })).toEqual(initial)
  })
  it('adds field controls to an older profile without taking a custom key', () => {
    const profile = read()
    profile.bindings.grapple[0] = 'KeyL'
    profile.bindings.swap[0] = 'KeyQ'
    const bindings = Object.fromEntries(
      Object.entries(profile.bindings).filter(
        ([id]) => !['crouch', 'repulse', 'wall', 'drop'].includes(id),
      ),
    )
    const keys = lookup(read({ ...profile, bindings }, 'arenaControls.v1').bindings, 'solo')
    expect(keys.get('KeyL')).toBe('KeyF')
    expect(keys.get('ControlLeft')).toBe('ControlLeft')
    expect(keys.get('KeyU')).toBe('KeyU')
    expect(keys.get('KeyQ')).toBe('KeyN')
    expect(keys.get('KeyN')).toBe('KeyQ')
  })
  it('migrates the old arena defaults once and preserves deliberate rebindings', () => {
    const profile = read()
    profile.bindings.swap[0] = 'KeyQ'
    profile.bindings.wall[0] = 'KeyN'
    profile.bindings.grapple[0] = 'KeyK'
    const migrated = read(profile, 'arenaControls.v1').bindings
    expect(migrated.wall).toEqual(['KeyQ', ''])
    expect(migrated.swap).toEqual(['KeyN', 'Wheel'])
    expect(migrated.grapple[0]).toBe('KeyK')
    expect(read(profile)).toEqual(profile)
    profile.bindings.wall[0] = 'KeyO'
    expect(read(profile, 'arenaControls.v1')).toEqual(profile)
  })
  it('keeps look speed while unzoomed and blends the chosen multiplier through sight travel', () => {
    const settings = { ...read(), look: 80, aim: 75, sniper: 50 }
    expect(lookScale(settings, 0, 1, true)).toBe(80)
    expect(lookScale(settings, 0.5, 2, false)).toBe(35)
    expect(lookScale(settings, 1, 2, false)).toBe(30)
    expect(lookScale(settings, 1, 8, true)).toBe(5)
  })
})
