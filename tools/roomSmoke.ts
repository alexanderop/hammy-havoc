import { WebSocket } from 'ws'
import { strict as assert } from 'node:assert'
import { FrameDecoder } from '../src/net/frames.ts'
import { joinRequest, parseRoomMessage, type Session } from '../src/roomProtocol.ts'
import { partyMessage, type Seat } from '../src/party.ts'
import { coast } from '../src/catalog.ts'

// Run only against your own server. Creates one private room and releases it.
const site = new URL(process.argv[2] ?? 'http://localhost:3000')
const endpoint = new URL('/arena', site)
endpoint.protocol = site.protocol === 'https:' ? 'wss:' : 'ws:'
const clients = new Set<WebSocket>()
function join(name: string, room = '', ticket?: string) {
  const ws = new WebSocket(endpoint, { origin: site.origin, handshakeTimeout: 8000 })
  clients.add(ws)
  const decoder = new FrameDecoder()
  const config = { name, room, players: 2, map: coast, mode: 0, level: 1, skin: 0, online: true }
  return new Promise<{ ws: WebSocket; seat: Seat }>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error('Timed out waiting for acknowledged movement')),
      12_000,
    )
    let session: Session | undefined
    let seat: Seat | undefined
    let frames = 0
    ws.once('open', () => ws.send(joinRequest(config, undefined, ticket)))
    ws.once('error', reject)
    ws.once('close', (code) => {
      clearTimeout(timeout)
      clients.delete(ws)
      reject(new Error('Room closed with ' + code))
    })
    ws.on('message', (data, binary) => {
      try {
        assert.ok(Buffer.isBuffer(data))
        if (!binary) {
          const text = data.toString('utf8')
          if (text.startsWith('!')) {
            const message = partyMessage(text)
            assert.ok(message.kind === 'seat')
            seat = message
            return
          }
          const welcome = parseRoomMessage(text)
          assert.ok(welcome && 'options' in welcome && seat)
          session = welcome
          assert.equal(seat.id, session.id)
          assert.equal(seat.room, session.options.room)
          assert.equal(welcome.state.players[session.id].name, name)
          ws.send(JSON.stringify({ seq: 1, forward: 1 }))
          return
        }
        assert.ok(session && seat)
        const update = parseRoomMessage(decoder.decode(data.subarray(4)), session)
        assert.ok(update)
        if (data.readUInt32LE(0) !== 1 || ++frames < 12) return
        clearTimeout(timeout)
        resolve({ ws, seat })
      } catch (error) {
        reject(error)
      }
    })
  })
}
try {
  const health = await fetch(new URL('/health', site))
  assert.equal(health.status, 200)
  assert.deepEqual(await health.json(), { ready: true })
  const host = await join('Host')
  const guest = await join('Friend', host.seat.room)
  assert.notEqual(guest.seat.id, host.seat.id)
  guest.ws.terminate()
  const resumed = await join('Friend', host.seat.room, guest.seat.ticket)
  assert.equal(guest.seat.id, resumed.seat.id)
  assert.notEqual(guest.seat.ticket, resumed.seat.ticket)
  assert.equal(host.ws.readyState, WebSocket.OPEN)
  console.log(
    site.origin,
    'passed health, two-player join, binary updates, input acknowledgement and seat recovery',
  )
} finally {
  for (const client of clients) client.close(1000)
}
