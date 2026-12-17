import { randomBytes } from 'node:crypto'
import { historyLimit, type ChatHistory } from './src/lobby.ts'

export type Ballot = { ready: boolean; vote: number; chatTimes: number[] }

export function ballot(vote: number): Ballot {
  return { vote, ready: false, chatTimes: [] }
}

export const token = () => randomBytes(24).toString('hex')
export const grace = 30_000
export const lobbyTimeout = 600_000

// One session per room. Only the server assigns names, ordering and countdown times.
export class LobbySession {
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
    if (members.length > 0 && members.every((m) => m.ready)) this.startAt ||= now + 3000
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
    this.history = []
    this.startAt = this.countdown = 0
  }
}
