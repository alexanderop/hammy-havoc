import { describe, expect, it } from 'vitest'
import { botLooks } from '../src/botLooks'
import { paintIndex } from '../src/catalog'
import { race } from '../src/race/simulation'
import { outfit, styles, hero, validLook } from '../src/wardrobe'

describe('Bot styling', () => {
  it('deals distinct heroes, colors and team celebrations even with repeated random values', () => {
    for (const n of [0, 0.16, 0.48, 0.75, 0.999]) {
      const player = hero(3)
      const skins = botLooks(player, () => n)
      expect(skins.every((skin) => validLook(skin))).toBe(true)
      const kits = skins.map((skin) => outfit(skin))
      expect(kits[0].suit).toBe(3)
      expect(new Set(kits.map((k) => k.suit)).size).toBe(8)
      expect(new Set([...skins, player].map((skin) => paintIndex(skin))).size).toBe(9)
      for (const team of [0, 1]) {
        const poses = kits.filter((_, i) => i % 2 === team).map((k) => k.pose)
        expect(new Set(poses).size).toBe(styles.pose.length)
      }
      for (const k of kits) {
        expect(k.visor).toBeGreaterThan(0)
        expect(k.crest).toBeGreaterThan(0)
        if ([6, 8].includes(k.suit)) expect(k.helm).toBe(0)
      }
    }
  })
  it('changes the suits and the individual accessories when the draw changes', () => {
    const first = botLooks(0, () => 0).map((skin) => outfit(skin))
    const second = botLooks(0, () => 0.93).map((skin) => outfit(skin))
    expect(first.map((k) => k.suit)).not.toEqual(second.map((k) => k.suit))
    expect(first.map((k) => k.visor)).not.toEqual(second.map((k) => k.visor))
  })
  it('uses the same locker for all eight drivers and keeps the host hero out of other seats', () => {
    const { drivers } = race(1, hero(6))
    const suits = drivers.map((d) => outfit(d.skin).suit)
    expect(suits[0]).toBe(6)
    expect(new Set(suits).size).toBe(8)
    expect(suits).not.toContain(0)
  })
})
