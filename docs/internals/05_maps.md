# Layout compatibility

[Registration](../../src/maps/registry.ts) makes a definition available to the server and client. [Compilation](../../src/maps/compiler.ts) must produce the same gameplay layout from the same selection in both processes. Give each simulation fresh mutable arrays. Keep decorative scenery out of definition imports.

The wire format reconstructs static data by slot. Reordering two pickups can put a valid timer on the wrong pickup. Review version and fingerprint coverage whenever changing order, geometry or mode-dependent layout. A moving footprint also needs a matching collision index revision on both sides.

[Cover slots](../../src/maps/cover.ts) follow authored block order. The room sends an integrity percentage per slot, including on join and reconnect. [Destruction](../../src/sim/destruction.ts) resolves a volley against one set of walls. At the end of the tick it replaces broken cover, reindexes terrain for navigation, and resolves reactor chains one wave at a time. Settling dropped flags and resetting on the Escort side swap happen in the shared game loop.

The client applies the same terrain projection before movement prediction. [Cover models](../../src/coverModel.ts) stay separate from baked scenery. Keep debris cosmetic and bounded. A late join restores damage and rubble silently. Ship client and room server together when the snapshot contract changes.

Use the [authoring guide](../../MAPS.md) for the workshop and release steps. Run `pnpm maps:check`, then test the specific traversal affected. A connected navigation graph alone cannot demonstrate that a jump lands or a vehicle clears a turn.
