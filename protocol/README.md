# Arena snapshots

The arena's ordered WebSocket carries the handshake and lobby messages as text. For live updates, the server calls `FrameEncoder.encode(updateFrame(...))` once per room and shares the resulting bytes. The browser decodes each binary frame with `FrameDecoder.decode` before passing the reconstructed JSON to `parseRoomMessage`. The latter remains responsible for validating game state and the room layout.

A new stream starts with an independent keyframe, then patches refer to the immediately preceding sequence. Send a keyframe on the next broadcast after a join, a reconnect, or a skipped delivery. A disconnected player cannot resume a delta stream using only the welcome message. The encoder also renews the baseline every 120 updates. A client with a missing base rejects the patch instead of applying it to the wrong game state.

The generated Protobuf types describe the envelope and edits. The patch format preserves the exact JSON, including binary64 round trips, variable-length arrays, and non-ASCII names. Changes to the game payload still require updating the game validator and checking the room protocol version. Changes to the patch semantics require a new protocol version even if field numbers stay unchanged.

## Checking snapshot recovery

Run `pnpm verify:snapshots` with JDK 21 on the path or set `JAVA_HOME`. Quint downloads Apalache on first use. TLC checks the [snapshot model](../verification/snapshots.qnt) for two peers and up to five broadcasts per round. Each peer can join, reconnect, leave or miss sends independently. The final update must reach every open peer as a keyframe. Rematches reset the stream. Extra keyframes can occur at any tick, covering periodic renewal and size-based fallback.

The model assumes ordered delivery on each live socket and ignores callbacks from replaced sockets. It tracks sequence numbers, leaving the bytes and game state to the implementation tests. It checks safety on each send, without assuming that a slow connection eventually clears. The same command checks all 216 combinations of decoder sequence, patch base and incoming sequence from zero through five against the [real decoder](../tests/frames.test.ts). The [room tests](../tests/matchmaker.test.ts) exercise all 64 patterns of two clients skipping sends across three ticks followed by a clear tick.

## Verification

- `pnpm protocol:check` lints, builds and regenerates the Protobuf bindings. Check in both the schema and generated TypeScript.
- `pnpm exec buf breaking --against '.git#branch=main'` compares the schema against the local main branch once that branch contains this module.
- `pnpm exec vitest run tests/frames.test.ts` checks the binary transport and room validation.
- `pnpm net:bench 1200` checks exact round trips and measures average payload sizes over eight-slot matches with seven bots in all available map and mode combinations. It stops each sample at the requested update count or the end of the match. The timing excludes game simulation, socket I/O and validation. Byte counts include periodic keyframes but exclude joins, reconnects, and network headers.
