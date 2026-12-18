import type { Destination } from './lobby'
import { RoomSocket } from './roomSocket'
import { FrameDecoder } from './net/frames'
import type { Options } from './catalog'
import { joinRequest, parseRoomMessage, type Session, type Play } from './roomProtocol'
import {
  partyMessage,
  sendNotice,
  type LobbyAction,
  type Party,
  type Seat,
  type TeamPing,
} from './party'
import type { Input, Shot, State } from './arena'

type Events = {
  switch: (destination: Destination) => void
  welcome: (session: Session, state: State, resume: boolean) => void
  frame: (state: State, shots: Shot[], ack: number) => void
  lobby: (seat: Seat, party: Party) => void
  ping: (mark: TeamPing) => void
  status: (message: string) => void
  exit: (reason: string) => void
}

export class ArenaConnection {
  private readonly socket: RoomSocket
  private session: Session | undefined
  private round = 0
  private decoder = new FrameDecoder()

  constructor(
    options: Options,
    play: Play | undefined,
    private readonly events: Events,
    ticket?: string,
  ) {
    this.socket = new RoomSocket('arena', {
      initial: { room: options.room, ...(ticket && { ticket }) },
      switch: events.switch,
      join: (seat) => joinRequest({ ...options, room: seat.room }, play, seat.ticket),
      receive: (data) => this.receive(data),
      status: (message) => {
        this.session = undefined
        this.events.status(message)
      },
      exit: (reason) => this.events.exit(reason),
    })
  }
  connect() {
    this.socket.connect()
  }
  private receive(raw: unknown) {
    const seat = this.socket.seat
    if (typeof raw === 'string' && raw.startsWith('!')) {
      const message = partyMessage(raw)
      if (message.kind === 'ping') {
        if (this.session && message.from % 2 === this.session.id % 2) this.events.ping(message)
        return 'streaming'
      }
      if (message.kind === 'seat') {
        this.session = undefined
        this.decoder = new FrameDecoder()
        this.socket.accept(message)
      } else if (seat) this.events.lobby(seat, message)
      return message.kind === 'party' && !message.countdown ? 'idle' : 'streaming'
    }
    const binary = raw instanceof ArrayBuffer
    const ack = binary ? new DataView(raw).getUint32(0, true) : 0
    const data = binary ? this.decoder.decode(new Uint8Array(raw, 4)) : raw
    const msg = parseRoomMessage(data, this.session)
    if (!msg) throw new Error('Rejected room frame')
    if ('options' in msg) {
      this.session = { options: msg.options, id: msg.id, layout: msg.layout }
      const resume = this.round === seat?.round
      this.round = seat?.round ?? 1
      this.events.welcome(this.session, msg.state, resume)
    } else this.events.frame(msg.state, msg.shots, ack)
    return 'streaming'
  }
  get active() {
    return !!this.session && this.socket.active
  }
  send(packet: Input & { seq: number }) {
    if (this.active) this.socket.send(JSON.stringify(packet))
  }
  lobbyAction(action: LobbyAction) {
    this.socket.send(sendNotice(action))
  }
  close() {
    this.socket.close()
  }
}
