import { describe, it, expect } from 'vitest'
import { renderCue, spatialMix, type Cue } from '../src/soundscape'
describe('combat audio', () => {
  it('keeps attacks on the correct side as the listener turns', () => {
    expect(spatialMix(12, 0, 0, false).pan).toBeGreaterThan(0)
    expect(spatialMix(12, 0, Math.PI, false).pan).toBeLessThan(0)
    expect(spatialMix(0, -12, Math.PI / 2, false).pan).toBeLessThan(0)
  })
  it('prioritizes incoming fire and attenuates background events', () => {
    const mix = (distance: number, threat = false) => spatialMix(distance, 0, 0, threat).volume
    expect(mix(8)).toBeGreaterThan(mix(24))
    expect(mix(24, true)).toBeGreaterThan(mix(8))
  })
  it('renders distinct bounded samples with quiet endpoints', () => {
    const cues: Cue[] = [
      'pulse',
      'pistol',
      'shotgun',
      'sniper',
      'pop',
      'jelly',
      'sword',
      'melee',
      'shield',
      'hit',
      'crack',
      'latch',
      'step',
      'splash',
      'boost',
      'impact',
    ]
    const attacks = cues.map((c) => {
      const pcm = renderCue(c, 48_000)
      expect(Math.abs(pcm[0])).toBe(0)
      expect(Math.abs(pcm.at(-1)!)).toBeLessThan(0.001)
      expect(pcm.every((x) => Math.abs(x) <= 1)).toBe(true)
      expect(pcm.some((x) => Math.abs(x) > 0.15)).toBe(true)
      return pcm.slice(0, 480).join(',')
    })
    expect(new Set(attacks).size).toBe(cues.length)
  })
})
