# Sunspire Basin · Feature roadmap and playtest guide

**All 33 ideas have a first playable version.** The tables preserve the original ROI estimates for 22 encounters and places and 11 atmospheric details. They describe the scope of each prototype. The player reactions and retention benefits still need testing.

## First playtest route

1. Open `/?map=sunspire`, start Free for All and choose **Pause → Waypoint → East crossing**. Take a Riptide along the outer road. Look back for the sixth hatchling. Compare what the driver, passengers and someone joining late see.
2. Visit the center. Watch the saucer collect Major Chomp and count the three rings before he hatches. Listen for Basin radio with sound enabled, then repeat with sound muted and check the captions.
3. Pick **East sky port**. Use **E** or tap the prompt to launch, refill and return. Look for golden crabs on the east island, inside Lab 07 and at the top of the Dust Mine lift. A second player should still see all three.
4. Stay for the weather cycle. Meteors arrive 12 and 150 seconds into each three-minute cycle. Low gravity starts at 38 seconds in Free for All, the eclipse at 65, the dust front at 93 and the tornado at 121. Check landing and visibility during transitions.
5. Start `/?mode=invasion` and race the bots to six saucers. In Capture the Flag, check that a carrier cannot use a sky port and that the UFO leaves occupied buggies alone.

See the [controls and locations](README.md#exploring-sunspire), [simulation checks](tests/valley.test.ts) and [browser checks](tests/valley.pw.ts). The [event schedule](src/valley.ts) and [site positions](src/valleySites.ts) are shared by the room and local game.

## How to read the ranking

ROI here means **expected player value per developer day**. These are planning estimates for one developer using the current game. There is no player survey, revenue forecast or measured retention lift behind the numbers.

**ROI = fun × reach ÷ developer days**, rounded to one decimal. Higher scores come first, with shorter builds winning ties. Effort covers the first playable version and basic tests. Original voice recording, polished art and wider balance testing need separate estimates.

- **Fun** ranges from 1 for a small visual improvement to 3 for a memorable moment and 5 for a story players might retell.
- **Reach** is 1 for a hidden or optional interaction, 2 for a route or group, and 3 for an event most players could notice in a round.
- **P0** marked the original first five days. **P1** and **P2** marked later experiments in descending priority.

I ranked gameplay and scenery separately. A short visual task can score highly without giving players a new reason to explore. The UFO has two rows because moving an NPC and moving a whole crew have different costs. The crew estimate assumes the UFO already exists.

## Encounters, events and places

| Rank | Priority | Idea | Fun | Reach | Days | ROI | First playable version |
| ---: | :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| 1 | P0 | **Hatchling stampede** | 5 | 3 | 2 | 7.5 | Send six tiny suited dinosaurs across the outer road as traffic approaches. Have one chase the last buggy for a few seconds. |
| 2 | P0 | **Glowing dinosaur nest** | 3 | 2 | 1 | 6.0 | Surround the existing egg with cracked shells. Light them up in sequence during the final three seconds before Chomp returns. |
| 3 | P1 | **UFO steals Major Chomp** | 5 | 3 | 2.5 | 6.0 | On defeat, beam Chomp up and return him on his 22-second hatch timer. Leave pilots and occupied vehicles in control. |
| 4 | P1 | **Low gravity** | 4 | 3 | 2.5 | 4.8 | Try one announced 12-second window in Free for All. Keep the jetpack fuel limit and test landings after gravity returns. |
| 5 | P1 | **Meteor shower** | 5 | 3 | 3.5 | 4.3 | Mark three impact zones on side roads. Leave temporary smoking decals and one contested resupply. Keep the roads passable. |
| 6 | P1 | **Solar eclipse** | 3 | 3 | 2.5 | 3.6 | Dim the sun for 15 seconds. Let runway lights and suit trim glow while team colors stay legible. |
| 7 | P1 | **Floating islands** | 5 | 2 | 3 | 3.3 | Place two small shelves at 35–45 m with resupply and return pads. Add a launch route from each side for players without a Kestrel. |
| 8 | P1 | **Lost delivery robot** | 4 | 2 | 2.5 | 3.2 | Send a supply bot around the outer loop. It occasionally drops a pickup and drives off apologizing. |
| 9 | P1 | **Golden crabs** | 3 | 2 | 2 | 3.0 | Hide three per round at landmark locations. Start with a local collection count and no combat bonus. |
| 10 | P2 | **Sandstorm** | 3 | 3 | 3.5 | 2.6 | Sweep one side road with dusty wind and headlights. Verify that bots and human players have equivalent visibility. |
| 11 | P2 | **Alien gas station** | 3 | 2 | 2.5 | 2.4 | Add a roadside stop with a sputtering sign and a vending machine that dispenses a refill. |
| 12 | P2 | **Space penguins** | 3 | 2 | 3 | 2.0 | Have a small flock flee passing buggies at the airstrips. Keep the runway clear. |
| 13 | P2 | **Giant sandworm** | 5 | 2 | 5 | 2.0 | Telegraph a breach with a moving sand ridge when players cluster on an outer road. Keep Chomp’s central territory clear. |
| 14 | P2 | **Alien invasion** | 4 | 3 | 6 | 2.0 | Reuse the UFO art for a short saucer wave. Start with a separate mode so the wave cannot decide a flag match. |
| 15 | P2 | **Space tornado** | 4 | 3 | 7 | 1.7 | Start with debris and empty vehicles. Test recovery and camera comfort before lifting occupied cars. |
| 16 | P2 | **Secret dinosaur laboratory** | 4 | 2 | 5 | 1.6 | Build a small room off an existing tunnel with a broken containment pod and a recording explaining Chomp’s escape. |
| 17 | P2 | **UFO takes a crew** | 5 | 2 | 7 | 1.4 | After the Chomp version, test an avoidable beam that lifts one occupied Riptide and sets it down nearby. Preserve all seats and exclude flag carriers. |
| 18 | P2 | **Space gorilla** | 4 | 2 | 6 | 1.3 | Give a cave guardian a short chase route and a clearly signaled boulder toss. Check vehicle escape routes. |
| 19 | P2 | **Crashed spaceship** | 3 | 2 | 5 | 1.2 | Open one wreck with two exits and a rare pickup. Test sightlines and bot navigation inside. |
| 20 | P2 | **Abandoned mine** | 4 | 2 | 8 | 1.0 | Start with one working lift and a mine cart. Moving platforms need synchronized riders, collision and bot paths. |
| 21 | P2 | **Giant king crab** | 4 | 2 | 9 | 0.9 | Create a lake and a retreating boss. The lake, grab animation and player recovery make this a large standalone project. |
| 22 | P2 | **Space casino** | 2 | 1 | 4 | 0.5 | Try a wheel with cosmetic outcomes first. Random combat advantages would make close matches harder to read. |

## Atmosphere and map details

| Rank | Priority | Idea | Fun | Reach | Days | ROI | First playable version |
| ---: | :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| 1 | P0 | **Event announcer** | 4 | 3 | 1 | 12.0 | Start with three captioned lines and a short sound cue. Respect mute settings and give match calls priority. Record voices after playtesting. |
| 2 | P1 | **Spaceship flybys** | 3 | 3 | 1 | 9.0 | Reuse a distant shuttle silhouette and a fading trail to draw eyes toward an event. |
| 3 | P1 | **Glowing cave plants** | 2 | 2 | 0.5 | 8.0 | Use luminous mushrooms to mark the two tunnel exits. |
| 4 | P1 | **Holographic ads** | 2 | 2 | 0.5 | 8.0 | Rotate silly local ads at the outposts. Try “Chomp Insurance • Eggs excluded.” |
| 5 | P1 | **Dust devils** | 2 | 3 | 1 | 6.0 | Move a few small dust curls along the roads without blocking vision. |
| 6 | P1 | **Space whale** | 4 | 3 | 2 | 6.0 | Give a giant silhouette one slow pass behind the turbines. Keep it outside playable airspace. |
| 7 | P2 | **Alien birds** | 2 | 2 | 1 | 4.0 | Loop a small flock above the cliffs and scatter when a plane approaches. |
| 8 | P2 | **Flags, cables and beacon lights** | 2 | 2 | 1 | 4.0 | Animate a few outpost props to show wind direction and make each base easier to spot. |
| 9 | P2 | **Tire tracks and footprints** | 2 | 2 | 2 | 2.0 | Use short-lived marks near the local camera and cap their count on phones. |
| 10 | P2 | **Repair robots** | 2 | 2 | 2 | 2.0 | Animate tiny mechanics around parked vehicles. Let them scurry away on boarding. |
| 11 | P2 | **Breakable roadside props** | 3 | 2 | 3.5 | 1.7 | Start with signs and fences. Only add cover-changing crates after testing shared destruction and reset timing. |

## Verification so far

- The simulation tests cover shared events, personal collection counts, the lift and sky ports in rooms of two, four and eight, late obstructions at the UFO landing point, and the six-saucer win condition. The Dust Run campaign has its own check for invisible arena obstacles.
- In the desktop GPU test on an Apple M4 Pro, the 99th percentile frame times were 6.5 ms in Sunspire and 7.9 ms in the 4v4 driving run. Both passed the 8.33 ms target. The test samples six seconds per route. It does not cover every weather event, physical phones or a full room of human players.
- In one four-player Invasion simulation with the human slot idle, a bot won in 25 seconds. Check whether a new player has enough time to learn the objective before changing the score limit.

## How to decide whether to keep it

Run six short rounds with at least four human testers, rotating Free for All, Zone Control and Capture the Flag. Compare a round with the new events against the previous build in each mode. Alternate which version goes first. These are proposed decision thresholds for a small playtest.

- **Memorable** — After the rounds, ask “What stood out?” Keep the stampede if at least three of four testers mention it unprompted and at least two want to see it again.
- **Discoverable** — If fewer than three notice the herd, move the crossing or change the cue. If they notice it but dislike repetition, reduce the frequency.
- **Fair** — The herd should stay harmless. Crews should be able to dodge the beam, retain their seats and land clear of obstructions. Check both bases and room sizes of two, four and eight. Have one player join mid-event to check timing.
- **Smooth** — Run `pnpm test` and compare the same eight-player flight and driving routes on this build and the previous build using the F3 frame meter. Investigate sustained drops below the [60 FPS minimum](src/performance.ts) on a device that meets it in the baseline.

Use the results to adjust event timing, placement and visual detail. Test touch controls on a physical phone as well as a desktop before deciding whether to increase event frequency.
