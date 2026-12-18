import { Game } from '../src/game.ts'
import { arenaSlot } from '../src/maps/registry.ts'
import { ctfMode, deathmatchMode, escortMode, modes } from '../src/matchRules.ts'
import { simulationHz } from '../src/performance.ts'

const seed = Number(process.argv[2] ?? 1)
if (!Number.isSafeInteger(seed) || seed < 0 || seed > 4_294_967_295)
  throw new RangeError('Expected an unsigned 32-bit bot seed')

const seconds = (n: number) => (n / simulationHz).toFixed(1) + 's'

function scrimmage(id: string, mode: number, players: number) {
  const map = arenaSlot(id)
  if (map === undefined) throw new Error('Missing arena ' + id)
  const game = new Game(
    { players, map, mode, level: 1, online: false, room: '', name: 'Host', skin: 0 },
    undefined,
    seed,
  )
  const s = game.state
  s.players[0].bot = true
  if (s.escort) s.escort.setup = 0
  let firstHit: number | undefined
  let lastHit = 0
  let quiet = 0
  let damage = 0
  let frames = 0
  while (frames < simulationHz * 60 && s.winner === -1) {
    game.step(1 / simulationHz)
    frames++
    game.shots.length = 0
    let dealt = 0
    for (const pilot of s.players) dealt += pilot.report.dealt
    quiet = Math.max(quiet, frames - lastHit)
    if (dealt > damage) {
      firstHit ??= frames
      lastHit = frames
      damage = dealt
    }
  }
  let kos = 0
  for (const pilot of s.players) kos += pilot.kos
  return {
    map: id,
    mode: modes[mode],
    players,
    duration: seconds(frames),
    firstHit: firstHit ? seconds(firstHit) : 'none',
    longestQuiet: seconds(quiet),
    kos,
    objective: s.ctf
      ? s.ctf.scores.join('–') + ' flags'
      : s.escort
        ? s.escort.best.toFixed(1) + ' m'
        : '—',
  }
}

console.log('Normal difficulty, all seats controlled by bots, seed', seed)
console.table([
  scrimmage('skyfall-isles', 0, 4),
  scrimmage('sunspire-basin', 0, 2),
  scrimmage('neon-heights', deathmatchMode, 6),
  scrimmage('tidebreak-cove', ctfMode, 8),
  scrimmage('bloomworks', escortMode, 8),
])
