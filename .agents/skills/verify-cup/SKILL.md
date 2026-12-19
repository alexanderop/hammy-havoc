---
name: verify-cup
description: Investigate Slipstream Grand Prix finish deadlines, score settlement, between-round host succession and final standings on reconnect.
---

# Verify Grand Prix results

Run `pnpm verify:cup` with the locked dependencies and JDK 21. CI runs the same seven TLC searches and the track and room regression suites. Read each trace under its property name. Only an exhausted queue with no violation passes. A compiler or download error leaves the search incomplete.

All seven properties should pass. When behavior changes, check the [room phases](../../../docs/internals/03_multiplayer.md#slipstream-championships), then update the corresponding transitions and the real regression together. Do not change the expected properties to match a bug.

## Coverage and replay

- `verification/cupTiming.qnt` follows the crossing recorded by `drive` in `src/race/simulation.ts` and `settleCup` in `src/race/grandPrix.ts`. One driver crosses at 100 seconds and one human stays unfinished. Change the first driver's controller at 101 seconds. Sample either side of the 145 and 600 second deadlines. The model counts awards and checks personal bests with no prior record and with faster and slower records. It omits ranking and point values. Replay with `eventRace`, `RaceInputs.advance` and `settleCup`. Set the first driver just before the third lap line. Keep the second driver stationary. Compare `cup.awarded` and `nextRound` with and without the controller change. A human finish must keep its deadline after departure. A replacement bot finish must not create one on reconnect.
- `verification/cupTicks.qnt` tests every possible end tick in batches of two (host) and six (solo catch-up), including a departure before the first tick. The second kart would overtake on the next tick. Replay the two-tick case and the last unfinished human leaving in `tests/tracks.test.ts`. Check the early returns in `RaceInputs.advance` and the solo loop in `Slipstream.vue`. Run the personal best journey in `tests/slipstream.pw.ts` to check storage for both types of finish.
- `verification/cupResults.qnt` starts on the last tick and snapshots the results in `finishRace`. For an intermediate round, close the host while the successor has over 64,000 bytes queued. Drain the queue and tick. Compare the host in the successor's last received frame to the server's chosen host. Inspect `broadcast`, the close handler and the standings timer guard in `raceRooms.ts`, idle mode in `src/race/connection.ts` and the Next control in `CupResults.vue`.
- In the finale case, leave the first available bot with a finish, keep a second seat connected and reserve a third just before the finish. After voting reopens, join a newcomer and reclaim the reserved seat in either order. Compare the original and recovery frames using `standings`. Check the fresh join path, `welcome` and `sendFrame` in `raceRooms.ts`, `receive` in `Slipstream.vue` and placement points in `CupResults.vue`. The model observes the finished flag for one seat. The recovery probe must use a player who missed the rematch notice.

Only the modeled event orders are covered. Verify that every reported trace is feasible with the 30-second reservation and real callbacks. A change to a variable in Quint alone cannot check a change to TypeScript. On a scratch copy, remove the already-awarded guard in both `settleCup` and the timing model. The four-race grid test and `onceByTimeout` must both fail. Restore the guard and rerun.

Sync baseline is commit `e6cef8ecca311faa776fb2880ce3f1aa8650ec7f` plus the local lobby and cup fixes. Checked Git blob prefixes for `git hash-object src/race/grandPrix.ts src/race/simulation.ts src/race/protocol.ts raceRooms.ts src/race/connection.ts src/race/Slipstream.vue src/race/CupResults.vue verification/cupTiming.qnt verification/cupResults.qnt verification/cupTicks.qnt` are `4fdc202`, `1ad7187`, `a716233`, `b01b770`, `a507fd7`, `3581bb9`, `0d95a58`, `206f28b`, `b387265` and `33085b1`. Compare the covered functions after any change. Advance the sync commit only after confirming the models describe the new committed code and rerunning the checks.
