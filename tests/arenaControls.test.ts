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
      expect(foot.get('KeyF')).toBe('KeyC')
      expect(foot.get('KeyQ')).toBe('KeyF')
      expect(foot.get('KeyV')).toBe('KeyQ')
      expect(foot.get('KeyX')).toBe('KeyP')
      expect(foot.get('Digit1')).toBe('Slot1')
      expect(lookup(bindings, 'ability').get('Digit1')).toBe('Digit1')
      expect(foot.has('KeyY')).toBe(false)
      expect(foot.get('Mouse1')).toBe(preset === 'Gaming' ? 'KeyZ' : 'KeyG')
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
  it('upgrades untouched defaults but preserves a custom layout and occupied slot keys', () => {
    const profile = read()
    const { slot1, slot2, ...bindings } = profile.bindings
    expect([slot1[0], slot2[0]]).toEqual(['Digit1', 'Digit2'])
    Object.assign(bindings, {
      swap: ['KeyN', 'Wheel'],
      wall: ['KeyQ', ''],
      pair: ['KeyX', ''],
      repulse: ['KeyL', ''],
      drop: ['KeyU', ''],
      camera: ['KeyV', ''],
      grapple: ['KeyF', 'Mouse4'],
      changeBomb: ['KeyH', ''],
      melee: ['KeyC', ''],
      ping: ['KeyP', 'Mouse1'],
      toggleZoom: ['KeyZ', ''],
    })
    const legacy = { ...profile, bindings }
    expect(read(legacy, 'arenaControls.v2')).toEqual(profile)
    bindings.grapple[0] = 'Digit1'
    const restored = read(legacy, 'arenaControls.v2')
    expect(restored.bindings.grapple[0]).toBe('Digit1')
    expect(restored.bindings.slot1[0]).toBe('')
    expect(restored.bindings.slot2[0]).toBe('Digit2')
    expect(restored.bindings.wall[0]).toBe('KeyQ')
    expect(read(restored)).toEqual(restored)
    const v1 = Object.fromEntries(
      Object.entries(bindings).filter(
        ([id]) => !['crouch', 'repulse', 'wall', 'drop'].includes(id),
      ),
    )
    v1['swap'] = ['KeyQ', 'Wheel']
    v1['grapple'] = ['KeyL', 'Mouse4']
    const keys = lookup(read({ ...profile, bindings: v1 }, 'arenaControls.v1').bindings, 'solo')
    expect(keys.get('KeyL')).toBe('KeyF')
    expect(keys.get('ControlLeft')).toBe('ControlLeft')
    expect(keys.get('KeyU')).toBe('KeyU')
    expect(keys.get('KeyQ')).toBe('KeyQ')
  })
  it('keeps look speed while unzoomed and blends the chosen multiplier through sight travel', () => {
    const settings = { ...read(), look: 80, aim: 75, sniper: 50 }
    expect(lookScale(settings, 0, 1, true)).toBe(80)
    expect(lookScale(settings, 0.5, 2, false)).toBe(35)
    expect(lookScale(settings, 1, 2, false)).toBe(30)
    expect(lookScale(settings, 1, 8, true, 1)).toBe(10)
    expect(lookScale(settings, 1, 4, true, 0)).toBe(10)
  })
})
