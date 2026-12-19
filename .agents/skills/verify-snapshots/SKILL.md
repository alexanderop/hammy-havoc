---
name: verify-snapshots
description: Check Arena snapshot recovery when changing binary keyframes, patch sequence checks, room backpressure, reconnects or round resets.
---

# Verify Arena snapshots

From the repository root, install the locked dependencies and use JDK 21. Run `pnpm verify:snapshots`. Require TLC to exhaust its queue and both Vitest suites to pass. A setup or compiler error leaves the property unchecked. Read [the transport assumptions](../../../protocol/README.md#checking-snapshot-recovery) before interpreting results.

## What must stay true

Every recipient must be able to decode its next update. A missing baseline makes the browser exit the room. Every open peer must receive a self-contained final result, even if its queue is backed up.

- In `verification/snapshots.qnt`, `membership` represents `ArenaRoom.welcome` and `leave` in `matchmaker.ts`. Check the decoder reset in `ArenaConnection.receive` and the stale socket guard in `RoomSocket.connect` when changing the handshake.
- `broadcast` represents one `ArenaRoom.tick` and `FrameEncoder.encode`. Review the shared keyframe flag and every branch that skips a client. `rematch` represents `ArenaRoom.nextRound` and the next seat notices.
- `acceptsPatch` describes `FrameDecoder.decode` in `src/net/frames.ts`. `exactPatches` checks the finite header relation. `tests/frames.test.ts` exercises those headers as Protobuf bytes. `tests/matchmaker.test.ts` replays real sends under pressure.

Sync baseline is commit `e6cef8ecca311faa776fb2880ce3f1aa8650ec7f` plus the local lobby and bot name changes and this model. Verified prefixes for `git hash-object matchmaker.ts src/net/frames.ts src/arenaConnection.ts src/roomSocket.ts verification/snapshots.qnt` are `138207a`, `08ff88d`, `7fe7e32`, `aca5430` and `264273a`. Review changes to these functions and advance the sync commit only after confirming the model matches the new committed code and rerunning verification.

## Investigate a violation

Find the first failing step. Baseline -1 means disconnected and 0 means no keyframe yet. Compare the recipient's last sequence to the room sequence, then check whether the prior skip or welcome requested a keyframe. For a failure at initialization, compare the patch guard against consecutive positive sequence numbers. Recreate the smallest feasible trace using explicit room ticks and client buffers. Correct a modeling error if the transition is impossible. Keep a real regression for a reachable failure. Update the protocol guide, model and tests together for a deliberate rule change.

On a scratch copy, set the post-broadcast keyframe flag to false after a skipped send. TLC must find an undecodable update. Separately remove the same assignment in `ArenaRoom.tick` and confirm the two-client test fails. Restore both changes and rerun. Use the multiplayer reconnect and rematch Playwright journeys for browser behavior.
