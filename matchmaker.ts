import { switchGame } from './src/lobby.ts'
import { isTeamMode, rostersFor, minPlayers } from './src/matchRules.ts'
import {
  ballot,
  type Group,
  grace,
  LobbySession,
  lobbyTimeout,
  token,
  type Ballot,
} from './lobbySession.ts'
import { availableName } from './src/names.ts'
import { standardRules, sameRules, scoreChoices, type Rules } from './src/customRules.ts'
import { randomInt } from 'node:crypto'
import { WebSocket } from 'ws'
import { Game, input, joinPlayer } from './src/game.ts'
import { dropFlag } from './src/flags.ts'
import { joinHostVehicle, dismount } from './src/vehicles.ts'
import { arenaDefinition, arenas, coast } from './src/maps/registry.ts'
import type { Options } from './src/catalog.ts'
import { FrameEncoder } from './src/net/frames.ts'
import { readLobbyAction, sendNotice, winningMap, type TeamPing } from './src/party.ts'
import { parseClientMessage, readControls, updateFrame, welcomeFrame } from './src/roomProtocol.ts'

export { grace } from './lobbySession.ts'
type Peer = {
  readonly readyState: number
  readonly bufferedAmount: number
  send: (packet: string | Uint8Array) => void
  close: (code: number, message: string) => void
}
type Member = Ballot & {
  id: number
  name: string
  skin: number
  ticket: string
  seq: number
  played: boolean
  lastInput: number
}
type Reserved = { member: Member; expires: number }

export class ArenaRoom {
  readonly clients = new Map<Peer, Member>()
  readonly reserved = new Map<string, Reserved>()
  game: Game
  private round = 1
  private lobbySince = 0
  private mode: number
  private map: number
  private players: number
  private pinned = false
  private revision = 0
  private rules: Rules
  private encoder = new FrameEncoder()
  private keyframe = true
  constructor(
    opts: Options,
    readonly listed: boolean,
    waiting: boolean,
    now: number,
    private readonly lobby = new LobbySession(),
    private readonly switchToRace?: (group: Group) => boolean,
  ) {
    this.rules = opts.rules ?? standardRules(opts.mode)
    this.game = Game.start(opts)
    this.mode = opts.mode
    this.map = opts.map
    this.players = this.game.options.players
    this.game.onPing = this.sendPing
    if (waiting) this.lobbySince = now || 1
  }

  restore(group: Group, now: number) {
    this.pinned = this.lobby.arena.get(this.mode)?.pinned ?? false
    for (const seat of group.members) {
      const member = { ...seat, ...ballot(this.map), seq: 0, lastInput: now, played: false }
      this.reserved.set(member.ticket, { member, expires: now + grace })
    }
    this.lobby.transfer(this.reserved)
  }

  private remember() {
    this.lobby.players = this.players
    this.lobby.arena.set(this.mode, { map: this.map, rules: this.rules, pinned: this.pinned })
  }

  private get minimum() {
    let count = minPlayers
    for (const m of this.clients.values()) count = Math.max(count, m.id + 1)
    for (const { member } of this.reserved.values()) count = Math.max(count, member.id + 1)
    return count
  }

  private changed(now: number, resetVotes = false) {
    this.revision++
    for (const m of this.clients.values()) {
      m.ready = false
      if (resetVotes) m.vote = this.map
    }
    if (resetVotes) for (const { member } of this.reserved.values()) member.vote = this.map
    this.broadcastLobby(now)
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
    if (!this.lobbySince || member.played) socket.send(welcomeFrame(this.game, id))
    this.keyframe = true
  }

  private broadcastLobby(now: number) {
    if (!this.lobbySince) return
    this.lobbySince = now || 1
    const members = Array.from(this.clients.values(), ({ id, name, ready, vote, skin }) => ({
      skin,
      id,
      name,
      ready,
      vote,
    }))
    this.lobby.sync(members, now)
    const { mode, players, map, pinned, minimum, revision } = this
    const message = sendNotice({
      kind: 'party',
      ...this.lobby.status,
      pinned,
      minimum,
      revision,
      ...(!this.listed && { rules: this.rules }),
      history: this.lobby.history,
      locked: this.lobby.locked,
      reserved: this.reserved.size,
      members,
      mode,
      players,
      map,
      countdown: this.lobby.countdown,
    })
    for (const ws of this.clients.keys()) if (ws.readyState === WebSocket.OPEN) ws.send(message)
  }

  private nextRound() {
    const map = winningMap(Array.from(this.clients.values(), (m) => m.vote))
    this.map = map
    this.lobby.clear()
    const { rules: _previous, ...options } = this.game.options
    const custom = !sameRules(this.rules, standardRules(this.mode))
    this.game = Game.start({
      ...options,
      mode: this.mode,
      players: this.players,
      map,
      ...(custom && { rules: this.rules }),
    })
    this.game.onPing = this.sendPing
    this.round++
    this.lobbySince = 0
    this.encoder = new FrameEncoder()
    // Game reserves seat zero for a local player. The original host may have left.
    this.release(0)
    for (const { member } of this.reserved.values()) {
      member.vote = map
      member.played = true
    }
    for (const member of this.clients.values()) {
      const { id, skin, name } = member
      joinPlayer(this.game.state, id, skin, name, this.game.spawns[id])
      this.game.inputs[id].yaw = this.game.state.players[id].yaw
      member.ready = false
      member.vote = map
      member.played = true
      member.seq = 0
    }
    // A larger roster can introduce a bot whose name is already in use.
    for (const player of this.game.state.players) {
      if (player.bot) player.name = this.displayName(player.name, player.id)
    }
    for (const [ws, member] of this.clients) this.welcome(ws, member)
  }

  private release(id: number) {
    const { game } = this
    const { state, blocks } = game
    const p = state.players[id]
    dropFlag(state, p, blocks)
    dismount(p, state, blocks)
    p.bot = true
    p.skin = game.botSkins[id]
    p.name = this.displayName('Bot ' + (id + 1), id)
    game.inputs[id] = input()
  }

  private displayName(preferred: string, id: number) {
    const taken: string[] = []
    const people = this.lobbySince ? this.clients.values() : this.game.state.players
    for (const player of people) if (player.id !== id) taken.push(player.name)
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
      member.seq = 0
      member.lastInput = now
      if (!this.lobbySince) {
        const pilot = state.players[member.id]
        Object.assign(pilot, { bot: false, name: member.name, skin: member.skin })
        game.inputs[member.id] = { ...input(), yaw: pilot.yaw, pitch: pilot.pitch }
      }
      this.clients.set(ws, member)
      if (this.lobby.moving) this.lobby.arrive(this.clients, this.reserved.size)
      else if (this.lobbySince) this.lobby.record(member.name, 'joined')
      this.welcome(ws, member)
      this.broadcastLobby(now)
      return true
    }
    if (this.lobby.locked) {
      ws.close(4005, 'Room locked. Ask the host to unlock it.')
      return false
    }
    if (state.winner !== -1 && this.listed) {
      ws.close(4001, 'Match ended.')
      return false
    }
    const ids = [...this.clients.values()].map((m) => m.id)
    for (const seat of this.reserved.values()) ids.push(seat.member.id)
    const open = Array.from({ length: this.players }, (_, i) => i).filter((i) => !ids.includes(i))
    if (isTeamMode(this.mode)) {
      let balance = 0
      for (const i of ids) balance += i % 2 ? -1 : 1
      const preferred = !gunner && balance > 0 ? 1 : 0
      open.sort((a, b) => Number(b % 2 === preferred) - Number(a % 2 === preferred))
    }
    const id = open[0]
    if (id === undefined) {
      ws.close(4002, 'This room is full.')
      return false
    }
    const name = this.displayName(opts.name, id)
    if (!this.lobbySince) {
      this.release(id)
      joinPlayer(state, id, opts.skin, name, game.spawns[id])
      if (gunner && opts.room) joinHostVehicle(state, id)
      game.inputs[id].yaw = state.players[id].yaw
    }
    const member = {
      id,
      name,
      skin: opts.skin,
      ticket: token(),
      ...ballot(this.map),
      played: !this.lobbySince,
      seq: 0,
      lastInput: now,
    }
    this.clients.set(ws, member)
    if (this.lobbySince) this.lobby.record(member.name, 'joined')
    this.welcome(ws, member)
    this.broadcastLobby(now)
    return true
  }

  leave(ws: Peer, unexpected: boolean, now: number) {
    const member = this.clients.get(ws)
    if (!member) return
    this.clients.delete(ws)
    if (this.lobbySince) this.lobby.record(member.name, 'left')
    if (!this.lobbySince) this.release(member.id)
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
        if (!this.lobbySince) this.game.state.players[m.id].name = name
        this.broadcastLobby(now)
        return
      }
      if (!this.lobbySince) return
      if ('chat' in ballot) {
        if (this.lobby.chat(m, m.name, ballot.chat, now)) this.broadcastLobby(now)
        return
      }
      if ('skin' in ballot) {
        if (m.skin === ballot.skin) return
        m.skin = ballot.skin
        this.broadcastLobby(now)
        return
      }
      if ('vote' in ballot) {
        if (
          (ballot.revision !== undefined && ballot.revision !== this.revision) ||
          (this.pinned && ballot.vote !== this.map) ||
          !arenaDefinition(ballot.vote).modes.includes(this.mode) ||
          (m.ready === ballot.ready && ballot.vote === m.vote)
        )
          return
        m.vote = ballot.vote
        m.ready = ballot.ready
        this.broadcastLobby(now)
        return
      }
      if (this.listed || this.clients.keys().next().value !== ws || this.lobby.moving) return
      if ('mode' in ballot) {
        const mode = ballot.mode
        if (mode === this.mode) return
        this.remember()
        if (mode === 'race') {
          if (this.reserved.size > 0) return
          const members = Array.from(this.clients.values(), ({ id, name, skin, ticket }) => ({
            id,
            name,
            skin,
            ticket,
          }))
          if (this.switchToRace?.({ room: this.game.options.room, members, lobby: this.lobby })) {
            for (const peer of this.clients.keys()) peer.close(switchGame, 'Joining Slipstream')
            this.clients.clear()
          } else {
            this.lobby.switchFull = true
            this.broadcastLobby(now)
          }
          return
        }
        this.lobby.switchFull = false
        const setup = arenaSetup(this.lobby, mode, this.map)
        this.mode = mode
        this.map = setup.map
        this.players = setup.players
        this.rules = setup.rules
        this.pinned = setup.pinned
        this.changed(now, true)
        return
      }
      if ('players' in ballot) {
        if (
          ballot.players < this.minimum ||
          ballot.players === this.players ||
          !rostersFor(this.mode).includes(ballot.players)
        )
          return
        this.players = ballot.players
        this.changed(now)
        return
      }
      if ('pin' in ballot) {
        if (ballot.pin !== null && !arenaDefinition(ballot.pin).modes.includes(this.mode)) return
        if (ballot.pin === (this.pinned ? this.map : null)) return
        this.pinned = ballot.pin !== null
        this.map = ballot.pin ?? this.map
        this.changed(now, true)
        return
      }
      if ('rules' in ballot) {
        if (
          !scoreChoices(this.mode).includes(ballot.rules.target) ||
          sameRules(this.rules, ballot.rules)
        )
          return
        this.rules = ballot.rules
        this.changed(now)
        return
      }
      if ('locked' in ballot) {
        if (this.lobby.locked === ballot.locked) return
        this.lobby.locked = ballot.locked
        this.broadcastLobby(now)
        return
      }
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
      if (now - this.lobbySince > lobbyTimeout) {
        this.close('Lobby timed out.')
        return false
      }
      if (reservedBefore !== this.reserved.size) this.lobby.arrive(this.clients, this.reserved.size)
      const action = this.lobby.tick(now)
      if (action === 'start') this.nextRound()
      else if (reservedBefore !== this.reserved.size || action === 'update')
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

function arenaSetup(lobby: LobbySession, mode: number, preferred = coast) {
  const saved = lobby.arena.get(mode)
  const map =
    saved?.map ??
    (arenaDefinition(preferred).modes.includes(mode)
      ? preferred
      : arenas.findIndex((a) => a.modes.includes(mode)))
  const players = rostersFor(mode).find((n) => n >= lobby.players)!
  return {
    map,
    players,
    rules: saved?.rules ?? standardRules(mode),
    pinned: saved?.pinned ?? false,
  }
}

export class Matchmaker {
  racing?: { has: (code: string) => boolean; accept: (group: Group) => boolean }
  has(code: string) {
    return this.rooms.has(code)
  }
  private toRace = (group: Group) => {
    if (!this.racing?.accept(group)) return false
    this.rooms.delete(group.room)
    return true
  }
  fromRace(group: Group, mode: number, now: number) {
    if (this.rooms.size >= this.capacity || this.has(group.room)) return false
    const { lobby, members, room } = group
    lobby.players = Math.max(lobby.players, ...members.map((m) => m.id + 1))
    const { players, map, rules } = arenaSetup(lobby, mode)
    const { skin, name } = members[0]
    const game = new ArenaRoom(
      { mode, players, map, rules, room, skin, name, online: true, level: 1 },
      false,
      true,
      now,
      lobby,
      this.toRace,
    )
    game.restore(group, now)
    this.rooms.set(room, game)
    return true
  }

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
        } while (this.rooms.has(code) || this.racing?.has(code))
        room = new ArenaRoom(
          { ...options, room: code },
          play === 'quick',
          play === 'party',
          now,
          new LobbySession(),
          this.toRace,
        )
        this.rooms.set(code, room)
      }
    }
    if (!room) {
      if (this.racing?.has(options.room)) ws.close(switchGame, 'Joining Slipstream')
      else ws.close(4001, 'Room not found or match ended.')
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
