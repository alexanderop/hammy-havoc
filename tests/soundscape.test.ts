import { describe, it, expect } from 'vitest'
import { mapLook } from '../src/mapLook'
import { ArenaAcoustics } from '../src/arenaAcoustics'
import { tidebreak } from '../src/maps/tidebreak/definition'
import { cues, renderCue, spatialMix } from '../src/soundscape'
describe('combat audio', () => {
  it('fades out the underpass echo as the listener reaches the metal deck', () => {
    const blocks = tidebreak.terrain(30)
    const room = new ArenaAcoustics(mapLook(tidebreak))
    const feet = { x: 11, y: 0, z: 0 }
    room.sample(feet, blocks, 0.2)
    expect(room.surface).toBe('sand')
    expect(room.shelter).toBeGreaterThan(0.5)
    expect(room.shelter).toBeLessThan(1)
    feet.y = 4.6
    room.sample(feet, blocks, 0.3)
    expect(room.surface).toBe('metal')
    expect(room.shelter).toBeLessThan(0.1)
  })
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
