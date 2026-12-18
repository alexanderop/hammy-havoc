import type { Destination } from '../lobby'
import { RoomSocket } from '../roomSocket'
import {
  catalogue,
  parseFrame,
  parseRaceNotice,
  type RaceLobby,
  raceProtocol,
  type Frame,
  type parseAction,
  type parseJoin,
} from './protocol'

type Join = Omit<ReturnType<typeof parseJoin>, 'protocol' | 'catalogue' | 'ticket'>
type Action = ReturnType<typeof parseAction>

export function connectRace(
  join: Join,
  onFrame: (frame: Frame) => void,
  onLobby: (lobby: RaceLobby) => void,
  status: (message: string) => void,
  exit: (reason: string) => void,
  switchGame: (destination: Destination) => void,
  ticket?: string,
) {
  const socket = new RoomSocket('race', {
    initial: { room: join.room, ...(ticket && { ticket }) },
    switch: switchGame,
    join: (seat) =>
      JSON.stringify({
        ...join,
        room: seat.room,
        ticket: seat.ticket,
        catalogue,
        protocol: raceProtocol,
      }),
    receive(data) {
      if (typeof data === 'string' && data.startsWith('!')) {
        const message = parseRaceNotice(data.slice(1))
        if (message.kind === 'seat') socket.accept(message)
        else onLobby(message)
        return message.kind === 'raceLobby' && !message.countdown ? 'idle' : 'streaming'
      }
      const frame = parseFrame(data)
      if (!frame) throw new Error('Rejected race frame')
      onFrame(frame)
      return frame.state.cup?.awarded ? 'idle' : 'streaming'
    },
    status,
    exit,
  })
  socket.connect()
  return {
    get active() {
      return socket.active
    },
    send(action: Action) {
      socket.send(JSON.stringify(action))
    },
    close() {
      socket.close()
    },
  }
}
