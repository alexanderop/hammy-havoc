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
  welcome: (session: Session, state: State, resume: boolean) => void
  frame: (state: State, shots: Shot[], ack: number) => void
  lobby: (seat: Seat, party: Party) => void
  ping: (mark: TeamPing) => void
  status: (message: string) => void
  exit: (reason: string) => void
}

export class ArenaConnection {
  private socket?: WebSocket
  private seat?: Seat
  private session: Session | undefined
  private deadline = 0
  private retries = 0
  private timer = 0
  private closed = false
  private round = 0

  constructor(
    private readonly options: Options,
    private readonly play: Play | undefined,
    private readonly events: Events,
  ) {}

  connect() {
    if (this.closed) return
    const ws = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/arena',
    )
    this.socket = ws
    const decoder = new FrameDecoder()
    ws.binaryType = 'arraybuffer'
    this.timer = window.setTimeout(() => ws.close(), 6000)
    ws.addEventListener(
      'open',
      () => {
        if (this.closed) return
        const config = this.seat ? { ...this.options, room: this.seat.room } : this.options
        ws.send(joinRequest(config, this.play, this.seat?.ticket))
      },
      { once: true },
    )
    ws.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (this.closed || ws !== this.socket) return
      clearTimeout(this.timer)
      try {
        this.receive(event.data, decoder)
      } catch (error) {
        console.error('Arena connection failed', error)
        this.close()
        this.events.exit('Invalid or incompatible arena data. Reload the game.')
      }
    })
    ws.addEventListener('close', (event) => {
      if (this.closed || ws !== this.socket) return
      clearTimeout(this.timer)
      const now = performance.now()
      this.deadline ||= now + 28_000
      if (this.seat && event.code < 4000 && now < this.deadline) {
        this.session = undefined
        this.events.status('Reconnecting… Your seat is reserved.')
        const delay = Math.min(3000, 300 * 2 ** this.retries++)
        this.timer = window.setTimeout(() => this.connect(), delay)
        return
      }
      this.events.exit(event.reason || 'Disconnected from the arena server.')
    })
  }
  private receive(raw: unknown, decoder: FrameDecoder) {
    if (typeof raw === 'string' && raw.startsWith('!')) {
      const message = partyMessage(raw)
      if (message.kind === 'ping') {
        if (this.session && message.from % 2 === this.session.id % 2) this.events.ping(message)
        return
      }
      if (message.kind === 'seat') {
        this.seat = message
        this.session = undefined
        this.deadline = this.retries = 0
        this.events.status('')
      } else if (this.seat) this.events.lobby(this.seat, message)
      return
    }
    const binary = raw instanceof ArrayBuffer
    const ack = binary ? new DataView(raw).getUint32(0, true) : 0
    const data = binary ? decoder.decode(new Uint8Array(raw, 4)) : raw
    const msg = parseRoomMessage(data, this.session)
    if (!msg) throw new Error('Rejected room frame')
    if ('options' in msg) {
      this.session = { options: msg.options, id: msg.id, layout: msg.layout }
      const resume = this.round === this.seat?.round
      this.round = this.seat?.round ?? 1
      this.events.welcome(this.session, msg.state, resume)
    } else this.events.frame(msg.state, msg.shots, ack)
  }
  get active() {
    return !!this.session && this.socket?.readyState === WebSocket.OPEN
  }
  send(packet: Input & { seq: number }) {
    if (this.active) this.socket?.send(JSON.stringify(packet))
  }
  lobbyAction(action: LobbyAction) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(sendNotice(action))
  }
  close() {
    this.closed = true
    clearTimeout(this.timer)
    this.socket?.close(1000)
  }
}
