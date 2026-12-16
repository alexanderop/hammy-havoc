import { availableName } from './src/names.ts'
import { standardRules, sameRules, scoreChoices, type Rules } from './src/customRules.ts'
import { randomBytes, randomInt } from 'node:crypto'
import { WebSocket } from 'ws'
import { Game, input, joinPlayer } from './src/game.ts'
import { dropFlag } from './src/flags.ts'
import { joinHostVehicle, dismount } from './src/vehicles.ts'
import { arenaDefinition } from './src/maps/registry.ts'
import type { Options } from './src/catalog.ts'
import { FrameEncoder } from './src/net/frames.ts'
import {
  historyLimit,
  readLobbyAction,
  sendNotice,
  winningMap,
  type Party,
  type TeamPing,
} from './src/party.ts'
import { parseClientMessage, readControls, updateFrame, welcomeFrame } from './src/roomProtocol.ts'

export const grace = 30_000
type Peer = {
  readonly readyState: number
  readonly bufferedAmount: number
  send: (packet: string | Uint8Array) => void
  close: (code: number, message: string) => void
}
type Member = {
  id: number
  name: string
  skin: number
  ticket: string
  ready: boolean
  vote: number
  seq: number
  lastInput: number
  chatTimes: number[]
}
type Reserved = { member: Member; expires: number }
const token = () => randomBytes(24).toString('hex')

function release(game: Game, id: number) {
  const { state, blocks } = game
  const p = state.players[id]
  dropFlag(state, p, blocks)
  dismount(p, state, blocks)
  p.bot = true
  p.skin = game.botSkins[id]
  p.name = 'Bot ' + (id + 1)
  game.inputs[id] = input()
}

export class ArenaRoom {
  readonly clients = new Map<Peer, Member>()
  readonly reserved = new Map<string, Reserved>()
  game: Game
  private round = 1
  private lobbySince = 0
  private locked = false
  private rules: Rules
  private history: Party['history'] = []
  private eventIndex = 0
  private countdown = 0
  private startAt = 0
  private encoder = new FrameEncoder()
  private keyframe = true
  constructor(
    opts: Options,
    readonly listed: boolean,
    waiting: boolean,
    now: number,
  ) {
    this.rules = opts.rules ?? standardRules(opts.mode)
    this.game = new Game(opts)
    this.game.onPing = this.sendPing
    if (waiting) this.lobbySince = now || 1
  }

  // The shared delta stream goes to everyone. Keep private team calls out of it.
  private sendPing = (mark: TeamPing) => {
    const text = sendNotice(mark)
    for (const [ws, m] of this.clients)
      if (
        m.id % 2 === mark.from % 2 &&
        ws.readyState === WebSocket.OPEN &&
        ws.bufferedAmount < 64_000
      )
        ws.send(text)
  }

  matches(opts: Options) {
    const { options, state } = this.game
    return (
      this.listed &&
      !this.lobbySince &&
      state.time > 30 &&
      this.clients.size > 0 &&
      options.mode === opts.mode &&
      options.map === opts.map &&
      options.players === opts.players &&
      this.clients.size + this.reserved.size < state.players.length
    )
  }

  private welcome(socket: Peer, member: Member) {
    const { id, ticket } = member
    socket.send(
      sendNotice({ kind: 'seat', ticket, room: this.game.options.room, id, round: this.round }),
    )
    if (!this.lobbySince || this.game.state.winner !== -1) socket.send(welcomeFrame(this.game, id))
    this.keyframe = true
  }

  private record(member: Member, kind: 'joined' | 'left' | 'chat', text?: string) {
    if (!this.lobbySince) return
    this.history.push({ index: ++this.eventIndex, name: member.name, kind, text })
    if (this.history.length > historyLimit) this.history.shift()
  }

  private broadcastLobby(now: number) {
    if (!this.lobbySince) return
    const members = Array.from(this.clients.values(), ({ id, name, ready, vote, skin }) => ({
      skin,
      id,
      name,
      ready,
      vote,
    }))
    if (members.length > 0 && members.every((m) => m.ready)) this.startAt ||= now + 3000
    else this.startAt = 0
    // Fractional monotonic timestamps can round a 3 s interval up to 3.0000000000000004.
    this.countdown = Math.min(3, Math.max(0, Math.ceil((this.startAt - now) / 1000)))
    const { mode, players, map } = this.game.options
    const message = sendNotice({
      kind: 'party',
      ...(!this.listed && { rules: this.rules }),
      history: this.history,
      locked: this.locked,
      reserved: this.reserved.size,
      members,
      mode,
      players,
      map,
      countdown: this.countdown,
    })
    for (const ws of this.clients.keys()) if (ws.readyState === WebSocket.OPEN) ws.send(message)
  }

  private nextRound() {
    const map = winningMap(Array.from(this.clients.values(), (m) => m.vote))
    this.history = []
    const { rules: _previous, ...options } = this.game.options
    const custom = !sameRules(this.rules, standardRules(options.mode))
    this.game = new Game({ ...options, map, ...(custom && { rules: this.rules }) })
    this.game.onPing = this.sendPing
    this.round++
    this.lobbySince = this.startAt = this.countdown = 0
    this.encoder = new FrameEncoder()
    // Game reserves seat zero for a local player. The original host may have left.
    release(this.game, 0)
    for (const member of this.clients.values()) {
      const { id, skin, name } = member
      joinPlayer(this.game.state, id, skin, name, this.game.spawns[id])
      this.game.inputs[id].yaw = this.game.state.players[id].yaw
      member.ready = false
      member.vote = map
      member.seq = 0
    }
    for (const [ws, member] of this.clients) this.welcome(ws, member)
  }

  private displayName(preferred: string, id: number) {
    const taken = this.game.state.players.filter((p) => p.id !== id).map((p) => p.name)
    for (const { member } of this.reserved.values()) taken.push(member.name)
    return availableName(preferred, id, taken)
  }

  join(ws: Peer, request: ReturnType<typeof parseClientMessage>, now: number) {
    const { options: opts, gunner, ticket } = request
    const { game } = this
    const { state } = game
    if (ticket) {
      // A reconnect can arrive before TCP reports the previous connection lost.
      for (const [old, member] of this.clients) {
        if (member.ticket !== ticket) continue
        this.leave(old, true, now)
        old.close(4004, 'Your seat was resumed on another connection.')
        break
      }
      const seat = this.reserved.get(ticket)
      if (!seat || seat.expires <= now) {
        ws.close(4004, 'Your seat has expired.')
        return false
      }
      this.reserved.delete(ticket)
      const member = seat.member
      member.ticket = token()
      member.vote = game.options.map
      member.seq = 0
      member.lastInput = now
      const pilot = state.players[member.id]
      Object.assign(pilot, { bot: false, name: member.name, skin: member.skin })
      game.inputs[member.id] = { ...input(), yaw: pilot.yaw, pitch: pilot.pitch }
      this.clients.set(ws, member)
      this.record(member, 'joined')
      this.welcome(ws, member)
      this.broadcastLobby(now)
      return true
    }
    if (this.locked) {
      ws.close(4005, 'Room locked. Ask the host to unlock it.')
      return false
    }
    if (state.winner !== -1) {
      ws.close(4001, 'Match ended.')
      return false
    }
    const ids = [...this.clients.values()].map((m) => m.id)
    for (const seat of this.reserved.values()) ids.push(seat.member.id)
    const open = state.players.filter((p) => !ids.includes(p.id))
    if (state.ctf || state.teamScores || state.escort) {
      let balance = 0
      for (const i of ids) balance += i % 2 ? -1 : 1
      const preferred = !gunner && balance > 0 ? 1 : 0
      open.sort((a, b) => Number(b.team === preferred) - Number(a.team === preferred))
    }
    const id = open[0]?.id
    if (id === undefined) {
      ws.close(4002, 'This room is full.')
      return false
    }
    const name = this.displayName(opts.name, id)
    release(game, id)
    joinPlayer(state, id, opts.skin, name, game.spawns[id])
    if (gunner && opts.room) joinHostVehicle(state, id)
    game.inputs[id].yaw = state.players[id].yaw
    const member = {
      id,
      name,
      skin: opts.skin,
      ticket: token(),
      ready: false,
      vote: game.options.map,
      seq: 0,
      lastInput: now,
      chatTimes: [],
    }
    this.clients.set(ws, member)
    this.record(member, 'joined')
    this.welcome(ws, member)
    this.broadcastLobby(now)
    return true
  }

  leave(ws: Peer, unexpected: boolean, now: number) {
    const member = this.clients.get(ws)
    if (!member) return
    this.clients.delete(ws)
    this.record(member, 'left')
    release(this.game, member.id)
    member.ready = false
    if (unexpected) this.reserved.set(member.ticket, { member, expires: now + grace })
    this.broadcastLobby(now)
  }

  receive(ws: Peer, text: string, now: number) {
    const m = this.clients.get(ws)
    if (!m) return
    if (text.startsWith('!')) {
      const ballot = readLobbyAction(text)
      if ('rename' in ballot) {
        const name = this.displayName(ballot.rename, m.id)
        if (m.name === name) return
        m.name = name
        this.game.state.players[m.id].name = name
        this.broadcastLobby(now)
        return
      }
      if (!this.lobbySince) return
      if ('chat' in ballot) {
        m.chatTimes = m.chatTimes.filter((time) => now - time < 3000)
        if (m.chatTimes.length >= 4) return
        m.chatTimes.push(now)
        this.record(m, 'chat', ballot.chat)
        this.broadcastLobby(now)
        return
      }
      if ('rules' in ballot) {
        if (
          this.listed ||
          this.clients.keys().next().value !== ws ||
          !scoreChoices(this.game.options.mode).includes(ballot.rules.target) ||
          sameRules(this.rules, ballot.rules)
        )
          return
        this.rules = ballot.rules
        for (const member of this.clients.values()) member.ready = false
        this.broadcastLobby(now)
        return
      }
      if ('locked' in ballot) {
        if (this.listed || this.clients.keys().next().value !== ws || this.locked === ballot.locked)
          return
        this.locked = ballot.locked
        this.broadcastLobby(now)
        return
      }
      if (!arenaDefinition(ballot.vote).modes.includes(this.game.options.mode))
        throw new Error('Unsupported map')
      if (m.ready === ballot.ready && ballot.vote === m.vote) return
      Object.assign(m, ballot)
      this.broadcastLobby(now)
      return
    }
    if (this.lobbySince) return
    const { seq, next } = readControls(text, this.game.inputs[m.id])
    if (seq && seq <= m.seq) return
    m.seq = seq
    m.lastInput = now
    this.game.inputs[m.id] = next
  }

  tick(now: number) {
    const reservedBefore = this.reserved.size
    for (const [key, seat] of this.reserved) if (now >= seat.expires) this.reserved.delete(key)
    if (this.clients.size === 0) return this.reserved.size > 0
    if (this.lobbySince) {
      if (now - this.lobbySince > 600_000) {
        this.close('Lobby timed out.')
        return false
      }
      if (this.startAt && now >= this.startAt) this.nextRound()
      else if (
        reservedBefore !== this.reserved.size ||
        (this.startAt && this.countdown !== Math.ceil((this.startAt - now) / 1000))
      )
        this.broadcastLobby(now)
      return true
    }
    const { game } = this
    for (const m of this.clients.values()) {
      if (now - m.lastInput > 500) {
        const { yaw, pitch } = game.inputs[m.id]
        game.inputs[m.id] = { ...input(), yaw, pitch }
        m.lastInput = now
      }
    }
    game.step(1 / 60)
    game.step(1 / 60)
    const ended = game.state.winner !== -1
    const data = this.encoder.encode(
      updateFrame(game.state, game.shots.splice(0)),
      this.keyframe || ended,
    )
    this.keyframe = false
    for (const [ws, m] of this.clients) {
      if (ws.readyState !== WebSocket.OPEN) continue
      if (ws.bufferedAmount > 64_000 && !ended) {
        this.keyframe = true
        continue
      }
      const packet = Buffer.allocUnsafe(data.length + 4)
      packet.writeUInt32LE(m.seq)
      packet.set(data, 4)
      ws.send(packet)
    }
    if (ended) {
      this.lobbySince = now || 1
      this.broadcastLobby(now)
    }
    return true
  }

  close(reason: string) {
    for (const ws of this.clients.keys()) ws.close(4010, reason)
  }
}

export class Matchmaker {
  private rooms = new Map<string, ArenaRoom>()
  constructor(private readonly capacity = 40) {}
  get size() {
    return this.rooms.size
  }
  join(ws: Peer, text: string, now: number) {
    const request = parseClientMessage(text)
    const { options, play, ticket } = request
    let room = this.rooms.get(options.room)
    if (!options.room && !ticket) {
      if (play === 'quick') room = [...this.rooms.values()].find((r) => r.matches(options))
      if (!room) {
        if (this.rooms.size >= this.capacity) {
          ws.close(4000, 'Server busy. Try again later.')
          return
        }
        let code: string
        do {
          code = Array.from(
            { length: 5 },
            () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)],
          ).join('')
        } while (this.rooms.has(code))
        room = new ArenaRoom({ ...options, room: code }, play === 'quick', play === 'party', now)
        this.rooms.set(code, room)
      }
    }
    if (!room) {
      ws.close(4001, 'Room not found or match ended.')
      return
    }
    return room.join(ws, request, now) ? room : undefined
  }
  tick(now: number) {
    for (const [code, room] of this.rooms) {
      try {
        if (!room.tick(now)) this.rooms.delete(code)
      } catch (error) {
        console.error('Room stopped', error)
        room.close('This match could not continue.')
        this.rooms.delete(code)
      }
    }
  }
}
