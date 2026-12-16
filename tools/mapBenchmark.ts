import { aim, pt, trace, type Block } from '../src/arena.ts'
import { Game } from '../src/game.ts'
import { layouts } from '../src/maps/registry.ts'
import { simulationHz } from '../src/performance.ts'
import { updateFrame } from '../src/roomProtocol.ts'
import { maxPlayers } from '../src/roster.ts'
import { around, indexTerrain } from '../src/spatial.ts'

// Run with pnpm exec tsx tools/mapBenchmark.ts [batches]. This measures server
// CPU work only. There are no sockets, timers or browser rendering in the loop.
const batches = Number(process.argv[2] ?? 300)
if (!Number.isSafeInteger(batches) || batches < 1)
  throw new RangeError('Expected a positive integer number of batches')
const warmup = 30
const step = 1 / simulationHz
const round = (n: number) => Math.round(n * 100) / 100

function broadcast(game: Game) {
  game.step(step)
  game.step(step)
  const shots = game.shots.splice(0)
  return { shots, frame: updateFrame(game.state, shots) }
}

function benchmarkRooms() {
  const games: Game[] = []
  for (const selection of layouts()) {
    if (selection.players === maxPlayers)
      games.push(
        new Game({ ...selection, name: 'Bench', level: 1, skin: 0, online: true, room: 'BENCH' }),
      )
  }
  if (games.length === 0) throw new Error('No full-size rooms to benchmark')
  let fullBytes = 0
  let compactBytes = 0
  const times: number[] = []
  let total = 0
  for (let i = 0; i < warmup + batches; i++) {
    // Replace finished rounds outside the measured interval for longer runs.
    for (const [j, game] of games.entries()) {
      if (game.state.winner !== -1) games[j] = new Game(game.options)
    }
    const start = performance.now()
    const updates = games.map((game) => broadcast(game))
    const elapsed = performance.now() - start
    if (i < warmup) continue
    times.push(elapsed)
    total += elapsed
    // Compare identical game states and event lists without charging the
    // production protocol for serializing the old format as well.
    for (const [j, { frame, shots }] of updates.entries()) {
      fullBytes += Buffer.byteLength(JSON.stringify({ state: games[j].state, shots }))
      compactBytes += Buffer.byteLength(frame)
    }
  }
  times.sort((a, b) => a - b)
  const frames = batches * games.length
  const hz = simulationHz / 2
  return {
    simultaneousRooms: games.length,
    playersPerRoom: maxPlayers,
    botsPerRoom: maxPlayers - 1,
    warmupBatches: warmup,
    measuredBatches: batches,
    targetBatchesPerSecond: hz,
    batchBudgetMs: round(1000 / hz),
    meanBatchMs: round(total / batches),
    p95BatchMs: round(times[Math.ceil(batches * 0.95) - 1]),
    p99BatchMs: round(times[Math.ceil(batches * 0.99) - 1]),
    batchesPerSecond: round((batches * 1000) / total),
    roomUpdatesPerSecond: round((frames * 1000) / total),
    meanFullFrameBytes: round(fullBytes / frames),
    meanCompactFrameBytes: round(compactBytes / frames),
    payloadReductionPercent: round((1 - compactBytes / fullBytes) * 100),
    payloadBytesPerClientSecondAtTarget: round((compactBytes * hz) / frames),
  }
}

function benchmarkCollision() {
  const seed = 19_394
  let state = seed
  function random() {
    state = (1_664_525 * state + 1_013_904_223) >>> 0
    return state / 4_294_967_296
  }
  const blocks = Array.from({ length: 10_000 }, (_, i) => ({
    x: (i % 100) * 10 - 500,
    z: Math.floor(i / 100) * 10 - 500,
    h: 6,
    w: 5,
    d: 4,
  }))
  // The spatial index is keyed by array, so this copy stays a full scan.
  const baseline = blocks.slice()
  const start = performance.now()
  indexTerrain(blocks)
  const indexMs = performance.now() - start
  const positions = Array.from({ length: 10_000 }, () =>
    pt(random() * 1000 - 500, 3, random() * 1000 - 500),
  )
  let candidates = 0
  for (const p of positions) candidates += around(blocks, p, 0.52).length
  const rays = positions.map((origin, i) => ({
    origin,
    direction: aim(random() * Math.PI * 2, random() - 0.5),
    distance: [5, 5, 5, 19, 80][i % 5],
  }))
  function measure(terrain: Block[], count: number) {
    const results = new Float64Array(count)
    const begin = performance.now()
    for (let i = 0; i < count; i++) {
      const { origin, direction, distance } = rays[i]
      results[i] = trace(origin, direction, terrain, distance, 0.4)
    }
    return { ms: performance.now() - begin, results }
  }
  measure(baseline, 256)
  measure(blocks, 256)
  const full = measure(baseline, rays.length)
  const indexed = measure(blocks, rays.length)
  for (const [i, hit] of full.results.entries())
    if (hit !== indexed.results[i]) throw new Error('Indexed trace mismatch at query ' + i)
  return {
    seed,
    blocks: blocks.length,
    indexMs: round(indexMs),
    meanPilotCandidates: round(candidates / positions.length),
    matchedTraces: rays.length,
    fullScanMs: round(full.ms),
    indexedMs: round(indexed.ms),
    indexedTracesPerSecond: round((rays.length * 1000) / indexed.ms),
  }
}

console.log(JSON.stringify({ rooms: benchmarkRooms(), collision: benchmarkCollision() }, null, 2))
