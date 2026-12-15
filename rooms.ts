import { dropFlag } from './src/flags.ts'
import { joinHostVehicle, dismount } from './src/vehicles.ts'
import { WebSocketServer, WebSocket } from 'ws'
import type { Server } from 'node:http'
import { randomInt } from 'node:crypto'
import { Game, input, joinPlayer, clamp } from './src/game.ts'
import { playerCount } from './src/roster.ts'
import { actions } from './src/equipment.ts'
import { maps, modes, lookCount, type Options } from './src/catalog.ts'
type Room = { game: Game; clients: Map<WebSocket, number>; finished: number }
function readOptions(raw: Partial<Options>): Options {
  const choice = (v: unknown, n: number) =>
    typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n ? v : 0
  return {
    name: typeof raw.name === 'string' ? raw.name.trim().slice(0, 14) || 'Hammy' : 'Hammy',
    players: playerCount(raw.players),
    map: choice(raw.map, maps.length),
    level: 1,
    skin: choice(raw.skin, lookCount),
    mode: choice(raw.mode, modes.length),
    online: true,
    room: typeof raw.room === 'string' ? raw.room.slice(0, 5) : '',
  }
}
function readInput(raw: Record<string, unknown>, previous: ReturnType<typeof input>) {
  const axis = (v: unknown, n = 1) =>
    typeof v === 'number' && Number.isFinite(v) ? clamp(v, -n, n) : 0
  const next = {
    ...input(),
    first: raw.first === true,
    zoom: raw.zoom === true,
    yaw: axis(raw.yaw, 1e6),
    pitch: axis(raw.pitch, 1.35),
    forward: axis(raw.forward),
    right: axis(raw.right),
    fire: raw.fire === true,
    fly: raw.fly === true,
    descend: raw.descend === true,
    dash: raw.dash === true,
  }
  for (const key of actions) next[key] = raw[key] === true || previous[key]
  return next
}
export function attach(server: Server) {
  const rooms = new Map<string, Room>()
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 })
  server.on('upgrade', (req, socket, head) => {
    if (req.url === '/arena')
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
  })
  wss.on('connection', (ws) => {
    let room: Room | undefined,
      code = '',
      id = -1
    const idle = setTimeout(() => ws.close(), 12000)
    ws.on('error', () => ws.terminate())
    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString())
        if (room) {
          room.game.inputs[id] = readInput(msg, room.game.inputs[id])
          return
        }
        const opts = readOptions(msg)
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
          const preferred = msg.gunner === true ? 0 : balance > 0 ? 1 : 0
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
        const { state, options } = room.game
        const name = state.players.some((p) => p.id !== id && p.name === opts.name)
          ? opts.name + ' ' + (id + 1)
          : opts.name
        dropFlag(state, state.players[id], room.game.blocks)
        dismount(state.players[id], state, room.game.blocks)
        joinPlayer(state, id, opts.skin, name)
        if (msg.gunner === true && opts.room) joinHostVehicle(state, id)
        room.game.inputs[id] = { ...input(), yaw: state.players[id].yaw }
        ws.send(JSON.stringify({ options, id, state }))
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
      if (!room.clients.size) rooms.delete(code)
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
      const frame = JSON.stringify({ state: game.state, shots: game.shots.splice(0) })
      for (const ws of clients.keys())
        if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 64000) ws.send(frame)
    }
  }, 1000 / 30)
  server.once('close', () => {
    clearInterval(clock)
    wss.close()
  })
}
