import { describe, expect, it } from 'vitest'
import { basin, ctfMode, maps, modes } from '../src/catalog'
import { Game, input } from '../src/game'
import { parseClientMessage, parseInput, parseRoomMessage } from '../src/roomProtocol'
import { defaultPlayers, maxPlayers } from '../src/roster'

describe('room messages', () => {
  const { options, state } = new Game({
    players: 2,
    name: 'Pip',
    map: 0,
    mode: 0,
    level: 1,
    skin: 0,
    room: 'ABCDE',
    online: true,
  })
  const session = { options, id: 0 }
  const joined = JSON.stringify({ ...session, state })
  const frame = JSON.stringify({ state, shots: [] })

  it('only accepts client-controlled lobby settings', () => {
    const request = JSON.stringify({
      ...options,
      name: '  ABCDEFGHIJKLMNO ',
      players: 2.5,
      map: -1,
      skin: '4',
      mode: modes.length,
      gunner: true,
      online: false,
      level: 99,
      campaign: { mission: 2 },
    })
    expect(parseClientMessage(request)).toEqual({
      options: { ...options, name: 'ABCDEFGHIJKLMN', players: defaultPlayers },
      gunner: true,
    })
    expect(parseClientMessage('{}').options).toMatchObject({ name: 'Hammy', room: '' })
  })

  it('bounds movement, clears held controls and preserves taps until the next tick', () => {
    const previous = parseInput('{"jump":true,"fire":true}', input())
    const packet = '{"forward":12,"right":-2,"pitch":99,"yaw":1e400,"fire":"true","take":true}'
    expect(parseInput(packet, previous)).toEqual({
      ...input(),
      forward: 1,
      right: -1,
      pitch: 1.35,
      jump: true,
      take: true,
    })
  })

  it('accepts a join followed by updates for the assigned player', () => {
    expect(parseRoomMessage(joined)).toMatchObject(session)
    expect(parseRoomMessage(frame, session)).toMatchObject({
      state: { time: state.time },
      shots: [],
    })
  })

  it('round-trips an eight-player room on every map and mode, including bots without targets', () => {
    for (const map of maps.keys()) {
      for (const mode of modes.keys()) {
        const game = new Game({ ...options, players: maxPlayers, map, mode })
        const room = { options: game.options, id: 0 }
        const welcome = JSON.stringify({ ...room, state: game.state })
        expect(parseRoomMessage(welcome)).toEqual(JSON.parse(welcome))
        for (const player of game.state.players) player.immune = 1
        game.step(1 / 60)
        game.step(1 / 60)
        const update = JSON.stringify({ state: game.state, shots: game.shots })
        expect(parseRoomMessage(update, room)).toEqual(JSON.parse(update))
      }
    }
  })

  it('rejects frames before the join, repeated joins and missing player slots', () => {
    expect(parseRoomMessage(frame)).toBeUndefined()
    expect(parseRoomMessage(joined, session)).toBeUndefined()
    expect(parseRoomMessage(frame, { options, id: state.players.length })).toBeUndefined()
    expect(parseRoomMessage(JSON.stringify({ options, state, id: -1 }))).toBeUndefined()
  })

  it('rejects a snapshot incompatible with the room on join or mid-match', () => {
    for (const change of [{ map: basin }, { mode: ctfMode }, { players: 4 }]) {
      const room = { id: 0, options: { ...options, ...change } }
      const welcome = JSON.stringify({ ...room, state })
      expect(parseRoomMessage(welcome)).toBeUndefined()
      expect(parseRoomMessage(frame, room)).toBeUndefined()
    }
  })

  it('rejects invalid nested player fields and references', () => {
    const [pilot, other] = state.players
    const [primary, secondary] = pilot.slots
    for (const change of [
      { slot: 2 },
      { slots: [{ ...primary, kind: 'unknown' }, secondary] },
      { id: other.id },
      { p: { ...pilot.p, y: null } },
      { ride: state.vehicles.length },
      { triggerDown: undefined },
    ]) {
      const players = [{ ...pilot, ...change }, other]
      const packet = JSON.stringify({ state: { ...state, players }, shots: [] })
      expect(parseRoomMessage(packet, session)).toBeUndefined()
    }
  })

  it('rejects incomplete or malformed snapshots', () => {
    expect(parseRoomMessage(JSON.stringify({ state, shots: [{}] }), session)).toBeUndefined()
    expect(parseRoomMessage(JSON.stringify({ state, shots: {} }), session)).toBeUndefined()
    expect(parseRoomMessage(JSON.stringify({ state: {}, options, id: 0 }))).toBeUndefined()
    expect(parseRoomMessage(new ArrayBuffer(8))).toBeUndefined()
  })

  it.each(['null', '[]', '42', 'invalid JSON'])('rejects %s from either end', (text) => {
    expect(() => parseClientMessage(text)).toThrow()
    expect(() => parseInput(text, input())).toThrow()
    expect(parseRoomMessage(text)).toBeUndefined()
  })
})
