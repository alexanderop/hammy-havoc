import {
  catalogue,
  parseFrame,
  raceProtocol,
  type Frame,
  type parseAction,
  type parseJoin,
} from './protocol'

type Join = Omit<ReturnType<typeof parseJoin>, 'protocol' | 'catalogue'>
type Action = ReturnType<typeof parseAction>

export function connectRace(
  join: Join,
  onFrame: (frame: Frame) => void,
  onDisconnect: (reason: string) => void,
) {
  const socket = new WebSocket(
    (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/race',
  )
  const listeners = new AbortController()
  const { signal } = listeners
  socket.addEventListener(
    'open',
    () => socket.send(JSON.stringify({ ...join, catalogue, protocol: raceProtocol })),
    { signal },
  )
  socket.addEventListener(
    'message',
    (event: MessageEvent<unknown>) => {
      const frame = parseFrame(event.data)
      if (frame) onFrame(frame)
      else socket.close()
    },
    { signal },
  )
  socket.addEventListener('close', (event) => onDisconnect(event.reason), { signal })

  return {
    get active() {
      return socket.readyState === WebSocket.OPEN
    },
    send(action: Action) {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(action))
    },
    close() {
      // A late close from a previous room must not send a new race back to the garage.
      listeners.abort()
      socket.close()
    },
  }
}
