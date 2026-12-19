import { countdown } from './sim/time.ts'
import { add, len, pt, sub, type Block, type Input, type Pilot, type State } from './arena'
import { simulationHz } from './performance'
import { movePilot } from './prediction/movePilot'
import { separatePilot } from './vehicles'

const tick = 1 / simulationHz
const tickMs = 1000 / simulationHz
const maxTicks = Math.ceil(0.2 * simulationHz)

type Step = { seq: number; input: Input }

function onFoot(p: Pilot) {
  return !p.dead && !p.bot && p.ride < 0 && !p.warp && !p.nova
}

function copy(p: Pilot) {
  return { ...p, p: { ...p.p }, v: { ...p.v } }
}

function advance(p: Pilot, control: Input, state: State, blocks: Block[]) {
  p.dash = countdown(p.dash, tick)
  p.warp = countdown(p.warp, tick)
  movePilot(p, control, tick, state, blocks)
  separatePilot(p, state, blocks)
}

// Predict only the rendered local pose. Damage, objectives, inventory and the
// snapshots used by targeting stay authoritative, even during reconciliation.
export class FootPrediction {
  private sequence = 0
  private sentAt = -Infinity
  private jumped = -1
  private hooked = -1
  private history: Step[] = []
  private lastFrame: number | undefined
  private lastPacket = -Infinity
  private pilot: Pilot | undefined
  private lastServer: Pilot | undefined
  private fraction = 0
  private offset = pt()
  private rebuild = false

  reset() {
    // Preserve monotone sequence numbers when pausing on the same connection.
    this.history.length = 0
    this.lastFrame = undefined
    this.lastServer = undefined
    this.pilot = undefined
    this.fraction = 0
    this.offset = pt()
    this.rebuild = false
  }

  send(control: Input, now: number) {
    this.sentAt = now
    return { ...control, seq: ++this.sequence }
  }

  reconcile(state: State, id: number, ack: number, now: number) {
    const next = state.players[id]
    const before = this.lastServer
    if (
      state.winner !== -1 ||
      !onFoot(next) ||
      (before &&
        (before.id !== id || before.name !== next.name || len(sub(next.p, before.p)) > 2)) ||
      now - this.lastPacket > 200
    )
      this.reset()
    this.lastPacket = now
    this.lastServer = next
    while (this.history.length > 0 && this.history[0].seq <= ack) this.history.shift()
    this.rebuild = true
  }

  apply(scene: State, state: State, id: number, control: Input, blocks: Block[], now: number) {
    const base = state.players[id]
    if (state.winner !== -1 || state.escort?.setup || state.escort?.delivered || !onFoot(base)) {
      this.reset()
      return
    }
    const elapsed = Math.max(0, now - (this.lastFrame ?? now))
    this.lastFrame = now
    if (!this.lastServer) {
      this.lastServer = base
      this.lastPacket = now
    }
    // A long gap or a full unacknowledged history freezes prediction until
    // the next packet. Never extrapolate through the whole of an outage.
    if (now - this.lastPacket > 200 || elapsed > 200) {
      this.reset()
      this.lastServer = base
      return
    }
    if (!this.pilot || this.rebuild) {
      const replay = copy(base)
      for (const step of this.history) advance(replay, step.input, state, blocks)
      // Ease small corrections in render space only. Never feed an offset
      // back into the physics step, or smooth through teleports and respawns.
      if (this.pilot) {
        const error = sub(add(this.pilot.p, this.offset), replay.p)
        this.offset = len(error) <= 0.75 ? error : pt()
      }
      this.pilot = replay
      this.rebuild = false
    }
    const p = this.pilot
    // Controls sampled before the next packet belong to that packet. The
    // sender runs just before draw(), so the send frame still belongs to it.
    const seq = now === this.sentAt ? this.sequence : this.sequence + 1
    this.fraction += elapsed / tickMs
    while (this.fraction >= 1 && this.history.length < maxTicks) {
      const input = {
        ...control,
        grapple: control.grapple && this.hooked !== seq,
        jump: control.jump && this.jumped !== seq,
      }
      if (input.grapple) this.hooked = seq
      if (input.jump) this.jumped = seq
      this.history.push({ seq, input })
      advance(p, input, state, blocks)
      this.fraction--
    }
    if (this.history.length === maxTicks) this.fraction = 0
    let pos = p.p
    if (this.fraction > 0) {
      const next = copy(p)
      advance(
        next,
        {
          ...control,
          grapple: control.grapple && this.hooked !== seq,
          jump: control.jump && this.jumped !== seq,
        },
        state,
        blocks,
      )
      pos = add(p.p, sub(next.p, p.p), this.fraction)
    }
    this.offset = add(pt(), this.offset, Math.exp(-elapsed / 45))
    scene.players[id] = {
      ...base,
      throwTime: scene.players[id].throwTime,
      p: add(pos, this.offset),
      v: { ...p.v },
      sprint: p.sprint,
      crouched: p.crouched,
      slideTime: p.slideTime,
      grapple: p.grapple,
      hookCooldown: p.hookCooldown,
      dash: p.dash,
      jet: p.jet,
    }
  }
}
