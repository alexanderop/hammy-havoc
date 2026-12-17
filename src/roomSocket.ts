import type { Seat } from './party'

type Events = {
  join: (seat: Seat | undefined) => string
  receive: (data: unknown) => void
  status: (message: string) => void
  exit: (reason: string) => void
}

// The ticket stays in this tab. The server replaces it on every successful recovery.
export class RoomSocket {
  private socket?: WebSocket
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
    this.timer = window.setTimeout(() => ws.close(), 6000)
    ws.addEventListener(
      'open',
      () => {
        if (!this.closed && ws === this.socket) ws.send(this.events.join(this.seat))
      },
      { once: true },
    )
    ws.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (this.closed || ws !== this.socket) return
      clearTimeout(this.timer)
      try {
        this.events.receive(event.data)
      } catch (error) {
        console.error('Room connection failed', error)
        this.close()
        this.events.exit('Invalid or incompatible room data. Reload the game.')
      }
    })
    ws.addEventListener('close', (event) => {
      if (this.closed || ws !== this.socket) return
      clearTimeout(this.timer)
      const now = performance.now()
      this.deadline ||= now + 28_000
      if (this.seat && event.code < 4000 && now < this.deadline) {
        this.events.status('Reconnecting… Your seat is reserved.')
        const delay = Math.min(3000, 300 * 2 ** this.retries++)
        this.timer = window.setTimeout(() => this.connect(), delay)
        return
      }
      this.events.exit(event.reason || 'Disconnected from the room server.')
    })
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
