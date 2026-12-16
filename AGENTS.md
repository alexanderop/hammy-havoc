# Hammy Havoc

Hammy Havoc is a Vue and Three.js arena game with local bots, online rooms, a map workshop and Slipstream racing. Protect responsive controls, fair multiplayer and smooth play on phones and high-refresh displays. A player should be able to practise offline and use the same skills online.

## Start here

Use pnpm, strict TypeScript and Vue `<script setup lang="ts">`. Keep the existing Prettier and type-aware Oxlint setup. Read the [glossary](docs/internals/00_glossary.md) and [ownership boundaries](docs/internals/01_architecture.md) when crossing subsystems. For setup and ports see [development](docs/operations/development.md).

| Changing                              | Read first                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------- |
| Game rules, movement or bots          | [Simulation](docs/internals/02_simulation.md) and [flight](rust/README.md)                  |
| Hosting, reconnect or wire format     | [Multiplayer](docs/internals/03_multiplayer.md) and [snapshot protocol](protocol/README.md) |
| Rendering, HUD or assets              | [Rendering](docs/internals/04_rendering.md) and [art](ART.md)                               |
| Map geometry or registration          | [Map invariants](docs/internals/05_maps.md) and [authoring](MAPS.md)                        |
| Tests, lint or CI                     | [Testing](docs/internals/06_testing.md)                                                     |
| Frame pacing or network cost          | [Performance](docs/internals/07_performance.md)                                             |
| Publishing or troubleshooting a build | [Deployment](docs/operations/deployment.md)                                                 |

## Check the affected paths

- **Authority.** Local play steps the shared simulation. Online play sends intent and displays validated server state. Keep predictions and interpolation out of scoring and collision decisions.
- **Ways in and out.** Check lobby and deep links, keyboard and touch, pause and resume, leave and rejoin. For a room change, consider host, guest, replacement bot and rematch. For settings, reload with an old or missing value.
- **Builds.** Pages has no room server. Keep local modes playable there. Preserve same-origin sockets on the Node build.
- **Lifetime.** Clean up listeners, timers, audio, animation frames, sockets and GPU resources when leaving. Re-enter the feature to check for duplicate input and stale callbacks.

## Working conventions

- Keep rules in shared TypeScript. Vue owns presentation and user intent. Network adapters own serialization and transport. Validate external data with the existing Valibot schemas. Keep Effect runtime setup at the server edge.
- Prefer inferred types and narrow unknown input. Explain a necessary assertion with a nearby `// SAFETY:` invariant. Lint exceptions need a specific rule and `-- reason`. Keep comments for constraints the code cannot express.
- Keep generated bindings and flight bytes in sync with their sources. Never hand-edit them. Avoid unrelated file moves, formatting and media changes.

## Proof before handoff

Run the smallest reproducer first. Use `pnpm check:changed` before handoff and select [additional checks](docs/internals/06_testing.md) for the surfaces affected. Run `pnpm check` for changes to shared rules or tooling. Report what passed, what remains unverified and how to reproduce a visible change. Keep screenshots, videos and one-off probes outside the tree unless they are deliverables.

Keep a regression test when a plausible player-facing failure or a costly compatibility, persistence or performance regression would otherwise get through. Extend the closest existing test first.

## Documentation

Keep player tasks in the [play guide](docs/user/gameplay.md) and [README](README.md), maintainer procedures in `docs/operations/` and cross-module decisions in `docs/internals/`. Correct outdated advice in place. Link to the authoritative implementation for values that change frequently.
