import { mkdirSync, writeFileSync } from 'node:fs'
import { afterAll, it } from 'vitest'
import { scenario, simulate } from './arenaFuzz'

// The CLI reserves enough attempts for the worst case. Finish the last match in full.
const batch = 1000
const budget = Number(process.env['ARENA_FUZZ_TICKS'] ?? Infinity)
const campaign = Number.isFinite(budget) ? { repeats: Math.ceil(budget / batch) - 1 } : {}
const maps = new Set<number>()
const modes = new Set<number>()
let ticks = 0
let matches = 0
let onlineMatches = 0
let failure: { attempt: string; seed: number; sample: ReturnType<typeof scenario> } | undefined

it(
  'preserves arena rules under generated controls',
  { shrink: true, ...campaign },
  ({ random, skip }) => {
    // Leave the failing attempt runnable for Vitest's replay and shrinking passes.
    if (failure ? failure.attempt !== random.seed : ticks >= budget) skip()
    // The attempt seed stays fixed during shrinking and --replay-seed.
    let seed = Number.parseInt(random.seed.slice(-8), 16)
    let elapsed = 0
    for (; elapsed < batch; seed = (seed + 1) >>> 0) {
      const sample = scenario(seed, random)
      try {
        const result = simulate(seed, sample)
        elapsed += result.ticks
        if (failure) continue
        ticks += result.ticks
        matches++
        if (result.online) onlineMatches++
        maps.add(result.map)
        modes.add(result.mode)
        if (ticks >= budget) break
      } catch (error) {
        // Vitest reruns the reduced input last. Persist it once, after the search.
        failure = { attempt: random.seed, seed, sample }
        throw error
      }
    }
  },
)

afterAll(() => {
  if (!failure) {
    if (Number.isFinite(budget)) {
      if (ticks < budget) throw new Error(`Campaign stopped after ${ticks} of ${budget} ticks`)
      console.log({ ticks, matches, onlineMatches, maps: maps.size, modes: modes.size })
    }
    return
  }
  const { seed, sample } = failure
  mkdirSync('test-results', { recursive: true })
  const file = `test-results/fuzz-${seed}.test.ts`
  writeFileSync(
    file,
    `import { it } from 'vitest'
import { simulate } from '../tests/arenaFuzz'

it('replays arena seed ${seed}', () => {
  simulate(${seed}, ${JSON.stringify(sample, null, 2)})
})
`,
  )
  console.error('Saved regression test to', file)
})
