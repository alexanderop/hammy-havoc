import { availableName } from './src/names.ts'
import { randomInt } from 'node:crypto'
import { WebSocket, WebSocketServer } from 'ws'
import {
  botEntry,
  controls,
  driver,
  step,
  type Race,
  type Controls,
} from './src/race/simulation.ts'
import { parseAction, parseJoin, type Frame } from './src/race/protocol.ts'
import { eventRace, nextRound, settleCup } from './src/race/grandPrix.ts'

type Room = {
  room: string
  clients: Map<WebSocket, number>
  host: number
  state: Race
  botSkins: number[]
  inputs: Controls[]
  driftPresses: Set<number>
  started: boolean
  closedAt: number
}
function broadcast(room: Room, final = false) {
  const { state, host, started } = room
  for (const [socket, id] of room.clients) {
    if (socket.readyState !== WebSocket.OPEN || (!final && socket.bufferedAmount > 64_000)) continue
    const frame: Frame = { room: room.room, id, host, state, started }
    socket.send(JSON.stringify(frame))
  }
}

export function raceRooms() {
  const rooms = new Map<string, Room>()
  const server = new WebSocketServer({ noServer: true, maxPayload: 512 })
  server.on('connection', (ws) => {
    let room: Room | undefined,
      id = -1
    const idle = setTimeout(() => ws.close(), 12_000)
    ws.on('error', () => ws.terminate())
    ws.on('message', (data) => {
      try {
        const text = Buffer.isBuffer(data) ? data.toString('utf8') : ''
        if (room) {
          const action = parseAction(text)
          if (action === 'next' || action === 'rematch') {
            if (id !== room.host) return
            const next = nextRound(room.state, action === 'rematch')
            if (!next) return
            room.state = next
            room.inputs = next.drivers.map(() => controls())
            room.driftPresses.clear()
            room.closedAt = 0
            broadcast(room)
          } else if (action === 'start') {
            if (room.host === id && !room.started) {
              room.started = true
              broadcast(room)
            }
          } else if ('rename' in action) {
            const drivers = room.state.drivers
            drivers[id].name = availableName(
              action.rename,
              id,
              drivers.filter((p) => p.id !== id).map((p) => p.name),
              ' #',
            )
            if (!room.started || room.state.cup?.awarded) broadcast(room)
          } else if (room.started) {
            if (action.drift && !room.inputs[id].drift) room.driftPresses.add(id)
            action.use ||= room.inputs[id].use
            room.inputs[id] = action
          }
          return
        }
        const { room: requested, event, level, name, skin, car } = parseJoin(text)
        let code = requested
        if (!code) {
          if (rooms.size >= 100) {
            ws.close(4000, 'Race server full.')
            return
          }
          do {
            code = Array.from(
              { length: 5 },
              () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)],
            ).join('')
          } while (rooms.has(code))
          const state = eventRace(event, level, skin)
          rooms.set(code, {
            room: code,
            clients: new Map(),
            host: 0,
            state,
            botSkins: state.drivers.map((p) => p.skin),
            inputs: [],
            driftPresses: new Set(),
            started: false,
            closedAt: 0,
          })
        }
        const target = rooms.get(code)
        if (!target || target.started) {
          ws.close(4001, 'Room not found or race already started.')
          return
        }
        id = target.state.drivers.findIndex((p) => p.bot)
        if (id === -1) {
          ws.close(4002, 'The grid is full.')
          return
        }
        clearTimeout(idle)
        room = target
        const display = availableName(
          name,
          id,
          room.state.drivers.filter((q) => q.id !== id).map((q) => q.name),
          ' #',
        )
        room.state.drivers[id] = driver(id, { name: display, skin, car }, false)
        room.inputs[id] = controls()
        room.clients.set(ws, id)
        broadcast(room)
      } catch {
        ws.close(4003, 'Invalid race message.')
      }
    })
    ws.on('close', () => {
      clearTimeout(idle)
      if (!room) return
      room.clients.delete(ws)
      if (room.clients.size === 0) {
        rooms.delete(room.room)
        return
      }
      if (id === room.host) room.host = Math.min(...room.clients.values())
      const entry = botEntry(id, room.botSkins[id])
      entry.name = availableName(
        entry.name,
        id,
        room.state.drivers.filter((p) => p.id !== id).map((p) => p.name),
        ' #',
      )
      if (room.started)
        Object.assign(room.state.drivers[id], { bot: true, skin: entry.skin, name: entry.name })
      else room.state.drivers[id] = driver(id, entry)
      broadcast(room)
    })
  })
  const timer = setInterval(() => {
    for (const room of rooms.values()) {
      if (!room.started || room.state.cup?.awarded) continue
      // Preserve a hop even if press and release arrive in the same server update.
      const inputs =
        room.driftPresses.size > 0
          ? room.inputs.map((input, id) =>
              room.driftPresses.has(id) ? { ...input, drift: true } : input,
            )
          : room.inputs
      room.driftPresses.clear()
      step(room.state, inputs)
      for (const input of room.inputs) if (input) input.use = false
      step(room.state, room.inputs)
      settleCup(room.state)
      // An intermission has no subsequent snapshot to repair a skipped result.
      broadcast(room, room.state.cup?.awarded)
      if (room.state.cup) continue
      if (!room.closedAt && [...room.clients.values()].every((id) => room.state.drivers[id].finish))
        room.closedAt = room.state.time + 4
      if (room.state.time > 600 || (room.closedAt && room.state.time >= room.closedAt)) {
        for (const ws of room.clients.keys()) ws.close(1000, 'Race ended.')
      }
    }
  }, 1000 / 30)
  server.once('close', () => clearInterval(timer))
  return server
}
