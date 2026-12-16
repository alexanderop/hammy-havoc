import { describe, expect, it } from 'vitest'
import { Matchmaker, grace } from '../matchmaker'
import { joinRequest, parseRoomMessage } from '../src/roomProtocol'
import { FrameDecoder } from '../src/net/frames'
import { partyMessage, sendNotice } from '../src/party'
import { coast } from '../src/catalog'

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
  get party() {
    return partyMessage(this.messages.at(-1)!)
  }
}
describe('arena room lifecycle', () => {
  it('reserves an interrupted seat, rotates its token and expires abandoned games', () => {
    const games = new Matchmaker()
    const host = new Client()
    const room = games.join(host, joinRequest(config), 1)!
    const { ticket, room: code } = host.seat
    const opts = { ...config, room: code }
    room.game.state.players[0].kos = 3
    room.leave(host, true, 2)
    const other = new Client()
    games.join(other, joinRequest(opts), 3)
    expect(other.seat.id).toBe(1)
    const resumed = new Client()
    const request = joinRequest(opts, undefined, ticket)
    expect(games.join(resumed, request, 4)).toBe(room)
    expect(resumed.seat.ticket).not.toBe(ticket)
    expect(room.game.state.players[0]).toMatchObject({ name: 'Taylor', bot: false, kos: 3 })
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

  it('acknowledges consumed input and recovers after skipped packets', () => {
    const host = new Client()
    const arena = new Matchmaker().join(host, joinRequest(config), 1)!
    const welcome = parseRoomMessage(host.messages[1])
    if (!welcome || !('options' in welcome)) throw new Error('No welcome')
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
    expect(parseRoomMessage(recovered, welcome)?.state).toEqual(arena.game.state)
  })
})
