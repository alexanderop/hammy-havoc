import type { Matchmaker } from './matchmaker.ts'
import { switchGame, winningMap } from './src/lobby.ts'
import { ballot, grace, LobbySession, lobbyTimeout, token, type Ballot } from './lobbySession.ts'
import { availableName } from './src/names.ts'
import { randomInt } from 'node:crypto'
import { WebSocket, WebSocketServer } from 'ws'
import {
  botEntry,
  controls,
  driver,
  gridSize,
  step,
  type Race,
  type Controls,
} from './src/race/simulation.ts'
import { parseAction, parseJoin, type Frame, type RaceLobby } from './src/race/protocol.ts'
import { eventRace, nextRound, raceEvents, settleCup, goldenPaw } from './src/race/grandPrix.ts'
import { sendNotice } from './src/party.ts'

// A browser can stop sending controls while its socket still answers pings.
export class RaceInputs {
  private held = Array.from({ length: gridSize }, controls)
  private taps = new Map<number, Controls>()
  private expires = new Map<number, number>()

  clear(id: number) {
    this.held[id] = controls()
    this.taps.delete(id)
    this.expires.delete(id)
  }

  receive(id: number, input: Controls, now: number) {
    // Preserve taps even if the release arrives before the next broadcast.
    const pending = this.taps.get(id)
    this.taps.set(id, {
      ...input,
      use: input.use || !!pending?.use,
      drift: input.drift || !!pending?.drift,
    })
    this.held[id] = input.use ? { ...input, use: false } : input
    this.expires.set(id, now + 500)
  }

  advance(state: Race, now: number) {
    for (const [id, until] of this.expires) if (now >= until) this.clear(id)
    step(
      state,
      this.held.map((held, id) => this.taps.get(id) ?? held),
    )
    step(state, this.held)
    this.taps.clear()
  }
}

type Member = Ballot & { id: number; ticket: string }
type Room = {
  room: string
  clients: Map<WebSocket, Member>
  reserved: Map<string, { member: Member; expires: number }>
  lobby: LobbySession
  waitingSince: number
  rematch: boolean
  event: number
  host: number
  state: Race
  botSkins: number[]
  inputs: RaceInputs
}
function broadcastLobby(room: Room) {
  room.waitingSince = Date.now()
  const { lobby, state } = room
  const members = Array.from(room.clients.values(), ({ id, vote, ready }) => {
    const { name, skin, car, character } = state.drivers[id]
    return { id, name, skin, car, character, vote, ready }
  })
  lobby.sync(members, Date.now())
  for (const [socket, { id }] of room.clients) {
    if (socket.readyState !== WebSocket.OPEN) continue
    const party: RaceLobby = {
      kind: 'raceLobby',
      ...lobby.status,
      reserved: room.reserved.size,
      room: room.room,
      id,
      members,
      level: state.level,
      rematch: room.rematch,
      history: lobby.history,
      locked: lobby.locked,
      countdown: lobby.countdown,
    }
    socket.send('!' + JSON.stringify(party))
  }
}

function sendFrame(room: Room, socket: WebSocket, id: number) {
  const frame: Frame = {
    room: room.room,
    id,
    host: room.host,
    state: room.state,
    started: !room.waitingSince,
  }
  socket.send(JSON.stringify(frame))
}

function broadcast(room: Room, final = false) {
  if (room.waitingSince) return broadcastLobby(room)
  for (const [socket, { id }] of room.clients) {
    if (socket.readyState !== WebSocket.OPEN || (!final && socket.bufferedAmount > 64_000)) continue
    sendFrame(room, socket, id)
  }
}

function launch(room: Room) {
  room.event = winningMap(Array.from(room.clients.values(), (member) => member.vote))
  const state = eventRace(
    raceEvents[room.event].id,
    room.state.level,
    room.state.drivers[room.host].skin,
  )
  function place(member: Member, bot: boolean) {
    const { id } = member
    const { name, skin, car, character } = room.state.drivers[id]
    state.drivers[id] = driver(id, { name, skin, car, character }, bot)
    Object.assign(member, ballot(room.event))
  }
  for (const member of room.clients.values()) place(member, false)
  for (const { member } of room.reserved.values()) place(member, true)
  room.botSkins = state.drivers.map((p) => p.skin)
  room.lobby.clear()
  room.waitingSince = 0
  room.state = state
  room.inputs = new RaceInputs()
  broadcast(room, true)
}

function openRematch(room: Room) {
  room.waitingSince = Date.now()
  room.rematch = true
  broadcastLobby(room)
}

function release(room: Room, id: number) {
  const entry = botEntry(id, room.botSkins[id])
  entry.name = availableName(
    entry.name,
    id,
    room.state.drivers.filter((p) => p.id !== id).map((p) => p.name),
    ' #',
  )
  if (!room.waitingSince || room.rematch)
    Object.assign(room.state.drivers[id], {
      bot: true,
      skin: entry.skin,
      character: entry.character,
      name: entry.name,
    })
  else room.state.drivers[id] = driver(id, entry)
}

function welcome(room: Room, ws: WebSocket, member: Member, recovering = false) {
  const { id } = member
  member.ticket = token()
  room.clients.set(ws, member)
  const moving = room.lobby.moving
  room.lobby.arrive(room.clients, room.reserved.size)
  room.host = room.clients.values().next().value!.id
  room.state.drivers[id].bot = false
  room.inputs.clear(id)
  if (room.waitingSince && !moving) room.lobby.record(room.state.drivers[id].name, 'joined')
  ws.send(
    sendNotice({
      kind: 'seat',
      id,
      room: room.room,
      ticket: member.ticket,
      round: (room.state.cup?.round ?? 0) + 1,
    }),
  )
  // A recovering driver may have missed the last standings before voting reopened.
  if (recovering && room.waitingSince && room.rematch) sendFrame(room, ws, id)
  broadcast(room, true)
}

function recover(room: Room, ticket: string) {
  // A retry can reach the server before the original socket's close event.
  for (const [old, member] of room.clients) {
    if (member.ticket !== ticket) continue
    room.clients.delete(old)
    old.close(4004, 'Seat resumed on another connection.')
    room.host = room.clients.values().next().value?.id ?? member.id
    member.ready = false
    return member
  }
  const seat = room.reserved.get(ticket)
  if (!seat || seat.expires <= Date.now()) return
  room.reserved.delete(ticket)
  return seat.member
}

function newRoom(
  room: string,
  event: number,
  level: number,
  skin: number,
  lobby = new LobbySession(true),
): Room {
  const state = eventRace(raceEvents[event].id, level, skin)
  return {
    room,
    clients: new Map(),
    reserved: new Map(),
    host: 0,
    state,
    botSkins: state.drivers.map((p) => p.skin),
    inputs: new RaceInputs(),
    lobby,
    waitingSince: Date.now(),
    rematch: false,
    event,
  }
}

export function raceRooms(matches: Matchmaker) {
  const rooms = new Map<string, Room>()
  matches.racing = {
    has: (code) => rooms.has(code),
    accept({ room: code, lobby, members }) {
      if (rooms.size >= 100 || rooms.has(code)) return false
      const { event, level } = lobby.race
      const room = newRoom(code, event, level, members[0].skin, lobby)
      lobby.transfer(members)
      for (const { id, ticket, name, skin } of members) {
        room.state.drivers[id] = driver(id, { name, skin, car: 'buggy', character: 'ranger' })
        room.reserved.set(ticket, {
          member: { id, ticket, ...ballot(event) },
          expires: Date.now() + grace,
        })
      }
      rooms.set(code, room)
      return true
    },
  }
  const server = new WebSocketServer({ noServer: true, maxPayload: 2048 })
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
          const member = room.clients.get(ws)
          if (!member) return
          if (action === 'next') {
            if (room.waitingSince || id !== room.host) return
            const next = nextRound(room.state)
            if (!next) return
            room.state = next
            room.inputs = new RaceInputs()
            broadcast(room, true)
          } else if ('mode' in action) {
            if (!room.waitingSince || id !== room.host || room.reserved.size > 0) return
            const current = room
            const members = Array.from(current.clients.values(), ({ id, ticket }) => {
              const { name, skin } = current.state.drivers[id]
              return { id, ticket, name, skin }
            })
            current.lobby.race = { event: current.event, level: current.state.level }
            if (
              matches.fromRace(
                { room: current.room, lobby: current.lobby, members },
                action.mode,
                performance.now(),
              )
            ) {
              rooms.delete(current.room)
              for (const peer of current.clients.keys()) peer.close(switchGame, 'Joining arena')
              current.clients.clear()
            } else {
              current.lobby.switchFull = true
              broadcastLobby(current)
            }
          } else if ('car' in action) {
            if (!room.waitingSince) return
            Object.assign(room.state.drivers[id], action)
            broadcastLobby(room)
          } else if ('chat' in action) {
            if (
              room.waitingSince &&
              room.lobby.chat(member, room.state.drivers[id].name, action.chat, Date.now())
            )
              broadcastLobby(room)
          } else if ('locked' in action) {
            if (
              !room.waitingSince ||
              room.lobby.moving ||
              id !== room.host ||
              action.locked === room.lobby.locked
            )
              return
            room.lobby.locked = action.locked
            broadcastLobby(room)
          } else if ('vote' in action) {
            if (
              !room.waitingSince ||
              (member.ready === action.ready && member.vote === action.vote)
            )
              return
            Object.assign(member, action)
            broadcastLobby(room)
          } else if ('rename' in action) {
            const drivers = room.state.drivers
            drivers[id].name = availableName(
              action.rename,
              id,
              drivers.filter((p) => p.id !== id).map((p) => p.name),
              ' #',
            )
            if (room.waitingSince || room.state.cup?.awarded) broadcast(room)
          } else if (!room.waitingSince) {
            room.inputs.receive(id, action, Date.now())
          }
          return
        }
        const {
          room: requested,
          event,
          level,
          name,
          skin,
          character,
          car,
          ticket,
        } = parseJoin(text)
        if (matches.has(requested)) {
          ws.close(switchGame, 'Joining arena')
          return
        }
        if (ticket) {
          const target = rooms.get(requested)
          const seat = target && recover(target, ticket)
          if (!seat || !target) {
            ws.close(4004, 'Your seat has expired.')
            return
          }
          clearTimeout(idle)
          id = seat.id
          room = target
          if (room.lobby.moving) Object.assign(room.state.drivers[id], { car, character })
          welcome(room, ws, seat, true)
          return
        }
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
          } while (rooms.has(code) || matches.has(code))
          rooms.set(
            code,
            newRoom(
              code,
              raceEvents.findIndex((e) => e.id === event),
              level,
              skin,
            ),
          )
        }
        const target = rooms.get(code)
        if (!target || !target.waitingSince) {
          ws.close(4001, 'Room not found or race already started.')
          return
        }
        if (target.lobby.locked) {
          ws.close(4005, 'Room locked. Ask the host to unlock it.')
          return
        }
        const held = new Set(Array.from(target.reserved.values(), (seat) => seat.member.id))
        id = target.state.drivers.findIndex((p) => p.bot && !held.has(p.id))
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
        room.state.drivers[id] = driver(id, { name: display, skin, character, car }, false)
        welcome(room, ws, { id, ticket: '', ...ballot(room.event) })
      } catch {
        ws.close(4003, 'Invalid race message.')
      }
    })
    ws.on('close', (code) => {
      clearTimeout(idle)
      if (!room) return
      const member = room.clients.get(ws)
      if (!member) return
      room.clients.delete(ws)
      const leader = room.clients.values().next().value
      if (leader) room.host = leader.id
      if (room.waitingSince) room.lobby.record(room.state.drivers[id].name, 'left')
      if (code === 1006 || code === 1001 || code === 1005) {
        member.ready = false
        room.reserved.set(member.ticket, { member, expires: Date.now() + grace })
        room.state.drivers[id].bot = true
      } else release(room, id)
      if (room.clients.size === 0 && room.reserved.size === 0) {
        rooms.delete(room.room)
        return
      }
      broadcast(room)
    })
  })
  const timer = setInterval(() => {
    const now = Date.now()
    for (const room of rooms.values()) {
      const before = room.reserved.size
      for (const [ticket, seat] of room.reserved) {
        if (now < seat.expires) continue
        room.reserved.delete(ticket)
        release(room, seat.member.id)
      }
      if (before !== room.reserved.size) room.lobby.arrive(room.clients, room.reserved.size)
      if (room.clients.size === 0) {
        if (room.reserved.size === 0) rooms.delete(room.room)
        continue
      }
      if (room.waitingSince) {
        if (now - room.waitingSince > lobbyTimeout) {
          for (const ws of room.clients.keys()) ws.close(4010, 'Lobby timed out.')
          continue
        }
        const action = room.lobby.tick(now)
        if (action === 'start') launch(room)
        else if (action === 'update' || room.reserved.size !== before) broadcastLobby(room)
        continue
      }
      if (room.state.cup?.awarded) continue
      room.inputs.advance(room.state, now)
      settleCup(room.state)
      const { cup, time, drivers } = room.state
      const ended = cup
        ? cup.awarded && cup.round === goldenPaw.tracks.length - 1
        : time >= 600 || drivers.every((p) => p.bot || p.finish)
      // No following race snapshot can repair a skipped result.
      broadcast(room, ended || cup?.awarded)
      if (ended) openRematch(room)
    }
  }, 1000 / 30)
  server.once('close', () => clearInterval(timer))
  return server
}
