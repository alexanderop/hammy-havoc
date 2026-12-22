# Making maps

## Start with a playable draft

Run `pnpm dev`, open `/?editor` and drag either member of a mirrored pair. The fields use metres. Each pair rotates 180 degrees around the centre. Stairs follow the positive Z edge of the first piece and rotate with its partner. Moving a pair outside the area that fits stairs removes them. Undo restores the previous pair.

Choose a mode and player count to see the actual starts, pickups, vehicles and routes. The dashed lines show possible walking paths to the centre or the opposing flag. **Test with bots** uses the current selection. **Check all layouts** stops on the first failure and selects that configuration. Check again after changing the draft.

The browser keeps one local draft. Export a copy before switching projects or clearing site data. Import accepts a format 1 JSON plan up to 32 KiB with at most 32 pairs. A valid file can still fail gameplay checks. The workshop edits the freight template. Sunspire's terrain, roads and scripted events are authored in TypeScript.

## Place breakable cover

Choose **Cover material** on a pair without stairs. A dashed outline marks the pair. Change **Ground routes** to **After destruction** to preview gaps, low rubble and the resulting walking paths. Playtests still start with intact cover. **Permanent** restores fixed cover. Existing plans without a material still load. The workshop checks routes, pickup support and spawn protection both before and after all breakable pieces fail.

In an arena definition, set a ground block's optional `breakable` field to a [supported material](src/maps/cover.ts). A pair in a freight plan uses the same field. Protect stairs, spawn screens, vehicle bays and pickup supports. Put a fragile panel across an optional shortcut and keep a permanent route around it. Test the opening from both sides with bots. Bump the map version when changing a material or its placement.

## Add a freight arena

1. Create a folder under [src/maps](src/maps) and put the exported `yard.json` there. Keep [Switchyard](src/maps/switchyard) as a working reference.
2. Add a `definition.ts` beside the plan. Use a unique, permanent URL ID and an initial version of 1.

   ```ts
   import { freightYard, readYard } from '../freight.ts'
   import yard from './yard.json' with { type: 'json' }

   export const depot = freightYard('depot', 'Depot', 1, readYard(yard))
   ```

3. Import the definition and add it to `arenas` in [registry.ts](src/maps/registry.ts). The factory reuses the freight preview. Set `preview` and `backdrop` on your definition for custom art in [public/art](public/art).
4. The factory uses the Switchyard look. To dress the map differently, set `look` to the name of any folder with a `look.ts`. See [Give it a look](#give-it-a-look).
5. Run `pnpm maps:check`. Try `/?map=depot` in a duel and with eight players. Check sight lines from both ends, stairs, vehicle exits, pickup access and frame times. Try two browsers in a room using the production build.

## Give it a look

A map is two files. `definition.ts` holds the rules and runs on the server. `look.ts` holds what players see and hear, and only the client loads it. The `look` field of a definition names the folder.

```ts
import { courtyard } from '../../courtyard'
import type { MapLook } from '../../mapLook'
import { look as ember } from '../ember/look'

export const look: MapLook = {
  ...ember,
  scenery: courtyard({ kit: 1 }),
  center: 'Dry well',
  hint: 'The tunnel comes out behind the well',
}
```

- `courtyard` dresses any arrangement of blocks. Use `court` when the map builds its own scenery under a panorama.
- [MapLook](src/mapLook.ts) lists every field: light and colour, particles, footsteps, impacts, callouts, sound and draw distance. If a map needs something new, add an optional field there and read it in shared code. The `hammy/no-map-checks` lint rule rejects `look === 'depot'`.
- Nothing has to be registered. `pnpm test tests/mapLook.test.ts` fails if a definition names a look that does not exist.

## Get the sizes right

Open `/?map=zoo` for the Movement Zoo. It lines up every ledge, gap, launch pad, cover height, doorway and distance. Build with the numbers in [reach.ts](src/maps/reach.ts). [The reach test](tests/reach.test.ts) measures each one in the simulation, so a movement change that breaks existing maps fails there first.

## Make a new kind of map

The [definition](src/maps/definition.ts) owns sizing, starts, mode availability, cover, pickups and feature choices. [Skyfall](src/maps/skyfall/definition.ts) uses the [square kit](src/maps/square.ts). [Sunspire](src/maps/sunspire/definition.ts) supplies a rectangular height field, gates, barriers and aircraft. New kinds of terrain or scenery may need rendering and navigation support. Keep graphics dependencies out of the registry so the server can load it.

[Splash Club](src/maps/splash/definition.ts) keeps the pool fixed while the outer galleries grow. Set `features.onFoot` to omit vehicle spawns. The optional `water(x, z, radius)` function returns a positive value inside shallow water for footsteps and ripples. Share its dimensions with the [renderer](src/maps/splash/water.ts). A block with a `launch` velocity propels a pilot when their feet reach its top and their center enters the footprint. Give the block a `bottom` above pilot head height for a passable lane underneath. [Movement tests](tests/splash.test.ts) exercise both paths.

[Hamster Heaven](src/maps/heaven/definition.ts) uses enclosed, one-way launch lanes over a walkable underpass. [Canopy](src/maps/canopy/definition.ts) gives the same bridge both stair and mushroom approaches. Run the traversal tests after changing the movement constants. A valid ground route alone cannot prove a launch will reach its landing.

[Frostline](src/maps/frostline/definition.ts) sets `blocks.suspended` to remove the implicit floor. Author every lower deck as a solid with `h: 0` and a negative `bottom`. Ground navigation treats the gaps as obstacles. Keep the [upper routes](src/maps/frostline/route.ts) and [traversal tests](tests/frostline.test.ts) in sync with bridge entrances and drops.

[Overdrive](src/maps/overdrive/definition.ts) uses `track` blocks for vehicle ramps. Keep each elevation change within 0.245 m and ensure the leading edge of a vehicle touches only one new step per tick. The simulation tests drive the figure eight in several arena sizes. [Pit gates](src/maps/overdrive/shutters.ts) derive their positions from pilots, vehicles and dropped flags. Both the simulation and the client update the collision index when a gate changes.

- X and Z are horizontal. Y is height. Radius and depth are half extents. A block's `h` is its top elevation, and `bottom` creates overhead clearance.
- Keep generation deterministic. The [compiler](src/maps/compiler.ts) creates independent collision data for each simulation and view. Supply fresh arrays and objects. Keep stable ordering for pads, vehicles and systems.
- Give moving structures unique IDs. Rebuild the [spatial index](src/spatial.ts) after changing footprints or adding or removing blocks. Vertical-only moves can reuse it. The ground route planner tracks index revisions. Flight and driving use separate steering.
- For large height fields, use [terrain tiles](src/terrainTiles.ts). Adjacent tiles share edge samples at both detail levels. All tiles are built at load time. Measure startup and memory before increasing the terrain substantially.

[Bloomworks](src/maps/bloomworks/definition.ts) supports only Escort. The rail function maps metres travelled to cart positions. Both the scenery and the simulation use it. The compiler includes the route in the layout fingerprint. Run [the Escort tests](tests/escort.test.ts) to check the rail, spawn bays, launch pads, class abilities and two-round scoring. Use `pnpm exec playwright test tests/escort.pw.ts` after building to exercise the class picker and an online room.

## Verify and release

- `pnpm maps:check` exercises the registered layouts, spawn routes, bot captures, collision queries, tile seams and room serialization. `pnpm check` also runs formatting, lint, type checks and the complete unit suite.
- Run `pnpm build` then `pnpm exec playwright test tests/workshop.pw.ts tests/flags.pw.ts` for the workshop and live rooms. Run `pnpm test:fps` on an idle hardware GPU.
- `pnpm maps:bench 1200` simulates one full room per map and mode. Compare the 99th percentile batch time with the 33.33 ms update budget. Payload sizes are uncompressed. The synthetic collision test checks identical hits against a full scan. This measures simulation and serialization on one machine and excludes sockets, clients and rendering.
- Increase the map version when changing gameplay geometry, slot order or rules. The client checks the ID, version, roster, mode and a content fingerprint at join. The fingerprint catches accidental mismatches. Clients cannot supply terrain. Each update carries the dynamic state needed to recover after a dropped update.
- Deploy the client and Node server together. Reload older clients when the [room protocol](src/roomProtocol.ts) changes. Browser drafts stay offline until reviewed, registered and deployed.

## Slipstream circuits

1. Start with [Sunflower Speedway](src/race/tracks/sunflowerSpeedway/definition.ts). Give your [definition](src/race/tracks/definition.ts) a unique permanent ID and version. Keep the grid on a straight with the first point at the line. Points are X, height and Z in metres. The spline closes automatically.
2. Add the definition to the [registry](src/race/tracks/registry.ts). This enables solo and hosted single races, the garage preview and the minimap. Supply a loop in `public/score/<id>.mp3`. Cup order lives in [grandPrix.ts](src/race/grandPrix.ts).
3. Use `plan` to place named sections and boost pad anchors by lap fraction. It adds the opening item row. Pass the remaining rows separately with `row(distanceInMetres)` for singles or `row(distanceInMetres, doubleLane)` for a stacked pair in one lane. Start the sections at zero in increasing order. Place other features relative to those anchors in metres. Negative lateral offsets go left. Width intervals specify half-width with 24 m transitions. Mark an open edge with side −1 or 1, or omit the side to open both. Call `clearLandings` after adding ramps to clear generated ground pickups.
4. Use [Willow Creek](src/race/tracks/willowCreek/definition.ts) for a broken deck with a right-hand bypass. Keep the strip wide enough for a kart and test both routes. [Inferno Foundry](src/race/tracks/infernoFoundry/definition.ts) shows how to place presses. The server and renderer sample their height from the same clock.
5. For custom landmarks, register a scene builder in the [client scenery table](src/race/tracks/scenery.ts). Use [mount and scatter](src/race/trackKit/props.ts) to align geometry to the road. Put interactive geometry in the shared layout. The [compiler](src/race/tracks/compiler.ts) can run in Node without a renderer.
6. Run `pnpm dev` and open `/?track-studio&track=willow-creek`. Scrub by distance or jump to a named section. Orbit, zoom and pan in **Free camera**. **Drive with bots** follows the first seat in driver view. The green dots suggest an apex line and the red dots mark road limits. Check sight lines from a low camera and review draw calls and triangles. Press **H** to hide or restore the panel. **Save PNG** exports just the canvas. Studio controls are temporary. Edit the TypeScript definition to save layout changes.
7. Run `pnpm tracks:check` for seam and clearance samples, placement checks, timed jumps, bot races at all difficulties and room validation. The report shows a seeded Normal race with section speeds, falls and hits. Inspect landmarks and landing visibility in Studio as well. Run `pnpm build && pnpm exec playwright test tests/slipstream.pw.ts` for the garage, rooms and touch controls.

[Aurora Run](src/race/tracks/auroraRun/definition.ts) shows a split deck, moving current, rides and small ramps. The compiler widens each side of the fork around a central gap. Keep pickups on the usable deck and test the approach and merge on both sides. Mark a gate with `aerial` to require height for its stacked pair. A `final` kicker opens only on the last lap. Test that a boosted kart has time to land before the line.

Increase the circuit version when changing gameplay geometry or pickup order. Ship the client and host together. Older clients need a reload when the [race protocol](src/race/protocol.ts) or catalogue changes.
