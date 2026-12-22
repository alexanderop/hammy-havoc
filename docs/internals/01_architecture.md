# Who owns a decision?

A rule that must agree in a bot match and a hosted room belongs in shared TypeScript. Keep the game loadable in Node without mounting Vue, creating a canvas or starting a server. This lets a single regression test exercise both paths.

| Owner                                             | Responsibility                                                         | Boundary                                             |
| ------------------------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------- |
| [Simulation](../../src/game.ts)                   | Advance game state from inputs and elapsed simulation time             | Receives data, never reads the DOM or opens sockets  |
| [Contracts](../../src/roomProtocol.ts)            | Validate messages and rebuild state against the agreed layout          | Treat every network input as unknown                 |
| [Room host](../../matchmaker.ts)                  | Membership, rules, input order and authoritative rounds                | [Transport](../../rooms.ts) supplies peers and time  |
| [Client connection](../../src/arenaConnection.ts) | Socket lifetime, handshake and decoding                                | Delivers typed events and accepts typed actions      |
| [Match session](../../src/matchSession.ts)        | Step a local game or follow a room, then smooth the result for drawing | One interface, so the screen never asks which it has |
| [Presentation](../../src/Match.vue)               | Map controls to intent, update Vue and [Three.js](../../src/view.ts)   | Render a derived pose without mutating network truth |
| [Map look](../../src/mapLook.ts)                  | Everything one map shows or plays differently                          | Client only. A definition names it and never imports |

Slipstream has its own [simulation](../../src/race/simulation.ts), [protocol](../../src/race/protocol.ts), [connection](../../src/race/connection.ts) and [host](../../raceRooms.ts). Its course uses Three.js curve and vector math in Node. Keep WebGL and scene construction in the race view.

## Where to make a change

For a new action, define what one tick does, decide how a tap survives between updates, validate the wire representation, then connect both keyboard and touch to the same intent. Decide how late joiners learn the result. A transient visual effect can be lost when a packet is skipped. State that affects the next decision must survive.

Keep related files together as features evolve. The [Oxlint overrides](../../.oxlintrc.json) check direct imports and globals in the named shared modules and directories, including `src/sim/` and `src/contracts/`. Extend those scopes when introducing a new shared root. Review indirect dependencies too. A rendering helper imported through a neutral utility can still break the server.
