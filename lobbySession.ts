import { defaultPlayers } from './src/matchRules.ts'
import type { Rules } from './src/customRules.ts'
import { randomBytes } from 'node:crypto'
import { historyLimit, type ChatHistory } from './src/lobby.ts'

export type Ballot = { ready: boolean; vote: number; chatTimes: number[] }

export function ballot(vote: number): Ballot {
  return { vote, ready: false, chatTimes: [] }
}

export const token = () => randomBytes(24).toString('hex')
export const grace = 30_000
export const lobbyTimeout = 600_000

export type Traveler = { id: number; ticket: string; name: string; skin: number }
export type Group = { room: string; lobby: LobbySession; members: Traveler[] }

export class LobbySession {
  constructor(readonly raceInvite = false) {}
  switchFull = false
  get status() {
    return { moving: this.moving, raceInvite: this.raceInvite, switchFull: this.switchFull }
  }
  arena = new Map<number, { map: number; rules: Rules; pinned: boolean }>()
  players = defaultPlayers
  race = { event: 1, level: 1 }

  // A reconnect keeps its member object. Seats can be reused and tickets rotate.
  private order: Ballot[] = []
  transfer(reserved: ReadonlyMap<string, { member: Ballot }>) {
    this.switchFull = false
    this.order = Array.from(reserved.values(), (seat) => seat.member)
    this.startAt = this.countdown = 0
  }
  arrive<S, M extends Ballot>(clients: Map<S, M>, reserved: number) {
    if (this.order.length === 0) return
    const rank = (m: M) => {
      const i = this.order.indexOf(m)
      return i === -1 ? this.order.length : i
    }
    const sorted = [...clients].sort((a, b) => rank(a[1]) - rank(b[1]))
    clients.clear()
    for (const [ws, m] of sorted) clients.set(ws, m)
    if (!reserved) this.order = []
  }
  get moving() {
    return this.order.length > 0
  }
  locked = false
  history: ChatHistory = []
  private index = 0
  private startAt = 0
  countdown = 0

  record(name: string, kind: 'joined' | 'left' | 'chat', text?: string) {
    this.history.push({ index: ++this.index, name, kind, text })
    if (this.history.length > historyLimit) this.history.shift()
  }

  chat(member: Ballot, name: string, text: string, now: number) {
    member.chatTimes = member.chatTimes.filter((time) => now - time < 3000)
    if (member.chatTimes.length >= 4) return false
    member.chatTimes.push(now)
    this.record(name, 'chat', text)
    return true
  }

  sync(members: readonly { ready: boolean }[], now: number) {
    if (!this.moving && members.length > 0 && members.every((m) => m.ready))
      this.startAt ||= now + 3000
    else this.startAt = 0
    this.countdown = this.remaining(now)
  }

  private remaining(now: number) {
    return Math.min(3, Math.max(0, Math.ceil((this.startAt - now) / 1000)))
  }

  tick(now: number) {
    if (this.startAt && now >= this.startAt) return 'start'
    return this.countdown === this.remaining(now) ? 'wait' : 'update'
  }

  clear() {
    this.switchFull = false
    this.history = []
    this.startAt = this.countdown = 0
  }
}
