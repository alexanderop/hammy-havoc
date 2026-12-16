import { describe, expect, it } from 'vitest'
import { Game, pilot } from '../src/game'
import { deathmatchMode, fiestaMode } from '../src/matchRules'
import {
  parseClientMessage,
  joinRequest,
  parseRoomMessage,
  welcomeFrame,
} from '../src/roomProtocol'
import { newReport, medalIds } from '../src/report'
import {
  outfit,
  parts,
  styles,
  baseLooks,
  lookCount,
  dress,
  allowed,
  surprise,
  hero,
  validLook,
  advance,
} from '../src/wardrobe'
import { hamster } from '../src/hamster'
import { Motion, animate } from '../src/motion'
import { dispose } from '../src/sculpt'
import { armorColor } from '../src/catalog'

describe('Pilot locker', () => {
  it('preserves every existing pilot and round trips all part boundaries', () => {
    expect(Number.isSafeInteger(lookCount)).toBe(true)
    for (let base = 0; base < baseLooks; base++) {
      expect(outfit(base)).toEqual(outfit(0))
      let skin = base
      for (const key of parts) {
        const value = styles[key].length - 1
        skin = dress(skin, { [key]: value })
        expect(outfit(skin)[key]).toBe(value)
      }
      expect(skin).toBe(lookCount - baseLooks + base)
      expect(armorColor(skin)).toBe(armorColor(base))
      expect(armorColor(skin, 1)).toBe(armorColor(0, 1))
      expect(dress(skin, outfit(0))).toBe(base)
    }
    for (const bad of [lookCount, -1, Number.NaN, 0.2, '1']) expect(validLook(bad)).toBe(false)
  })
  it('keeps large outfit IDs intact through multiplayer join and welcome', () => {
    const skin = lookCount - 1
    const options = {
      players: 2,
      name: 'Pip',
      map: 0,
      mode: 0,
      level: 1,
      skin,
      room: 'ABCDE',
      online: true,
    }
    const join = parseClientMessage(joinRequest(options))
    expect(join.options.skin).toBe(skin)
    const game = new Game(join.options)
    expect(game.state.players[0].skin).toBe(skin)
    expect(parseRoomMessage(welcomeFrame(game, 0))).toMatchObject({ options: { skin } })
  })
  it('earns per-mode rewards independently and never randomizes locked items', () => {
    const stats = { wins: 0, kos: 0, teams: 9, flags: 8, fiestas: 0, training: 0, streak: 0 }
    const report = newReport()
    report.awards[medalIds.indexOf('capture')] = 2
    report.best = 5
    const look = dress(0, { helm: 6, cape: 7, trail: 5 })
    expect(allowed(look, stats)).toBe(false)
    expect(
      allowed(
        surprise(stats, () => 0.999),
        stats,
      ),
    ).toBe(true)
    advance(stats, deathmatchMode, true, report)
    expect(stats).toMatchObject({ flags: 10, teams: 10, streak: 5 })
    advance(stats, fiestaMode, false, newReport())
    expect(allowed(look, stats)).toBe(false)
    advance(stats, fiestaMode, true, newReport())
    expect(allowed(look, stats)).toBe(true)
  })
  it('animates each hero, costume and celebration without changing the pilot', () => {
    for (let i = 1; i <= 8; i++) {
      const skin = dress(hero(i), { fun: i % 8, helm: i % 8, back: i % 6, finish: i % 7 })
      const model = hamster(skin, 0.39)
      const p = pilot(0, skin, 'Pilot', false)
      const motion = new Motion()
      motion.victory = i % 4
      for (const t of [0.1, 0.82, 1.56, 2.1]) {
        model.group.position.setScalar(0)
        animate(model, motion, p, 0.033, t, Math.PI, true)
        model.group.updateMatrixWorld()
        let valid = true
        model.group.traverse((obj) => {
          if (!obj.matrixWorld.elements.every(Number.isFinite)) valid = false
        })
        expect(valid).toBe(true)
      }
      expect(p.skin).toBe(skin)
      expect(model.held.group.visible).toBe(false)
      dispose(model.group)
    }
  })
})
