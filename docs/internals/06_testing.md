# Choosing a test

Start with the player-visible failure and the smallest input that reproduces it. Record the proof even if the fix needs no new permanent test. Keep a test when it would catch a plausible recurring failure that matters to players, corrupts saved data, breaks compatibility or violates a measured budget, and current checks would miss it.

Extend the nearest example first. One regression at the lowest failing layer usually suffices. A second layer earns its place when it covers a different failure, such as a browser discarding a draft while reconnecting.

| Question                                           | Existing example                                                                   | Focused command                                                   |
| -------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Does the rule produce the right result?            | [Vitals and game state](../../tests/game.test.ts)                                  | `pnpm test tests/game.test.ts`                                    |
| Does a sequence of events leave the correct owner? | [Seats, voting and rematches](../../tests/matchmaker.test.ts)                      | `pnpm test tests/matchmaker.test.ts`                              |
| Can compatible peers decode and reject bad state?  | [Frames](../../tests/frames.test.ts) and [rooms](../../tests/roomProtocol.test.ts) | `pnpm test tests/frames.test.ts tests/roomProtocol.test.ts`       |
| Does a Vue interaction survive changing props?     | [Room chat](../../tests/partyChat.browser.test.ts)                                 | `pnpm test:browser`                                               |
| Do two real clients agree through a disconnect?    | [Multiplayer](../../tests/multiplayer.pw.ts)                                       | `pnpm build && pnpm exec playwright test tests/multiplayer.pw.ts` |

## Keeping tests deterministic

- Drive simulation ticks or supply timestamps. Use real schemas and small in-memory peers. Avoid module mocks and assertions that merely count implementation calls.
- Use `*.test.ts` for Node, `*.browser.test.ts` for components that need Chromium and `*.pw.ts` for full journeys. Use `vitest-browser-vue` and semantic locators. Await `expect.element` in browser tests and Playwright's locator assertions in journeys.
- Wait for a visible result or completion signal. Only measure elapsed time when timing itself is under test. Document a necessary exception at the line with `-- reason`. Never add retries to mask an intermittent failure.
- Focus locally with a path or `-t`. Keep `.only` out of the tree. If a quarantine is unavoidable, include the tracking issue and reason in the lint exception. Use descriptive test names and omit empty step labels or divider comments. For cosmetic or motion changes, capture the same state before and after.

## Testing timer boundaries

Start immediately after the action that sets the timer. Use [atDeadline](../../tests/deadline.ts) to sample the tick before expiry, the first tick covering the full duration and the following tick. Read a value such as ammunition or remaining walls. For a one-shot action, use a fresh match for each timing so an early tap cannot mask a missed press. For damage or respawns, run both player orders.

The [timer property](../../tests/time.test.ts) checks generated durations against integer milliseconds. Use [countdown](../../src/sim/time.ts) for shared simulation timers so fractional ticks leave no positive residue at expiry.

## Generating arena scenarios

Run `pnpm test:fuzz` for the short pull request campaign or `pnpm test:fuzz 1000000 42` for a million ticks with Vitest run seed 42. The [runner](../../tools/fuzz.ts) starts the [seeded Vitest test](../../tests/arenaFuzz.test.ts) with a tick budget. Each repeat gets a fresh seed and runs enough scenarios for at least 1,000 ticks or until the campaign reaches its budget. The last scenario finishes in full. Nightly and manual CI runs vary the run seed.

The [arena property](../../tests/arenaFuzz.ts) drives one pilot against bots. It varies held controls, simultaneous taps and the ticks between changes. Each scenario seed selects a mode first, then a supported map and roster. This gives single-map modes equal weight. It also controls bot decisions, cosmetics and Fiesta deals. Every tick checks simulation rules. Online scenarios additionally round-trip binary updates through the real room decoder at the start and end of each input sequence. These runs use no sockets. Use the multiplayer browser journey for connection behavior.

On failure, Vitest shrinks the actions. Run the printed `Replay` command with `pnpm exec` on the same revision and lockfile. Include the entire `--replay-seed` value to replay the reduced input. The campaign also writes a standalone `test-results/fuzz-<scenario-seed>.test.ts` with the actual arena, roster and controls. Run it with `pnpm test test-results/fuzz-<scenario-seed>.test.ts`. CI uploads it as `arena-counterexample`. Copy the test into `tests/` before running Playwright, which can clear its output directory. Verify it fails, then keep the smallest useful regression alongside the affected rule.

Use Vitest’s `random.many` for action sequences and `random.span` for named values. Enable `shrink: true` and choose `repeats` for the number of additional runs. Generate valid starting states and leave the inputs unchanged. Recreate mutable game state for every attempt, including shrinking. Use a simple independent check such as integer possession ticks or total ammunition across slots and loose weapons. The [combat](../../tests/combat.test.ts) and [room lifecycle](../../tests/matchmaker.test.ts) properties run with the normal Node suite.

## What runs where

`pnpm check:changed` compares the worktree with the merge base of `origin/main`, falling back to local `main` then `HEAD`. Pass a ref explicitly, for example `pnpm check:changed HEAD` for local edits. It includes staged and untracked files. It checks formatting and lint on relevant paths, type-checks the project for code changes and asks Vitest for affected Node and browser tests. Deleted files, shared configuration, lint rules, assets, Rust and protocol inputs trigger the full check and component suite.

Static dependency selection cannot prove a real journey. Run affected Playwright files separately after building. For a wire, map, flight or performance change also use the checks in [development](../operations/development.md).

`pnpm check` runs format, lint, types and all Node tests. [Arena checks](../../.github/workflows/maps.yml) add protocol and Rust verification, a production build, Chromium component tests and all functional journeys on pull requests, nightly and manual runs. [Pages](../../.github/workflows/pages.yml) verifies the static build separately.

Run `pnpm build && pnpm e2e:functional` locally. CI splits this suite across four runners and uses Chrome for trailer playback. To reproduce one shard with Chrome installed, run `PLAYWRIGHT_CHANNEL=chrome pnpm e2e:functional --shard=1/4` after building. New `*.pw.ts` tests join the suite automatically. Reserve the `@fps` tag for [frame-rate benchmarks](07_performance.md) that need a suitable GPU.
