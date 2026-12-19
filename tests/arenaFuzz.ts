import { isDeepStrictEqual } from 'node:util'
import type { RandomSource } from 'vitest'
import { Game, input, type Point, type State } from '../src/game.ts'
import { actions, canPair, gear, type Slot } from '../src/equipment.ts'
import { arenaDefinition, arenaSlot, layouts } from '../src/maps/registry.ts'
import { modes } from '../src/matchRules.ts'
import { FrameDecoder, FrameEncoder } from '../src/net/frames.ts'
import { simulationHz } from '../src/performance.ts'
import { parseRoomMessage, updateFrame, welcomeFrame } from '../src/roomProtocol.ts'
import { dropLife, dropLimit } from '../src/sim/drops.ts'
import { maxHealth, shieldLimit } from '../src/vitals.ts'
import { crew } from '../src/vehicles.ts'

const held = ['fire', 'altFire', 'first', 'fly', 'zoom', 'dash', 'crouch', 'descend'] as const
// Give single-map modes the same chance as modes supported by most arenas.
const selections = modes.map((_, mode) => [...layouts()].filter((layout) => layout.mode === mode))

export function scenario(seed: number, random: RandomSource) {
  const eligible = selections[seed % selections.length]
  const { map, mode, players } = eligible[Math.floor(seed / selections.length) % eligible.length]
  const online = random.span('online', () => random.bool())
  // Vary the minimum too so we exercise longer runs and can still shrink to one turn.
  const min = random.span('length', () => random.int(1, 40))
  const turns = random.many(
    'turns',
    () => ({
      ticks: random.int(1, 90),
      forward: random.int(-1, 1),
      right: random.int(-1, 1),
      yaw: random.int(-180, 180),
      pitch: random.int(-77, 77),
      held: random.subset(held),
      taps: random.sample(actions, random.int(0, 3)),
    }),
    { min, max: 60 },
  )
  return { arena: arenaDefinition(map).id, mode, players, online, turns }
}
type Scenario = ReturnType<typeof scenario>

function checkPoint(p: Point) {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z))
    throw new TypeError('Non-finite position or velocity')
}
function checkSlot({ kind, ammo, reserve }: Slot) {
  if (!Number.isInteger(ammo) || ammo < 0 || ammo > gear[kind].size)
    throw new Error('Invalid magazine for ' + kind)
  if (!Number.isInteger(reserve) || reserve < 0 || reserve > gear[kind].reserve)
    throw new Error('Invalid reserve for ' + kind)
}

function checkState(s: State) {
  for (const p of s.players) {
    checkPoint(p.p)
    checkPoint(p.v)
    if (!(p.life >= 0 && p.life <= maxHealth)) throw new Error('Invalid health')
    if (!(p.shield >= 0 && p.shield <= shieldLimit(p) + 75)) throw new Error('Invalid shield')
    if (!(p.fuel >= 0 && p.fuel <= 100)) throw new Error('Invalid jetpack fuel')
    if (!p.dead && !p.life) throw new Error('Living pilot has zero health')
    if (!Number.isFinite(p.score) || p.score < 0) throw new Error('Invalid score')
    if (p.bombs.pop < 0 || p.bombs.jelly < 0) throw new Error('Negative grenades')
    for (const slot of p.slots) checkSlot(slot)
    if (p.vacant >= 0) {
      const empty = p.slots[p.vacant]
      if (empty.ammo || empty.reserve) throw new Error('Vacant slot gained ammunition')
      if (p.slot === p.vacant || p.dual) throw new Error('Vacant weapon equipped')
    }
    if (p.dual && !canPair(p.slots[0].kind, p.slots[1].kind)) throw new Error('Invalid pair')
    if (p.ride >= 0) {
      if (!s.vehicles[p.ride] || p.dual) throw new Error('Invalid mounted pilot')
      if (crew(s, p.ride, p.seat) !== p) throw new Error('Vehicle seat ownership conflict')
    }
    if (p.grapple) {
      checkPoint(p.grapple.at)
      if (p.grapple.released > p.grapple.age) throw new Error('Hook released in the future')
    }
  }
  for (const v of s.vehicles) {
    checkPoint(v.p)
    checkPoint(v.v)
  }
  for (const orb of s.orbs) {
    checkPoint(orb.p)
    checkPoint(orb.v)
    if (!s.players[orb.owner]) throw new Error('Orphan projectile')
  }
  if (s.drops) {
    if (s.drops.length > dropLimit) throw new Error('Too many drops')
    const ids = new Set<number>()
    for (const drop of s.drops) {
      checkPoint(drop.p)
      checkSlot(drop.slot)
      if (ids.has(drop.id)) throw new Error('Duplicate weapon drop')
      ids.add(drop.id)
      if (!(drop.age >= 0 && drop.age < dropLife)) throw new Error('Expired drop')
    }
  }
  for (const [team, flag] of s.ctf?.flags.entries() ?? []) {
    checkPoint(flag.p)
    if (flag.carrier < 0) continue
    const carrier = s.players[flag.carrier]
    if (!carrier || carrier.dead || carrier.team === team) throw new Error('Invalid flag carrier')
    if (flag.dropped) throw new Error('Carried flag on ground')
  }
  if (s.ball) {
    checkPoint(s.ball.p)
    const owner = s.players[s.ball.carrier]
    if (s.ball.carrier >= 0 && (!owner || owner.dead || owner.ride >= 0 || s.ball.dropped))
      throw new Error('Invalid ball carrier')
    if (!s.ball.progress.every((value) => value >= 0 && value < 1))
      throw new Error('Invalid possession fraction')
  }
}

// Keep the arena and bots fixed while Vitest simplifies the controls.
export function simulate(seed: number, { arena, mode, players, online, turns }: Scenario) {
  const map = arenaSlot(arena)
  if (map === undefined) throw new RangeError('Unknown arena ' + arena)
  const layout = { map, mode, players }
  let roll = seed
  const random = () => (roll = (1_664_525 * roll + 1_013_904_223) >>> 0) / 2 ** 32
  const game = new Game(
    { ...layout, online, room: 'FUZZY', name: 'Pip', skin: 0, level: 1 },
    undefined,
    seed,
    random,
  )
  const s = game.state
  if (s.escort) s.escort.setup = 0
  const encoder = new FrameEncoder()
  const decoder = new FrameDecoder()
  const session = online ? parseRoomMessage(welcomeFrame(game, 0)) : undefined
  if (online && (!session || !('options' in session))) throw new Error('Rejected welcome')
  function checkUpdate() {
    if (!session || !('options' in session)) return
    const update = updateFrame(s, game.shots)
    const decoded = decoder.decode(encoder.encode(update))
    if (decoded !== update) throw new Error('Binary frame changed the update')
    const restored = parseRoomMessage(decoded, session)
    if (!restored || !('shots' in restored)) throw new Error('Rejected live update')
    if (
      !isDeepStrictEqual(
        JSON.parse(updateFrame(restored.state, restored.shots)),
        JSON.parse(update),
      )
    )
      throw new Error('Room update changed game state')
  }

  // An independent integer clock catches lost ticks and points awarded during contests.
  const zoneTicks = s.players.map(() => 0)
  const possession = [0, 0]
  let ticks = 0
  try {
    for (const move of turns) {
      const i = input()
      i.forward = move.forward
      i.right = move.right
      i.yaw = (move.yaw * Math.PI) / 180
      i.pitch = (move.pitch * Math.PI) / 180
      for (const key of move.held) i[key] = true
      for (const key of move.taps) i[key] = true
      game.inputs[0] = i
      for (let frame = 0; frame < move.ticks && s.winner === -1; frame++) {
        ticks++
        const previousCarrier = s.ball?.carrier
        game.step(1 / simulationHz)
        if (layout.mode === 1) {
          if (s.owner >= 0) zoneTicks[s.owner]++
          for (const p of s.players) {
            if (Math.abs(p.score * simulationHz - zoneTicks[p.id]) > 1e-6)
              throw new Error('Zone score disagrees with control time')
          }
        }
        if (s.ball && s.teamScores) {
          const carrier = s.ball.carrier
          if (carrier >= 0 && carrier === previousCarrier) possession[s.players[carrier].team]++
          for (const team of [0, 1]) {
            if (s.teamScores[team] !== Math.floor(possession[team] / simulationHz))
              throw new Error('Oddball points disagree with possession time')
          }
        }
        checkState(s)
        if (frame === 0 || frame === move.ticks - 1 || s.winner !== -1) checkUpdate()
        game.shots.length = 0
      }
      if (s.winner !== -1) break
    }
  } catch (error) {
    // Vitest groups failures by the first stack frame during shrinking.
    if (error instanceof Error) error.message += ` at tick ${ticks} in ${arena} (seed ${seed})`
    throw error
  }
  return { ticks, online, ...layout }
}
