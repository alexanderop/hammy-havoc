import type { Block, Input, Shot, State } from './arena'
import { ArenaConnection } from './arenaConnection'
import type { Options } from './catalog'
import { input as neutral, type Game } from './game'
import type { LobbyAction } from './party'
import { simulationHz } from './performance'
import { FootPrediction } from './prediction'
import { RenderMotion } from './renderMotion'
import type { Play } from './roomProtocol'

const tick = 1 / simulationHz
/** Rooms accept about thirty inputs a second. */
const sendInterval = 33

export type Frame = {
  /** Milliseconds, as given to the animation frame. */
  now: number
  /** Seconds since the last frame. */
  dt: number
  /** The display refreshes fast enough to show movement between ticks. */
  highRefresh: boolean
}

/** Where a match comes from. The screen draws both kinds without knowing which one it has. */
export interface MatchSession {
  /** The latest true state. Never smooth or predict in place. */
  readonly state: State | undefined
  /** A room carries on while the menu is open. */
  readonly live: boolean
  /** Returns true once the input was used, so a short tap is never lost or repeated. */
  step(control: Input, frame: Frame): boolean
  /** Everything fired since the last call. */
  takeShots(): Shot[]
  /** The state to draw: smoothed, and online also predicted for the local pilot. */
  pose(control: Input, blocks: Block[], now: number): State | undefined
  /** Let go of every control without moving the camera. */
  hold(control: Input): void
  rename(name: string): void
  close(): void
}

/** Practice, missions and lessons. Runs the shared simulation in this tab. */
export class LocalMatch implements MatchSession {
  readonly live = false
  private readonly motion = new RenderMotion()
  private carried = 0
  private smooth = false
  constructor(
    readonly game: Game,
    /** Runs after every tick. Return true to stop early. */
    private readonly ticked?: () => boolean,
  ) {}
  get state() {
    return this.game.state
  }
  step(control: Input, { dt, highRefresh }: Frame) {
    const { game } = this
    const [player] = game.state.players
    this.smooth = highRefresh || player.ride < 0 || !!player.cockpit
    this.carried += dt * (game.state.campaign?.orders.pace ?? 1)
    game.inputs[0] = control
    let used = false
    while (this.carried >= tick) {
      if (this.smooth && this.carried < 2 * tick) this.motion.capture(game.state)
      game.step(tick)
      const stop = this.ticked?.()
      used = true
      this.carried -= tick
      if (stop) break
    }
    return used
  }
  takeShots() {
    return this.game.shots.splice(0)
  }
  pose() {
    const { state } = this.game
    return this.smooth ? this.motion.sample(state, this.carried / tick) : state
  }
  hold() {
    // Paused time is never simulated, so there is nothing to let go of.
  }
  rename(name: string) {
    this.game.state.players[0].name = name
  }
  close() {
    // Nothing outlives the component.
  }
}

type RoomEvents = Omit<ConstructorParameters<typeof ArenaConnection>[2], 'frame'>

/** A hosted room. Sends intent and shows what the server says happened. */
export class RoomMatch implements MatchSession {
  readonly live = true
  state: State | undefined
  private readonly connection: ArenaConnection
  private readonly prediction = new FootPrediction()
  private motion = new RenderMotion()
  private shots: Shot[] = []
  private seat = 0
  private sentAt = 0
  constructor(
    options: Options,
    play: Play | undefined,
    events: RoomEvents,
    ticket: string | undefined,
  ) {
    this.connection = new ArenaConnection(
      options,
      play,
      {
        ...events,
        welcome: (session, state, resuming) => {
          this.prediction.reset()
          this.motion = new RenderMotion()
          this.shots = []
          this.seat = session.id
          this.state = state
          events.welcome(session, state, resuming)
        },
        frame: (state, shots, ack) => {
          if (this.state) this.motion.captureRoom(this.state, state, this.seat)
          this.prediction.reconcile(state, this.seat, ack, performance.now())
          this.state = state
          if (!document.hidden) this.shots.push(...shots)
        },
        status: (message) => {
          if (message) this.prediction.reset()
          events.status(message)
        },
      },
      ticket,
    )
  }
  connect() {
    this.connection.connect()
  }
  step(control: Input, { now }: Frame) {
    if (!this.connection.active || now - this.sentAt <= sendInterval) return false
    this.connection.send(this.prediction.send(control, now))
    this.sentAt = now
    return true
  }
  takeShots() {
    return this.shots.splice(0)
  }
  pose(control: Input, blocks: Block[], now: number) {
    if (!this.state) return undefined
    const scene = this.motion.sampleRoom(this.state, now)
    this.prediction.apply(scene, this.state, this.seat, control, blocks, now)
    return scene
  }
  hold({ yaw, pitch }: Input) {
    if (!this.connection.active) return
    this.prediction.reset()
    this.connection.send(this.prediction.send({ ...neutral(), yaw, pitch }, performance.now()))
  }
  rename(name: string) {
    this.act({ rename: name })
  }
  act(action: LobbyAction) {
    this.connection.lobbyAction(action)
  }
  close() {
    this.connection.close()
  }
}
