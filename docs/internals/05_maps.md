# Layout compatibility

[Registration](../../src/maps/registry.ts) makes a definition available to the server and client. [Compilation](../../src/maps/compiler.ts) must produce the same gameplay layout from the same selection in both processes. Give each simulation fresh mutable arrays. Keep decorative scenery out of definition imports.

The wire format reconstructs static data by slot. Reordering two pickups can put a valid timer on the wrong pickup. Review version and fingerprint coverage whenever changing order, geometry or mode-dependent layout. A moving footprint also needs a matching collision index revision on both sides.

Use the [authoring guide](../../MAPS.md) for the workshop and release steps. Run `pnpm maps:check`, then test the specific traversal affected. A connected navigation graph alone cannot demonstrate that a jump lands or a vehicle clears a turn.
