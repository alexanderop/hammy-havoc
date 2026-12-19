---
name: verify-lobby-ownership
description: Check host succession and vote priority when changing Arena or Slipstream transfers, reservations, reconnects or seat reuse.
---

# Verify lobby ownership

Run `pnpm verify:ownership` from the repository root after installing dependencies and JDK 21. See [the model bounds](../../../docs/internals/03_multiplayer.md#checking-host-succession). A pass requires TLC to exhaust its queue and the matchmaker tests to pass. A compiler, download or Java error leaves verification incomplete.

## Coverage

- `verification/ownership.qnt` models one destination lobby. `init` takes the source order from `ArenaRoom.restore` in `matchmaker.ts` or `racing.accept` in `raceRooms.ts`. Both build their reservation map before `LobbySession.transfer`.
- `rank` and `arrive` model `LobbySession.arrive` in `lobbySession.ts`. The client map's first entry hosts and its iteration order breaks ties. The original member object survives ticket rotation. A fresh occupant has a new object.
- `resume`, `join`, `leave` and `expire` correspond to ArenaRoom.join, leave and tick and Slipstream's recover, welcome, close handler and timer. Review host-only actions in ArenaRoom.receive and the race message handler too.
- `tests/matchmaker.test.ts` checks the actual arena lock permission and member order after a traveler arrives, expires or reconnects.

Sync baseline is commit `e6cef8ecca311faa776fb2880ce3f1aa8650ec7f` plus the local ownership and cup fixes. Verified Git blob prefixes in the order printed by `git hash-object lobbySession.ts matchmaker.ts raceRooms.ts verification/ownership.qnt` are `4894a04`, `138207a`, `b01b770` and `a2d3055`. For later changes, compare the covered functions against these versions. Advance the sync commit only after confirming the model matches the new committed code and rerunning the check.

## Diagnose a failure

Read the first violating sequence in TLC output. Members 0–2 are travelers and member 3 joins by invite. Compare each change in clients and reservations to a real callback. Expiry is allowed in arbitrary batches, so check that the deadlines are feasible. Replay a feasible trace with explicit times in the matchmaker test and check who can lock the room. Report the player impact. Correct impossible transitions in the model without weakening the ownership rule.

If the intended rule changes, update the multiplayer guide, transitions, invariant and regression together. On a scratch copy, changing `travelers[i] == member` to `travelers[i] == seatOf(member)` must expose the old failure. Separately, comparing members by seat ID in LobbySession.arrive must fail the real tests. Discard both mutations and rerun.
