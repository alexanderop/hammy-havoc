# Rendering and resource lifetime

[RenderMotion](../../src/renderMotion.ts) derives a display pose between ticks. [Local prediction](../../src/prediction.ts) can move the displayed pilot ahead of the last acknowledgement. Targeting, scoring and the next simulation step must still see authoritative state. Snap discontinuous changes such as teleports instead of drawing a path through solid geometry.

Keep high-frequency transforms inside the view. Update Vue when the displayed value changes. Reuse geometry and materials where ownership is clear, and dispose resources when their last owner goes away. Verify a second match after leaving the first. Duplicate callbacks, repeated sounds and accumulating GPU allocations often surface on re-entry.

For a new model, check near and far detail, zoom, silhouettes against the sky and how the HUD reads on touch screens. Build gameplay props such as pads, crates, cover and gates with the [prop kit](../../src/propKit.ts). It merges each prop into one draw with the Blender gear material, per-part finishes, emissive trim and baked contact shading. See [asset conventions](../../ART.md) and [frame budgets](07_performance.md).

## Reusing the Splash Club renderer

[World](../../src/world.ts) owns map lifetime and forwards the [graphics profile](../../src/graphics.ts). Keep the shared [basin depth](../../src/wading.ts) in terrain data. Foot movement, traces, pickups and the submerged mesh use this same field. The surface wave is cosmetic. Include new depth parameters in the layout fingerprint and bump the map version.

- [Planar reflection](../../src/rendering/planarReflection.ts) captures layer 1 for both the coast and the pool. Enable that layer only on the backdrop, lights and fixed scenery. Keep the water itself out of its own reflection. Follow the view's scheduling flag, resize the target with the profile, and dispose it with the world.
- [Clear water](../../src/rendering/water.ts) exposes a shared wave function for the surface and refracted floor. Feed it presentation events through `disturb`. [Wet tracks](../../src/rendering/traces.ts) uses bounded instanced batches for spray and fading prints.
- [Local light](../../src/rendering/daylight.ts) bakes a small, static proxy scene of colored bounce surfaces. Keep actors and destructible objects out of it. [Ground maps](../../src/rendering/ground.ts) use deck UVs for baked contact shading, light and wet patches. [Finishes](../../src/rendering/finishes.ts) batch decorative pieces by physical material.
- Each map has one `grade` in its [look](../../src/mapLook.ts): light colours and scale, colour balance, a tone table, depth haze and tinted contact shading. [Atmosphere](../../src/atmosphere.ts) applies the lights, and the existing final pass in [optics](../../src/optics.ts) applies the rest without extra passes. The grade tests compare both team colours in sun and shade against an ungraded render. Keep haze starting beyond close combat range. The final pass leaves HUD graphics untouched.

## Weathered surfaces

[Weathered](../../src/rendering/weathered.ts) turns merged [shapes](../../src/shapes.ts) into stone or metal without UVs. It projects a tiling scan in world space, reads relief from the same scan and adds stains, footing dirt and wet highlights. Pass a [cover map](../../src/maps/stormhold/cover.ts) baked from the collision blocks. It darkens skylight under roofs, keeps rain and puddles outside and culls [raindrops](../../src/maps/stormhold/weather.ts). [Stormhold](../../src/maps/stormhold/scenery.ts) is the working example. Lean profiles drop relief and the planar reflection.

Stormhold keeps the single shadow map on Ultra. Shadow cascades cost it about a third of its frame rate. On this dark map [effects](../../src/effects.ts) also lets each shot light nearby walls and armor through the shared flash light.

## Mission rooms

[RoomView](../../src/campaign/roomView.ts) dresses the plain blocks of a room with parts from the [Wreck kit](../../ART.md#blender-models). [kitParts.ts](../../src/campaign/kitParts.ts) batches them per part and per 36 m of map, so anything out of view is skipped. [PropView](../../src/campaign/propView.ts) draws the set pieces a story places. Their solid parts are plain `prop` blocks that the mission compiler adds, so the simulation never waits for a model. Batches of heavy parts switch to their reduced meshes 24 m away, except for landmarks that are mostly seen from far off. Metal indoors carries a small reflection map of its own. Without it, curved walls would mirror the sky. Four real lights move to the lamps closest to the player, and the final pass keeps its usual lift out of the shadows.

[shore.ts](../../src/campaign/shore.ts) builds the `shore` look from scanned stone and sand, the kit's cliffs and plant cards. [SceneView](../../src/campaign/sceneView.ts) dims the lights to the room the player stands in and owns the torch. The torch exists only on maps with a roof, because each extra light costs every material.

[Swarm](../../src/campaign/swarm.ts) draws all Nibblers in at most ten batches. Each keeps joints of its own, so [critter.ts](../../src/campaign/critter.ts) stays the only place that moves them.

## Combat feedback

[Effects](../../src/effects.ts) uses the delivered shot endpoint for [surface classification](../../src/impacts.ts) and [floor marks](../../src/groundMarks.ts). Keep the flash offset separate from the hit position. Tune materials and weapon flares in [impact profiles](../../src/impactProfiles.ts). Reuse the bounded [spark pool](../../src/sparkPool.ts) for bursts.

Create each shader variant before [optics](../../src/optics.ts) compiles the scene. A batch that starts empty still needs the attributes it will use during play, including instance colours. Check first use in a fresh match as well as sustained fire. A first-hit compilation stall can disappear from a warmed benchmark.

## Match presentation

[Cinematic](../../src/cinematic.ts) picks the finale subject and camera path. Match.vue keeps drawing a calmed copy of the final tick after the winner is decided, and stops after a short while. The finale must not step the simulation, read live input or run before `winner` is set. The [intro card](../../src/MatchIntro.vue) ignores pointers and shows only the map, mode and goal. `View.cinematicFocus` reports the subject distance and is 0 during play. The final pass in [optics](../../src/optics.ts) uses it for finale depth of field: it softens only scenery well behind the subject and fades in as the reveal settles. Taps that land on the subject or anything nearer carry no weight, so the winner's silhouette stays crisp with no halo. Gameplay skips the branch entirely, so play pays no extra samples, and the effect adds no render target. Reduced profiles (Competitive and Mobile) and reduced motion keep the finale sharp.

## Living environments

[Ambient](../../src/ambient.ts) holds each arena's biome: wind heading and speed, drifting motes, cloud or leaf shade, grass and pennants. Cove, Sunspire and Splash Club own their environments and have no entry. [World](../../src/world.ts) creates one shared `breeze` and passes it to scenery, so grass, plant beds, flags and motes gust together. Use [`sway`](../../src/ambientView.ts) for new vegetation instead of a private wind uniform.

- Ambient time advances only with drawn frames and at most 0.1 s per frame, so a pause never jumps the scenery. Reduced motion freezes it and hides the motes.
- Motes fade inside 2.2 m of the lens and wrap around the camera, so one small batch fills any map. Lean profiles keep 40% of them.
- Shade multiplies the ground floor only and must leave at least about 75% of the light. The tests check this in pixels.
