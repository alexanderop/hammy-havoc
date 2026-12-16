import { raceRooms } from './raceRooms.ts'
import { parseClientMessage, parseInput, welcomeFrame, updateFrame } from './src/roomProtocol.ts'
import { dropFlag } from './src/flags.ts'
import { joinHostVehicle, dismount } from './src/vehicles.ts'
import { WebSocketServer, WebSocket } from 'ws'
import type { IncomingMessage, Server } from 'node:http'
import type { Duplex } from 'node:stream'
import type { Http2SecureServer } from 'node:http2'
import { randomInt } from 'node:crypto'
import { Game, input, joinPlayer } from './src/game.ts'
type Room = { game: Game; clients: Map<WebSocket, number>; finished: number }
export function attach(server: Server | Http2SecureServer) {
  const rooms = new Map<string, Room>()
  const races = raceRooms()
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 })
  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    if (req.url === '/race')
      races.handleUpgrade(req, socket, head, (ws) => races.emit('connection', ws, req))
    else if (req.url === '/arena')
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
  })
  wss.on('connection', (ws) => {
    let room: Room | undefined,
      code = '',
      id = -1
    const idle = setTimeout(() => ws.close(), 12_000)
    ws.on('error', () => ws.terminate())
    ws.on('message', (data) => {
      try {
        const bytes = Array.isArray(data)
          ? Buffer.concat(data)
          : Buffer.isBuffer(data)
            ? data
            : Buffer.from(data)
        const text = bytes.toString('utf8')
        if (room) {
          room.game.inputs[id] = parseInput(text, room.game.inputs[id])
          return
        }
        const { options: opts, gunner } = parseClientMessage(text)
        code = opts.room
        if (!code) {
          if (rooms.size >= 100) {
            ws.close(4000, 'Server busy. Try again later.')
            return
          }
          do {
            code = Array.from(
              { length: 5 },
              () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)],
            ).join('')
          } while (rooms.has(code))
          rooms.set(code, {
            clients: new Map(),
            game: new Game({ ...opts, room: code }),
            finished: 0,
          })
        }
        const target = rooms.get(code)
        if (!target || target.game.state.winner !== -1) {
          ws.close(4001, 'Room not found or match ended.')
          return
        }
        const ids = [...target.clients.values()]
        const open = target.game.state.players.filter((p) => !ids.includes(p.id))
        if (target.game.state.ctf) {
          const balance = ids.reduce((n, i) => n + (i % 2 ? -1 : 1), 0)
          const preferred = gunner ? 0 : balance > 0 ? 1 : 0
          open.sort((a, b) => Number(b.team === preferred) - Number(a.team === preferred))
        }
        id = open[0]?.id ?? -1
        if (id === -1) {
          ws.close(4002, 'This room is full.')
          return
        }
        clearTimeout(idle)
        room = target
        room.clients.set(ws, id)
        const { state } = room.game
        const name = state.players.some((p) => p.id !== id && p.name === opts.name)
          ? opts.name + ' ' + (id + 1)
          : opts.name
        dropFlag(state, state.players[id], room.game.blocks)
        dismount(state.players[id], state, room.game.blocks)
        joinPlayer(state, id, opts.skin, name, room.game.spawns[id])
        if (gunner && opts.room) joinHostVehicle(state, id)
        room.game.inputs[id] = { ...input(), yaw: state.players[id].yaw }
        ws.send(welcomeFrame(room.game, id))
      } catch {
        ws.close(4003, 'Invalid game message.')
      }
    })
    ws.on('close', () => {
      clearTimeout(idle)
      if (!room) return
      room.clients.delete(ws)
      const pilot = room.game.state.players[id]
      dropFlag(room.game.state, pilot, room.game.blocks)
      dismount(pilot, room.game.state, room.game.blocks)
      pilot.bot = true
      pilot.name = 'Bot ' + (id + 1)
      if (room.clients.size === 0) rooms.delete(code)
    })
  })
  const clock = setInterval(() => {
    for (const room of rooms.values()) {
      const { game, clients } = room
      if (game.state.winner !== -1) {
        if (++room.finished === 150) for (const ws of clients.keys()) ws.close()
        continue
      }
      for (let i = 0; i < 2; i++) game.step(1 / 60)
      const frame = updateFrame(game.state, game.shots.splice(0))
      for (const ws of clients.keys())
        if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 64_000) ws.send(frame)
    }
  }, 1000 / 30)
  server.once('close', () => {
    clearInterval(clock)
    wss.close()
    races.close()
  })
}
