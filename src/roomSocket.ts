import { switchGame, type Destination } from './lobby'
import type { Seat } from './party'

type Events = {
  initial: Destination
  switch: (destination: Destination) => void
  join: (seat: Destination) => string
  receive: (data: unknown) => 'streaming' | 'idle'
  status: (message: string) => void
  exit: (reason: string) => void
}

// The ticket stays in this tab. The server replaces it on every successful recovery.
export class RoomSocket {
  private socket: WebSocket | undefined
  private deadline = 0
  private retries = 0
  private timer = 0
  private closed = false
  seat?: Seat

  constructor(
    private readonly path: 'arena' | 'race',
    private readonly events: Events,
  ) {}

  connect() {
    if (this.closed) return
    const ws = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/' + this.path,
    )
    this.socket = ws
    ws.binaryType = 'arraybuffer'
    const timeout = 6000
    let due = performance.now() + timeout
    const check = () => {
      if (this.closed || ws !== this.socket) return
      const remaining = due - performance.now()
      if (remaining > 0) {
        this.timer = window.setTimeout(check, remaining)
        return
      }
      // A stalled connection may never complete its close handshake.
      this.disconnected(ws, 1006, 'Room connection timed out.')
      ws.close()
    }
    this.timer = window.setTimeout(check, timeout)
    ws.addEventListener(
      'open',
      () => {
        if (!this.closed && ws === this.socket)
          ws.send(this.events.join(this.seat ?? this.events.initial))
      },
      { once: true },
    )
    ws.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (this.closed || ws !== this.socket) return
      try {
        if (this.events.receive(event.data) === 'streaming') {
          due = performance.now() + timeout
          if (!this.timer) this.timer = window.setTimeout(check, timeout)
        } else {
          clearTimeout(this.timer)
          this.timer = 0
        }
      } catch (error) {
        console.error('Room connection failed', error)
        this.close()
        this.events.exit('Invalid or incompatible room data. Reload the game.')
      }
    })
    ws.addEventListener('close', (event) => this.disconnected(ws, event.code, event.reason))
  }
  private disconnected(ws: WebSocket, code: number, reason: string) {
    if (this.closed || ws !== this.socket) return
    this.socket = undefined
    clearTimeout(this.timer)
    if (code === switchGame) {
      const { room, ticket } = this.seat ?? this.events.initial
      this.events.switch({ room, ...(ticket && { ticket }) })
      return
    }
    const now = performance.now()
    this.deadline ||= now + 28_000
    if ((this.seat || this.events.initial.ticket) && code < 4000 && now < this.deadline) {
      this.events.status('Reconnecting… Your seat is reserved.')
      const delay = Math.min(3000, 300 * 2 ** this.retries++)
      this.timer = window.setTimeout(() => this.connect(), delay)
      return
    }
    this.events.exit(reason || 'Disconnected from the room server.')
  }
  accept(seat: Seat) {
    this.seat = seat
    this.deadline = this.retries = 0
    this.events.status('')
  }
  get active() {
    return !this.closed && !this.deadline && this.socket?.readyState === WebSocket.OPEN
  }
  send(data: string) {
    if (this.active) this.socket?.send(data)
  }
  close() {
    this.closed = true
    clearTimeout(this.timer)
    this.socket?.close(1000)
  }
}
