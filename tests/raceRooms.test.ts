import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'
import { Matchmaker } from '../matchmaker'
import { raceRooms } from '../raceRooms'
import { goldenPaw } from '../src/race/grandPrix'
import {
  catalogue,
  parseFrame,
  parseRaceNotice,
  raceProtocol,
  type RaceLobby,
} from '../src/race/protocol'
import type { Seat } from '../src/party'

// oxlint-disable-next-line unicorn/prefer-event-target -- The Node ws server registers on() handlers with positional arguments.
class Racer extends EventEmitter {
  readyState = 1
  bufferedAmount = 65_000
  seat!: Seat
  lobby?: RaceLobby
  last = ''

  constructor(server: ReturnType<typeof raceRooms>, name: string, room = '', ticket?: string) {
    super()
    server.emit('connection', this)
    this.act({
      name,
      room,
      ticket,
      protocol: raceProtocol,
      catalogue,
      level: 1,
      skin: 0,
      car: 'buggy',
      character: 'ranger',
      event: goldenPaw.id,
    })
  }

  act(action: unknown) {
    this.emit('message', Buffer.from(JSON.stringify(action)))
  }

  send(text: string) {
    if (!text.startsWith('!')) {
      this.last = text
      return
    }
    const message = parseRaceNotice(text.slice(1))
    if (message.kind === 'seat') this.seat = message
    else this.lobby = message
  }

  get frame() {
    const frame = parseFrame(this.last)
    if (!frame) throw new Error('Missing race frame')
    return frame
  }

  close(code: number) {
    this.readyState = 3
    this.emit('close', code)
  }
}

// Races a whole cup. That takes seconds of real work, and far more on a small CI machine.
it(
  'delivers host changes between rounds and preserves the podium across rematch joins',
  { timeout: 30_000 },
  () => {
    vi.useFakeTimers({ now: 1000 })
    const server = raceRooms(new Matchmaker())
    try {
      const host = new Racer(server, 'Alex')
      const { room } = host.seat
      const bea = new Racer(server, 'Bea', room)
      const cam = new Racer(server, 'Cam', room)
      for (const racer of [host, bea, cam]) racer.act({ vote: 0, ready: true })
      // Idle racers hit the ten minute cap. Keep sockets backed up to skip routine frames.
      vi.advanceTimersByTime(610_000)
      const first = bea.frame
      expect(first.state.cup).toMatchObject({ round: 0, awarded: true })
      host.close(1000)
      expect(bea.frame.host).toBe(bea.seat.id)
      expect(bea.frame.state).toEqual(first.state)
      cam.act('next')
      expect(bea.frame.state.cup?.round).toBe(0)
      for (let round = 1; round < 4; round++) {
        bea.act('next')
        expect(bea.frame.state.cup).toMatchObject({ round, awarded: false })
        vi.advanceTimersByTime(585_000)
        if (round === 3) cam.close(1006)
        vi.advanceTimersByTime(25_000)
        expect(bea.frame.state.cup?.awarded).toBe(true)
      }
      const podium = bea.frame.state
      expect(podium.drivers[0].finish?.by).toBe('bot')
      const newcomer = new Racer(server, 'Drew', room)
      expect(newcomer.seat.id).toBe(host.seat.id)
      newcomer.close(1006)
      const returning = new Racer(server, 'Drew', room, newcomer.seat.ticket)
      expect(returning.last).toBe('')
      const resumed = new Racer(server, 'Cam', room, cam.seat.ticket)
      expect(resumed.frame.started).toBe(false)
      expect(resumed.frame.state).toEqual(podium)
      expect(resumed.lobby?.members.map((m) => m.name)).toEqual(['Bea', 'Drew', 'Cam'])
      for (const racer of [bea, returning, resumed]) racer.act({ vote: 0, ready: true })
      vi.advanceTimersByTime(3100)
      expect(resumed.frame.state.cup).toMatchObject({ round: 0, awarded: false })
      expect(resumed.frame.state.drivers[0].name).toBe('Drew')
    } finally {
      server.close()
      vi.useRealTimers()
    }
  },
)

it('keeps player names unique when an open slot becomes a bot at launch', () => {
  vi.useFakeTimers({ now: 1000 })
  const server = raceRooms(new Matchmaker())
  try {
    const host = new Racer(server, 'Alex')
    const guest = new Racer(server, 'Bea', host.seat.room)
    host.act({ rename: 'Orbit' })
    guest.close(1000)
    host.act({ vote: 0, ready: true })
    vi.advanceTimersByTime(3100)
    const names = host.frame.state.drivers.map((p) => p.name)
    expect(names[0]).toBe('Orbit')
    expect(new Set(names).size).toBe(names.length)
  } finally {
    server.close()
    vi.useRealTimers()
  }
})
