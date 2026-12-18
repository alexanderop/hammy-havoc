import { raceRooms } from './raceRooms.ts'
import { WebSocketServer, WebSocket } from 'ws'
import type { IncomingMessage, Server } from 'node:http'
import type { Duplex } from 'node:stream'
import type { Http2SecureServer } from 'node:http2'
import { Matchmaker, type ArenaRoom } from './matchmaker.ts'

function supervise(ws: WebSocket, stale: Set<WebSocket>) {
  let start = performance.now()
  let messages = 0
  ws.on('error', () => ws.terminate())
  ws.on('pong', () => stale.delete(ws))
  ws.on('close', () => stale.delete(ws))
  ws.on('message', () => {
    const now = performance.now()
    if (now - start >= 1000) {
      start = now
      messages = 0
    }
    if (++messages > 100) ws.close(4008, 'Too many messages.')
  })
}

export function attach(
  server: Server | Http2SecureServer,
  matches = new Matchmaker(),
  production = false,
) {
  const races = raceRooms(matches)
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 })
  const stale = new Set<WebSocket>()
  let accepting = true
  const upgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const target = req.url === '/race' ? races : req.url === '/arena' ? wss : undefined
    if (!target) {
      if (production) socket.destroy()
      return
    }
    const { origin, host } = req.headers
    if (
      !accepting ||
      wss.clients.size + races.clients.size >= 1000 ||
      (origin && origin !== 'https://' + host && origin !== 'http://' + host)
    ) {
      socket.destroy()
      return
    }
    target.handleUpgrade(req, socket, head, (ws) => {
      supervise(ws, stale)
      target.emit('connection', ws, req)
    })
  }
  server.on('upgrade', upgrade)
  wss.on('connection', (ws) => {
    let room: ArenaRoom | undefined
    const idle = setTimeout(() => ws.close(4008, 'Join timed out.'), 12_000)
    ws.on('message', (data, binary) => {
      if (ws.readyState !== WebSocket.OPEN) return
      try {
        if (binary || !Buffer.isBuffer(data)) throw new TypeError('Expected JSON')
        const text = data.toString('utf8')
        const now = performance.now()
        if (room) room.receive(ws, text, now)
        else {
          room = matches.join(ws, text, now)
          if (room) clearTimeout(idle)
        }
      } catch {
        ws.close(
          4003,
          room ? 'Invalid game message.' : 'Could not join. Reload the game and try again.',
        )
      }
    })
    ws.on('close', (code) => {
      clearTimeout(idle)
      room?.leave(ws, code === 1006 || code === 1001 || code === 1005, performance.now())
    })
  })
  // Keep the 60 Hz simulation independent of timer jitter. Bound catch-up
  // work so an overloaded process still services connections and heartbeats.
  const interval = 1000 / 30
  let next = performance.now() + interval
  let skipped = 0
  const advance = () => {
    const now = performance.now()
    for (let count = 0; count < 3 && next <= now; count++) {
      matches.tick(now)
      next += interval
    }
    if (next <= now) {
      skipped++
      next = now + interval
    }
    clock = setTimeout(advance, Math.max(1, next - performance.now()))
  }
  let clock = setTimeout(advance, interval)
  const heartbeat = setInterval(() => {
    for (const ws of stale) ws.terminate()
    stale.clear()
    for (const group of [wss, races])
      for (const ws of group.clients) {
        if (ws.readyState !== WebSocket.OPEN) continue
        stale.add(ws)
        ws.ping()
      }
  }, 10_000)
  function shutdown() {
    if (!accepting) return
    accepting = false
    server.off('upgrade', upgrade)
    clearTimeout(clock)
    clearInterval(heartbeat)
    for (const group of [wss, races]) {
      for (const ws of group.clients) ws.close(4010, 'Server restarting. Please create a new room.')
      group.close()
      setTimeout(() => {
        for (const ws of group.clients) ws.terminate()
      }, 1500).unref()
    }
  }
  server.once('close', shutdown)
  return {
    shutdown,
    status: () => ({
      ready: accepting,
      rooms: matches.size,
      arena: wss.clients.size,
      race: races.clients.size,
      skipped,
    }),
  }
}
