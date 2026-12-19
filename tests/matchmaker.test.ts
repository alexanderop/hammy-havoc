import { arenaSlot } from '../src/maps/registry'
import { escortMode } from '../src/matchRules'
import { standardRules } from '../src/customRules'
import { describe, expect, it } from 'vitest'
import { Matchmaker, grace } from '../matchmaker'
import { LobbySession, token } from '../lobbySession'
import { joinRequest, parseRoomMessage } from '../src/roomProtocol'
import { FrameDecoder } from '../src/net/frames'
import { historyLimit, partyMessage, sendNotice, readLobbyAction } from '../src/party'
import { coast, deathmatchMode } from '../src/catalog'

const config = {
  name: 'Taylor',
  map: coast,
  mode: 0,
  players: 2,
  skin: 0,
  level: 1,
  online: true,
  room: '',
}
class Client {
  readyState = 1
  bufferedAmount = 0
  messages: string[] = []
  frames: Uint8Array[] = []
  code = 0
  send(data: string | Uint8Array) {
    if (typeof data === 'string') this.messages.push(data)
    else this.frames.push(data)
  }
  close(code: number) {
    this.code = code
  }
  get seat() {
    const seat = partyMessage(this.messages[0])
    if (seat.kind !== 'seat') throw new Error('Expected a seat')
    return seat
  }
  get welcome() {
    const message = parseRoomMessage(this.messages[1])
    if (!message || !('options' in message)) throw new Error('No welcome')
    return message
  }
  get party() {
    return partyMessage(this.messages.at(-1)!)
  }
}
describe('arena room lifecycle', () => {
  it('keeps grenade choices independent and shares the throw cooldown across types', () => {
    const games = new Matchmaker()
    const host = new Client()
    const guest = new Client()
    const room = games.join(host, joinRequest(config), 0)!
    games.join(guest, joinRequest({ ...config, room: host.seat.room }), 1)
    const state = room.game.state
    let now = 1
    function tick() {
      now += 1000 / 30
      room.tick(now)
    }
    for (let volley = 0; volley < 4; volley++) {
      // Two seconds between throws lets the previous pair detonate.
      if (volley) for (let step = 0; step < 60; step++) tick()
      room.receive(host, JSON.stringify({ grenade: true, changeBomb: volley === 0 }), now)
      room.receive(guest, JSON.stringify({ grenade: true }), now)
      tick()
      expect(state.orbs).toMatchObject([
        { owner: 0, kind: 'jelly' },
        { owner: 1, kind: 'pop' },
      ])
      expect(state.players.map((p) => p.bomb)).toEqual(['jelly', 'pop'])
    }
    room.receive(host, JSON.stringify({ grenade: true, changeBomb: true }), now)
    tick()
    expect(state.players[0].bomb).toBe('pop')
    expect(state.orbs).toHaveLength(2)
  })

  it('reserves an interrupted seat, rotates its token and expires abandoned games', () => {
    const games = new Matchmaker()
    const host = new Client()
    const room = games.join(host, joinRequest(config), 1)!
    const { ticket, room: code } = host.seat
    const opts = { ...config, room: code }
    room.game.state.players[0].kos = 3
    room.leave(host, true, 2)
    expect(room.game.state.players[0]).toMatchObject({ bot: true, skin: room.game.botSkins[0] })
    const other = new Client()
    games.join(other, joinRequest(opts), 3)
    expect(other.seat.id).toBe(1)
    const resumed = new Client()
    const request = joinRequest(opts, undefined, ticket)
    expect(games.join(resumed, request, 4)).toBe(room)
    expect(resumed.seat.ticket).not.toBe(ticket)
    expect(room.game.state.players[0]).toMatchObject({
      name: 'Taylor',
      bot: false,
      kos: 3,
      skin: config.skin,
    })
    const duplicate = new Client()
    games.join(duplicate, request, 5)
    expect(duplicate.code).toBe(4004)
    room.leave(other, false, 5)
    room.leave(resumed, true, 6)
    games.tick(grace + 5)
    expect(games.size).toBe(1)
    games.tick(grace + 6)
    expect(games.size).toBe(0)
  })

  it('leaves private rooms alone and respects public roster limits', () => {
    const games = new Matchmaker(2)
    const privateRoom = games.join(new Client(), joinRequest(config), 0)
    const quick = joinRequest(config, 'quick')
    const publicRoom = games.join(new Client(), quick, 0)
    expect(publicRoom).not.toBe(privateRoom)
    expect(games.join(new Client(), quick, 1)).toBe(publicRoom)
    const full = new Client()
    games.join(full, quick, 2)
    expect(full.code).toBe(4000)
  })

  it('honors vote, countdown, round end and rematch with the same code', () => {
    const host = new Client()
    const arena = new Matchmaker().join(host, joinRequest(config, 'party'), 1)!
    const now = 1096.003854
    const vote = sendNotice({ ready: true, vote: 0 })
    arena.receive(host, vote, now)
    expect(host.party).toMatchObject({ countdown: 3 })
    arena.tick(now + 2999)
    expect(arena.game.options.map).toBe(coast)
    arena.tick(now + 3001)
    expect(arena.game.options.map).toBe(0)
    arena.game.state.time = 0.01
    arena.tick(now + 3035)
    expect(arena.game.state.winner).not.toBe(-1)
    expect(host.party).toMatchObject({ countdown: 0, members: [{ ready: false }] })
    arena.receive(host, vote, now + 3100)
    arena.tick(now + 6101)
    expect(arena.game.state.winner).toBe(-1)
    expect(arena.game.options.room).toBe(host.seat.room)
    expect(arena.game.state.players[0].bot).toBe(false)
  })

  it('limits chat, uses server names, and clears history between rounds', () => {
    const host = new Client()
    const guest = new Client()
    const games = new Matchmaker()
    const arena = games.join(host, joinRequest(config, 'party'), 1)!
    const join = joinRequest({ ...config, name: 'Sam', room: host.seat.room })
    arena.receive(host, sendNotice({ chat: '  Hello!  ' }), 10)
    games.join(guest, join, 11)
    expect(guest.party).toMatchObject({
      history: [
        { kind: 'joined', name: 'Taylor' },
        { kind: 'chat', name: 'Taylor', text: 'Hello!' },
        { kind: 'joined', name: 'Sam' },
      ],
    })
    for (let i = 0; i < 6; i++) arena.receive(guest, sendNotice({ chat: 'line ' + i }), 20 + i)
    const result = host.party
    if (result.kind !== 'party') throw new Error('Missing lobby')
    expect(result.history.at(-1)).toMatchObject({ name: 'Sam', text: 'line 3' })
    for (let i = 1; i <= historyLimit; i++)
      arena.receive(guest, sendNotice({ chat: 'message ' + i }), 4000 * i)
    const latest = host.party
    if (latest.kind !== 'party') throw new Error('Missing chat')
    expect(latest.history).toHaveLength(historyLimit)
    expect(latest.history[0].text).toBe('message 1')
    const vote = sendNotice({ ready: true, vote: 0 })
    arena.receive(host, vote, 90_000)
    arena.receive(guest, vote, 90_000)
    arena.receive(host, sendNotice({ chat: 'Good luck' }), 92_999)
    arena.tick(93_001)
    expect(arena.game.options.map).toBe(0)
    arena.game.state.time = 0.01
    arena.tick(93_035)
    expect(host.party).toMatchObject({ history: [] })
  })

  it('rejects empty or oversized messages and client-supplied authors', () => {
    for (const action of [
      { chat: '  ' },
      { chat: 'x'.repeat(161) },
      { chat: 'Hi', name: 'Sam' },
      { chat: 'Hi', ready: true, vote: 0 },
    ])
      expect(() => readLobbyAction('!' + JSON.stringify(action))).toThrow()
  })

  it.each(['arrival', 'expiry', 'reconnect'])(
    'keeps host priority with travelers after seat reuse and %s',
    (end) => {
      const games = new Matchmaker()
      const room = 'ABCDE'
      const members = ['Alex', 'Bea', 'Cam'].map((name, id) => ({
        id,
        name,
        skin: 0,
        ticket: token(),
      }))
      const options = { ...config, room, players: 4 }
      expect(games.fromRace({ room, members, lobby: new LobbySession() }, 0, 1)).toBe(true)
      const alex = new Client()
      let bea = new Client()
      const drew = new Client()
      const arena = games.join(alex, joinRequest(options, undefined, members[0].ticket), 2)!
      games.join(bea, joinRequest(options, undefined, members[1].ticket), 3)
      arena.leave(alex, false, 4)
      games.join(drew, joinRequest({ ...options, name: 'Drew' }), 5)
      expect(drew.seat.id).toBe(alex.seat.id)
      if (end === 'reconnect') arena.leave(bea, true, 6)
      if (end === 'expiry') games.tick(1 + grace)
      else games.join(new Client(), joinRequest(options, undefined, members[2].ticket), 7)
      if (end === 'reconnect') {
        const ticket = bea.seat.ticket
        bea = new Client()
        games.join(bea, joinRequest(options, undefined, ticket), 8)
      }

      const lock = sendNotice({ locked: true })
      arena.receive(drew, lock, 2 + grace)
      expect(bea.party).toMatchObject({
        moving: false,
        locked: false,
        members:
          end === 'expiry'
            ? [{ name: 'Bea' }, { name: 'Drew' }]
            : [{ name: 'Bea' }, { name: 'Cam' }, { name: 'Drew' }],
      })
      arena.receive(bea, lock, 3 + grace)
      expect(drew.party).toMatchObject({ locked: true })
    },
  )

  it('only lets the current host lock, while reserved seats can still return', () => {
    const games = new Matchmaker()
    const host = new Client()
    const guest = new Client()
    const arena = games.join(host, joinRequest({ ...config, players: 4 }, 'party'), 1)!
    const opts = { ...config, room: host.seat.room }
    const join = joinRequest(opts)
    games.join(guest, join, 2)
    const lock = sendNotice({ locked: true })
    arena.receive(guest, lock, 3)
    expect(host.party).toMatchObject({ locked: false })
    arena.receive(host, lock, 4)
    arena.leave(guest, true, 5)
    expect(host.party).toMatchObject({ locked: true, reserved: 1 })
    const newcomer = new Client()
    games.join(newcomer, join, 6)
    expect(newcomer.code).toBe(4005)
    const resumed = new Client()
    expect(games.join(resumed, joinRequest(opts, undefined, guest.seat.ticket), 7)).toBe(arena)
    expect(host.party).toMatchObject({ reserved: 0 })
    arena.leave(host, false, 8)
    arena.receive(resumed, sendNotice({ locked: false }), 9)
    expect(games.join(new Client(), join, 10)).toBe(arena)
  })

  it('keeps both streams decodable through every three-tick pattern of skipped sends', () => {
    // Each tick uses two bits, one per slow client. Tick four always reaches both.
    for (let pattern = 0; pattern < 64; pattern++) {
      const games = new Matchmaker()
      const host = new Client()
      const guest = new Client()
      const arena = games.join(host, joinRequest(config), 1)!
      games.join(guest, joinRequest({ ...config, room: host.seat.room }), 2)
      const peers = [host, guest].map((client) => ({
        client,
        welcome: client.welcome,
        decoder: new FrameDecoder(),
      }))
      for (let tick = 0; tick < 4; tick++) {
        for (const [i, { client }] of peers.entries()) {
          client.bufferedAmount = pattern & (1 << (2 * tick + i)) ? 64_001 : 0
        }
        arena.tick(35 + tick * 34)
        for (const { client, welcome, decoder } of peers) {
          const label = `pattern=${pattern}, tick=${tick}, player=${welcome.id}`
          expect(client.frames, label).toHaveLength(client.bufferedAmount ? 0 : 1)
          const frame = client.frames.shift()
          if (!frame) continue
          const json = decoder.decode(frame.subarray(4))
          expect(parseRoomMessage(json, welcome)?.state, label).toEqual(arena.game.state)
        }
      }
    }
  })

  it('sends independent snapshots on reconnect and at round end despite backpressure', () => {
    const games = new Matchmaker()
    const host = new Client()
    const arena = games.join(host, joinRequest(config), 1)!
    arena.tick(35)
    const guest = new Client()
    const opts = { ...config, room: host.seat.room }
    games.join(guest, joinRequest(opts), 36)
    arena.tick(69)
    const first = new FrameDecoder().decode(guest.frames[0].subarray(4))
    expect(parseRoomMessage(first, guest.welcome)?.state).toEqual(arena.game.state)
    arena.leave(guest, true, 70)
    arena.tick(103)
    const resumed = new Client()
    games.join(resumed, joinRequest(opts, undefined, guest.seat.ticket), 104)
    arena.tick(137)
    const recovered = new FrameDecoder().decode(resumed.frames[0].subarray(4))
    expect(parseRoomMessage(recovered, resumed.welcome)?.state).toEqual(arena.game.state)

    resumed.bufferedAmount = 64_001
    arena.game.state.time = 0.01
    arena.tick(171)
    expect(arena.game.state.winner).not.toBe(-1)
    expect(resumed.frames).toHaveLength(2)
    const final = new FrameDecoder().decode(resumed.frames[1].subarray(4))
    expect(parseRoomMessage(final, resumed.welcome)?.state).toEqual(arena.game.state)
  })

  it('acknowledges consumed input and recovers after skipped packets', () => {
    const host = new Client()
    const arena = new Matchmaker().join(host, joinRequest(config), 1)!
    arena.receive(host, '{"seq":5,"forward":1}', 2)
    arena.receive(host, '{"seq":4,"forward":-1}', 3)
    arena.tick(35)
    expect(arena.game.inputs[0].forward).toBe(1)
    expect(new DataView(host.frames[0].buffer, host.frames[0].byteOffset).getUint32(0, true)).toBe(
      5,
    )
    host.bufferedAmount = 100_000
    arena.tick(69)
    host.bufferedAmount = 0
    arena.tick(600)
    expect(arena.game.inputs[0].forward).toBe(0)
    expect(host.frames).toHaveLength(2)
    const recovered = new FrameDecoder().decode(host.frames[1].subarray(4))
    expect(parseRoomMessage(recovered, host.welcome)?.state).toEqual(arena.game.state)
  })
})

it('routes team signals only to the sender and allies, including after a seat reconnects', () => {
  const games = new Matchmaker()
  const host = new Client(),
    enemy = new Client(),
    friend = new Client()
  const room = games.join(host, joinRequest({ ...config, mode: deathmatchMode, players: 4 }), 0)!
  const request = { ...config, room: host.seat.room }
  games.join(enemy, joinRequest(request), 1)
  games.join(friend, joinRequest(request), 2)
  expect([host.seat.id, enemy.seat.id, friend.seat.id]).toEqual([0, 1, 2])
  room.leave(friend, true, 3)
  const resumed = new Client()
  games.join(resumed, joinRequest(request, undefined, friend.seat.ticket), 4)
  const before = enemy.messages.length
  room.receive(
    host,
    JSON.stringify({ ping: true, from: 1, enemy: true, at: { x: 200, y: 200, z: 200 } }),
    10,
  )
  games.tick(34)
  const message = host.party
  expect(message).toMatchObject({ kind: 'ping', from: 0, enemy: false })
  expect(resumed.party).toEqual(message)
  expect(enemy.messages).toHaveLength(before)
  expect(enemy.frames.length).toBeGreaterThan(0)
})

describe('custom game lobbies', () => {
  it('allows only the host to change valid rules, resets countdown and keeps rules for rematches', () => {
    const host = new Client(),
      guest = new Client()
    const games = new Matchmaker()
    const arena = games.join(host, joinRequest(config, 'party'), 1)!
    games.join(guest, joinRequest({ ...config, name: 'Guest', room: host.seat.room }), 2)
    const ready = sendNotice({ ready: true, vote: 0 })
    arena.receive(host, ready, 3)
    arena.receive(guest, ready, 4)
    const rules = { ...standardRules(0), target: 5, seconds: 60, lowGravity: true } as const
    arena.receive(guest, sendNotice({ rules }), 5)
    arena.receive(host, sendNotice({ rules: { ...rules, target: 75 } }), 6)
    expect(guest.party).toMatchObject({ rules: standardRules(0), countdown: 3 })
    arena.receive(host, sendNotice({ rules }), 7)
    expect(guest.party).toMatchObject({
      rules,
      countdown: 0,
      members: [{ ready: false }, { ready: false }],
    })
    arena.tick(3100)
    expect(arena.game.options.map).toBe(coast)
    for (const now of [3200, 6500]) {
      arena.receive(host, ready, now)
      arena.receive(guest, ready, now)
      arena.tick(now + 3001)
      expect(arena.game.state).toMatchObject({ rules, time: 60 })
      expect(arena.game.options.map).toBe(0)
      arena.game.state.time = 0
      arena.tick(now + 3050)
      expect(host.party).toMatchObject({ rules, countdown: 0 })
    }
    arena.receive(host, sendNotice({ rules: standardRules(0) }), 9700)
    arena.receive(host, ready, 9701)
    arena.receive(guest, ready, 9702)
    arena.tick(13_000)
    expect(arena.game.options.rules).toBeUndefined()
    expect(arena.game.state.time).toBe(180)
  })
  it('keeps quick play rematches standard even if the first player requests custom rules', () => {
    const host = new Client()
    const rules = { ...standardRules(0), target: 3 }
    const room = new Matchmaker().join(host, joinRequest({ ...config, rules }, 'quick'), 1)!
    room.game.state.time = 0
    room.tick(20)
    expect(host.party).not.toHaveProperty('rules')
    room.receive(host, sendNotice({ rules }), 30)
    room.receive(host, sendNotice({ ready: true, vote: coast }), 40)
    room.tick(3100)
    expect(room.game.options.rules).toBeUndefined()
  })
})

describe('changing player names', () => {
  it('distinguishes a replacement bot from a player using its default name', () => {
    const rooms = new Matchmaker()
    const host = new Client(),
      guest = new Client()
    const room = rooms.join(host, joinRequest(config), 1)!
    rooms.join(guest, joinRequest({ ...config, room: host.seat.room, name: 'Bea' }), 2)
    room.receive(host, sendNotice({ rename: 'Bot 2' }), 3)
    room.leave(guest, true, 4)
    expect(room.game.state.players.map((p) => p.name)).toEqual(['Bot 2', 'Bot 2 2'])
  })

  it('updates chat and scores in place, keeps an interrupted seat and carries the name into rematches', () => {
    const host = new Client(),
      guest = new Client()
    const rooms = new Matchmaker()
    const room = rooms.join(host, joinRequest(config, 'party'), 1)!
    const request = { ...config, room: host.seat.room, name: 'Bee' }
    rooms.join(guest, joinRequest(request), 2)
    const ready = sendNotice({ ready: true, vote: 0 })
    room.receive(guest, ready, 3)
    room.receive(guest, sendNotice({ rename: '  Nova  ' }), 4)
    room.receive(guest, sendNotice({ chat: 'Hi' }), 5)
    expect(host.party).toMatchObject({
      members: [{ name: 'Taylor' }, { name: 'Nova', ready: true, vote: 0 }],
    })
    const party = host.party
    if (party.kind !== 'party') throw new Error('Missing party')
    expect(party.history.at(-1)).toMatchObject({ name: 'Nova', text: 'Hi', kind: 'chat' })
    room.receive(host, ready, 6)
    room.tick(3010)
    const player = room.game.state.players[guest.seat.id]
    player.kos = 4
    room.receive(guest, sendNotice({ rename: 'Sky' }), 3020)
    expect(room.game.state.players[guest.seat.id]).toBe(player)
    expect(player).toMatchObject({ name: 'Sky', kos: 4, bot: false })
    room.leave(guest, true, 3030)
    room.receive(host, sendNotice({ rename: 'Sky' }), 3040)
    expect(room.game.state.players[0].name).toBe('Sky 1')
    const returned = new Client()
    rooms.join(returned, joinRequest(request, undefined, guest.seat.ticket), 3050)
    expect(returned.seat.id).toBe(guest.seat.id)
    expect(room.game.state.players[returned.seat.id]).toMatchObject({
      name: 'Sky',
      kos: 4,
      bot: false,
    })
    room.game.state.time = 0
    room.tick(3100)
    room.receive(returned, sendNotice({ rename: 'Moon' }), 3101)
    room.receive(returned, ready, 3102)
    room.receive(host, ready, 3103)
    room.tick(6200)
    expect(room.game.state.players[returned.seat.id]).toMatchObject({
      name: 'Moon',
      kos: 0,
      bot: false,
    })
  })
  it('rejects attempts to rename another player and invalid names', () => {
    for (const action of [
      { rename: 'Sky', id: 0 },
      { rename: '  ' },
      { rename: 'W'.repeat(15) },
      { rename: '\u202E' },
    ]) {
      expect(() => readLobbyAction('!' + JSON.stringify(action))).toThrow()
    }
  })
})

it('takes five friends from a finished match into Escort with the same invite and outfits', () => {
  const games = new Matchmaker()
  const host = new Client()
  const room = games.join(host, joinRequest({ ...config, players: 5 }), 1)!
  const invite = joinRequest({ ...config, room: host.seat.room })
  const guest = new Client()
  games.join(guest, invite, 2)
  room.game.state.time = 0
  room.tick(35)
  const friends = [new Client(), new Client(), new Client()]
  for (const friend of friends) expect(games.join(friend, invite, 40)).toBe(room)
  const group = [host, guest, ...friends]
  const mode = sendNotice({ mode: escortMode })
  room.receive(guest, mode, 41)
  room.receive(guest, sendNotice({ skin: 69 }), 42)
  for (const player of group) room.receive(player, sendNotice({ vote: coast, ready: true }), 43)
  expect(host.party).toMatchObject({ mode: 0, countdown: 3 })
  room.receive(host, mode, 45)
  room.receive(guest, sendNotice({ vote: coast, ready: true }), 46)
  room.receive(host, sendNotice({ players: 4 }), 47)
  const map = arenaSlot('bloomworks')!
  expect(guest.party).toMatchObject({
    mode: escortMode,
    players: 6,
    countdown: 0,
    rules: standardRules(escortMode),
    members: group.map(() => ({ ready: false, vote: map })),
  })
  for (const player of group) room.receive(player, sendNotice({ vote: map, ready: true }), 50)
  room.tick(3051)
  expect(room.game.options).toMatchObject({
    mode: escortMode,
    map,
    players: 6,
    room: host.seat.room,
  })
  expect(room.game.state.players[guest.seat.id]).toMatchObject({ skin: 69, bot: false })
  expect(room.game.state.players.filter((p) => p.bot)).toHaveLength(1)
})

it('protects host picks and ignores ready checks from a superseded setup', () => {
  const games = new Matchmaker()
  const host = new Client()
  const guest = new Client()
  const room = games.join(host, joinRequest(config, 'party'), 1)!
  const request = { ...config, room: host.seat.room }
  games.join(guest, joinRequest(request), 2)
  room.receive(guest, sendNotice({ pin: 1 }), 3)
  room.receive(guest, sendNotice({ players: 5 }), 4)
  expect(host.party).toMatchObject({ pinned: false, players: 2 })
  room.receive(host, sendNotice({ pin: 0 }), 5)
  room.receive(guest, sendNotice({ ready: true, vote: 0, revision: 0 }), 6)
  room.receive(guest, sendNotice({ ready: true, vote: 1, revision: 1 }), 7)
  expect(host.party).toMatchObject({
    pinned: true,
    members: [{ vote: 0 }, { vote: 0, ready: false }],
  })
  room.leave(guest, true, 8)
  room.receive(host, sendNotice({ mode: escortMode }), 9)
  const resumed = new Client()
  games.join(resumed, joinRequest(request, undefined, guest.seat.ticket), 10)
  expect(resumed.party).toMatchObject({
    members: [{ vote: arenaSlot('bloomworks') }, { vote: arenaSlot('bloomworks') }],
  })
  room.receive(host, sendNotice({ mode: 0 }), 11)
  expect(resumed.party).toMatchObject({ pinned: true, map: 0 })
  room.receive(host, sendNotice({ pin: null }), 12)
  room.receive(resumed, sendNotice({ ready: true, vote: 1 }), 13)
  expect(host.party).toMatchObject({
    pinned: false,
    members: [{ vote: 0 }, { vote: 1, ready: true }],
  })
  for (const action of [
    { mode: 99 },
    { pin: -1 },
    { players: 9 },
    { skin: -1 },
    { skin: 2, id: 0 },
  ])
    expect(() => readLobbyAction('!' + JSON.stringify(action))).toThrow()
})

it(
  'keeps exactly one controller through reconnects, delayed closes and stale packets',
  { repeats: 99, shrink: true },
  ({ random }) => {
    const sequence = random.many(
      'events',
      () => random.pick(['disconnect', 'resume', 'old input', 'old close', 'replay ticket']),
      { min: 1, max: 24 },
    )
    const games = new Matchmaker()
    let current = new Client()
    const room = games.join(current, joinRequest(config), 1)!
    const options = { ...config, room: current.seat.room }
    const old: Client[] = []
    let connected = true
    let now = 1
    for (const event of sequence) {
      now++
      if (event === 'disconnect') {
        room.leave(current, true, now)
        connected = false
      } else if (event === 'resume') {
        const next = new Client()
        expect(games.join(next, joinRequest(options, undefined, current.seat.ticket), now)).toBe(
          room,
        )
        expect(next.seat.id).toBe(0)
        old.push(current)
        current = next
        connected = true
      } else {
        for (const stale of old) {
          if (event === 'old close') room.leave(stale, true, now)
          if (event === 'old input') room.receive(stale, '{"fire":true}', now)
          if (event === 'replay ticket') {
            const duplicate = new Client()
            games.join(duplicate, joinRequest(options, undefined, stale.seat.ticket), now)
            expect(duplicate.code).toBe(4004)
          }
        }
      }
      expect(room.game.state.players[0].bot).toBe(!connected)
      expect(room.game.inputs[0].fire).toBe(false)
      if (connected) {
        room.receive(current, '{"forward":1}', now)
        expect(room.game.inputs[0].forward).toBe(1)
      }
    }
  },
)

it(
  'only starts a rematch when both players confirmed the current setup',
  { repeats: 99, shrink: true },
  ({ random }) => {
    const sequence = random.many(
      'events',
      () => random.pick(['resize', 'host', 'guest', 'stale host', 'stale guest']),
      { min: 1, max: 20 },
    )
    const games = new Matchmaker()
    const host = new Client()
    const guest = new Client()
    const room = games.join(host, joinRequest(config), 1)!
    games.join(guest, joinRequest({ ...config, room: host.seat.room }), 2)
    const previous = room.game
    previous.state.time = 0
    room.tick(35)
    let revision = 0
    let now = 40
    const ready = new Set<Client>()
    for (const event of sequence) {
      now++
      if (event === 'resize') {
        revision++
        ready.clear()
        room.receive(host, sendNotice({ players: 2 + (revision % 2) }), now)
      } else {
        const player = event.endsWith('host') ? host : guest
        const stale = event.startsWith('stale')
        if (stale && revision === 0) continue
        if (!stale) ready.add(player)
        room.receive(
          player,
          sendNotice({ ready: true, vote: coast, revision: stale ? revision - 1 : revision }),
          now,
        )
      }
    }
    room.tick(now + 3001)
    expect(room.game !== previous).toBe(ready.size === 2)
  },
)
