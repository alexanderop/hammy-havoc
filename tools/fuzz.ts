import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const budget = Number(process.argv[2] ?? 35_000)
const seed = Number(process.argv[3] ?? 5)
if (
  !Number.isSafeInteger(budget) ||
  budget <= 0 ||
  !Number.isInteger(seed) ||
  seed < 0 ||
  seed > 0x7fffffff
)
  throw new RangeError('Expected positive tick budget and non-negative 31-bit seed')

const cli = fileURLToPath(new URL('vitest.mjs', import.meta.resolve('vitest/package.json')))
const result = spawnSync(
  process.execPath,
  [
    cli,
    'run',
    '--project',
    'node',
    'tests/arenaFuzz.test.ts',
    '--reporter',
    'verbose',
    '--silent=false',
    '--seed',
    String(seed),
  ],
  { stdio: 'inherit', env: { ...process.env, ARENA_FUZZ_TICKS: String(budget) } },
)
if (result.error) throw result.error
process.exitCode = result.status ?? 1
