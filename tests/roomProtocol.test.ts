import { describe, expect, it } from 'vitest'
import { basin, ctfMode, modes } from '../src/catalog'
import { syncWalls } from '../src/basinSystems'
import { syncLift, valleySites } from '../src/valleySites'
import { namedBlock } from '../src/spatial'
import { Game, input } from '../src/game'
import {
  parseClientMessage,
  parseInput,
  parseRoomMessage,
  dynamicState,
  joinRequest,
  roomVersion,
  welcomeFrame,
  updateFrame,
} from '../src/roomProtocol'
import { layouts } from '../src/maps/registry'
import { defaultPlayers } from '../src/roster'

describe('room messages', () => {
  const host = new Game({
    players: 2,
    name: 'Pip',
    map: 0,
    mode: 0,
    level: 1,
    skin: 0,
    room: 'ABCDE',
    online: true,
  })
  const { options, state, layout } = host
  const session = { options, id: 0, layout }
  const joined = welcomeFrame(host, 0)
  const frame = updateFrame(state, [])

  it('selects an absolute weapon slot once and sprints without spending a dash', () => {
    const game = new Game(options)
    const p = game.state.players[0]
    const send = (packet: Partial<ReturnType<typeof input>>) => {
      game.inputs[0] = parseInput(JSON.stringify(packet), game.inputs[0])
    }
    send({ slot1: true })
    send({ slot2: true })
    send({ forward: 1, sprint: true })
    game.step(1 / 60)
    expect(p.slot).toBe(1)
    expect(p.sprint).toBe(true)
    expect(p.dash).toBe(0)
    for (let i = 0; i < 20; i++) game.step(1 / 60)
    send({ slot2: true })
    game.step(1 / 60)
    expect(p.slot).toBe(1)
    expect(p.swapTime).toBe(0)
    send({ slot1: true })
    game.step(1 / 60)
    expect(p.slot).toBe(0)
  })
  it('preserves partial magazines and burst order while rejecting invalid drops', () => {
    const game = new Game(options)
    const pilot = game.state.players[0]
    pilot.slots[0] = { kind: 'striker', ammo: 12, reserve: 35 }
    game.inputs[0].fireTap = true
    game.step(1 / 60)
    const drop = { id: 42, slot: { ...pilot.slots[0] }, p: pilot.p, v: pilot.v, age: 1 }
    game.state.drops = [drop]
    const receive = () => parseRoomMessage(updateFrame(game.state, game.shots), session)
    expect(receive()).toMatchObject({
      state: { drops: [{ slot: { kind: 'striker', ammo: 11, reserve: 35 } }] },
      shots: [{ kind: 'striker', round: 1 }],
    })
    game.state.drops.push(drop)
    expect(receive()).toBeUndefined()
    game.state.drops.pop()
    drop.slot.ammo = 28
    expect(receive()).toBeUndefined()
  })
  it('only accepts client-controlled lobby settings', () => {
    const request = JSON.stringify({
      ...options,
      name: '  ABCDEFGHIJKLMNO ',
      players: 2.5,
      map: 'skyfall-isles',
      protocol: roomVersion,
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
    expect(parseClientMessage(joinRequest(options)).options).toEqual(options)
    expect(() => parseClientMessage('{}')).toThrow()
    expect(() =>
      parseClientMessage(JSON.stringify({ protocol: roomVersion, map: 'missing' })),
    ).toThrow()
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

  it('keeps the second trigger and hand state through a room update', () => {
    const game = new Game(options)
    const trigger = parseInput('{"dual":true,"altTap":true}', input())
    const packet = parseInput('{"altFire":true}', trigger)
    expect(packet).toMatchObject({ dual: true, altTap: true, altFire: true })
    game.inputs[0] = packet
    game.step(1 / 60)
    const received = parseRoomMessage(updateFrame(game.state, game.shots), session)
    expect(received).toMatchObject({
      state: { players: [{ dual: true, offhand: { triggerDown: true } }, {}] },
      shots: [{ kind: 'pistol', offhand: true }],
    })
    expect(received).toEqual({ state: game.state, shots: game.shots })
  })

  it('accepts a join followed by updates for the assigned player', () => {
    expect(parseRoomMessage(joined)).toMatchObject(session)
    expect(parseRoomMessage(frame, session)).toMatchObject({
      state: { time: state.time },
      shots: [],
    })
  })

  it.each([...layouts()])('round-trips map $map, mode $mode, $players players', (selection) => {
    const game = new Game({ ...options, ...selection })
    const room = parseRoomMessage(welcomeFrame(game, 0))
    if (!room || !('options' in room)) throw new Error('Rejected welcome')
    expect(room.options).toEqual(game.options)
    expect(JSON.stringify(room.state.pads)).toEqual(JSON.stringify(game.state.pads))
    for (const player of game.state.players) player.immune = 1
    game.step(1 / 60)
    game.step(1 / 60)
    const update = updateFrame(game.state, game.shots)
    const received = parseRoomMessage(update, room)
    expect(received).toEqual({ state: game.state, shots: game.shots })
    expect(update.length).toBeLessThan(
      JSON.stringify({ state: game.state, shots: game.shots }).length,
    )
  })

  it('restores a late join and a skipped update with moving terrain', () => {
    const game = new Game({ ...options, map: basin })
    game.step(1 / 60)
    const { state: live, blocks } = game
    const base = valleySites(live.radius).mine.y
    live.systems![0].timer = 29
    live.valley!.clock = 5
    live.pads[0].wait = 7
    syncWalls(blocks, live.systems!)
    syncLift(blocks, live.valley!.clock, base)
    const room = parseRoomMessage(welcomeFrame(game, 1))
    if (!room || !('layout' in room)) throw new Error('Rejected late join')
    const client = room.layout.blocks
    syncWalls(client, room.state.systems!)
    syncLift(client, room.state.valley!.clock, base)
    expect(room.state).toEqual(live)
    expect(client).toEqual(blocks)
    live.systems![0].timer = 0
    live.valley!.clock = 12
    live.pads[0].wait = 0
    syncWalls(blocks, live.systems!)
    syncLift(blocks, live.valley!.clock, base)
    expect(namedBlock(client, 'south-barrier')).toBeDefined()
    const frame = parseRoomMessage(updateFrame(live, []), room)
    if (!frame) throw new Error('Rejected update')
    syncWalls(client, frame.state.systems!)
    syncLift(client, frame.state.valley!.clock, base)
    expect(frame.state).toEqual(live)
    expect(client).toEqual(blocks)
    for (const change of [{ pads: [] }, { vehicles: [] }, { systems: [1] }]) {
      const bad = JSON.stringify({ state: { ...dynamicState(live), ...change }, shots: [] })
      expect(parseRoomMessage(bad, room)).toBeUndefined()
    }
  })

  it('rejects a stale client or layout before the first frame', () => {
    for (const text of [
      joined.replace(layout.identity.hash, 'outdated'),
      joined.replace('skyfall-isles', 'ember-canyon'),
      joined.replace('"mode":0', '"mode":1'),
      joined.replace(`"protocol":${roomVersion}`, '"protocol":0'),
      joined.replace(`"version":${layout.identity.version}`, '"version":0'),
    ]) {
      expect(parseRoomMessage(text)).toBeUndefined()
    }
  })

  it('rejects frames before the join, repeated joins and missing player slots', () => {
    expect(parseRoomMessage(frame)).toBeUndefined()
    expect(parseRoomMessage(joined, session)).toBeUndefined()
    expect(parseRoomMessage(frame, { ...session, id: state.players.length })).toBeUndefined()
    expect(parseRoomMessage(JSON.stringify({ options, state, id: -1 }))).toBeUndefined()
  })

  it('rejects a snapshot incompatible with the room on join or mid-match', () => {
    for (const change of [{ map: basin }, { mode: ctfMode }, { players: 4 }]) {
      const other = new Game({ ...options, ...change })
      const room = { id: 0, options: other.options, layout: other.layout }
      const welcome = welcomeFrame(other, 0).replace(
        JSON.stringify(dynamicState(other.state)),
        JSON.stringify(dynamicState(state)),
      )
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
      { offhand: { ...pilot.offhand, reload: null } },
      { twinCell: { ...pilot.twinCell, vent: 'ready' } },
      { dual: true, ride: 0 },
      { dual: true, slots: [{ ...primary, kind: 'rocket' }, secondary] },
    ]) {
      const players = [{ ...pilot, ...change }, other]
      const packet = JSON.stringify({ state: { ...dynamicState(state), players }, shots: [] })
      expect(parseRoomMessage(packet, session)).toBeUndefined()
    }
  })

  it('rejects incomplete or malformed snapshots', () => {
    expect(
      parseRoomMessage(JSON.stringify({ state: dynamicState(state), shots: [{}] }), session),
    ).toBeUndefined()
    expect(
      parseRoomMessage(JSON.stringify({ state: dynamicState(state), shots: {} }), session),
    ).toBeUndefined()
    expect(parseRoomMessage(JSON.stringify({ state: {}, options, id: 0 }))).toBeUndefined()
    expect(parseRoomMessage(new ArrayBuffer(8))).toBeUndefined()
  })

  it.each(['null', '[]', '42', 'invalid JSON'])('rejects %s from either end', (text) => {
    expect(() => parseClientMessage(text)).toThrow()
    expect(() => parseInput(text, input())).toThrow()
    expect(parseRoomMessage(text)).toBeUndefined()
  })
})
