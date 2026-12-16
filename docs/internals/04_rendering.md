# Rendering and resource lifetime

[RenderMotion](../../src/renderMotion.ts) derives a display pose between ticks. [Local prediction](../../src/prediction.ts) can move the displayed pilot ahead of the last acknowledgement. Targeting, scoring and the next simulation step must still see authoritative state. Snap discontinuous changes such as teleports instead of drawing a path through solid geometry.

Keep high-frequency transforms inside the view. Update Vue when the displayed value changes. Reuse geometry and materials where ownership is clear, and dispose resources when their last owner goes away. Verify a second match after leaving the first. Duplicate callbacks, repeated sounds and accumulating GPU allocations often surface on re-entry.

For a new model, check near and far detail, zoom, silhouettes against the sky and how the HUD reads on touch screens. See [asset conventions](../../ART.md) and [frame budgets](07_performance.md).
