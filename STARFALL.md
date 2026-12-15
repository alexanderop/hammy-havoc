# Hammy Havoc · Starfall

*Every world deserves a way home.*

A single-player adventure across Aurelia. Target a first playthrough of **125 minutes** across four acts. These are design budgets, to be measured with new players. The campaign has its own geography. Keep the competitive maps, legacy rescue and their saves playable independently.

## Play the campaign

Run `pnpm dev`, open the local address and choose **Starfall**. The map at `/?starfall` contains all twelve missions. Start at Port Marigold for the story in order. The map also lets you jump to any mission for testing or replay. See the [controls and saves](README.md#starfall--the-aurelia-campaign). The rest of this document reveals the ending.

Missions 02–12 have 98 playable sections after the opening harbour. Each loads its own stretch of terrain and landing area. Route choices in the islands, canyon, city and garden rejoin the main story. The three rescue signals can be reached in any order. The crew acknowledges the first group you reach. Each mission has three permanent postcards.

**Timing.** The budgets below are creative targets. Two automated runs of missions 02–12 took about 85–86 minutes of simulation time with assisted navigation, normal movement speed, immediate interactions, optimal console inputs and no stops to search for postcards. The harbour is shorter than its eight-minute budget. A first-time human playthrough still needs timing.

**Verification.** Run `pnpm exec vitest run tests/marigold.test.ts tests/voyage.test.ts` for the simulations. Build with `pnpm build` before running `pnpm exec playwright test tests/marigold.pw.ts tests/voyage.pw.ts` for the desktop and phone journeys. The browser tests cover selected scenes. The simulation tests drive the routes from the reef through the ending.

## The promise

You are a hamster small enough to sleep in a flight helmet. By the end you will bring thousands of worlds home. Let the player feel that difference in scale by standing under an orbital elevator, walking along a carrier hull and looking up at an ocean held in the sky.

Aurelia is funny because the people who live there take their problems seriously. Start with a missing hatchling. End with the question the Curator cannot answer. If you keep everything exactly as it is forever, who gets to live there?

## The people

- **Reef Ranger** is a new arrival on the morning shift. Let the player do the talking through their choices and the character's posture.
- **Pip** is your best friend and the port's most optimistic pilot. He lends you his buggy on day one. When he goes missing, his terrible parking is the clue that he's nearby.
- **Princess Nova** is an engineer. By the time you board her prison ship she has already broken out. She can operate a machine or pilot a transport while you go somewhere she can't.
- **Captain Bramble** knows the name of every dockhand. He has already lost one home. When Nova proposes opening the ark, he wants his people safely away first.
- **Major Chomp** is a dinosaur in a spacesuit with a history of eating airlocks. A nuisance at home, a survivor of the collection and ultimately the one friend who can get through the last door.
- **The Curator** was built by a dying civilization to prevent extinction. It has preserved 4,712 worlds in perfect stasis. It genuinely believes that the Ranger needs its help.

## The journey

### Act I · Home

1. **Another Beautiful Morning · Port Marigold · 8 min.** Wake in the barracks. Follow Pip onto a sunlit coastal terrace. Learn to drive on an errand through the market, find a wandering hatchling, reunite it with the other five and take the jetpack course to the lighthouse. A shadow crosses the bay. Every radio goes silent.
2. **Trouble in Paradise · Emerald Archipelago · 10 min.** Fly with a rescue crew to a chain of jungle islands. Wade through shallows, drive the shoreline or take the path behind a waterfall to reach stranded crews. A wreck bridges two islands. See Nova's convoy disappear into a carrier from the extraction boat.
3. **Royal Trouble · Starfall · 11 min.** Board through a damaged cargo deck. See the hangar from a glass gallery before reaching it via a rotating gravity chamber and an exterior hull walk. Meet Nova at the controls. Among thousands of planetary coordinates she finds the next destination, Aurelia.

### Act II · Discovery

4. **Across the Red Sea · Scarlet Frontier · 12 min.** From the trading post see the orbital elevator beyond a canyon. Choose the aqueduct or a route through migrating animals and a moving sandstorm. Catch the industrial train from a buggy and ride it into the settlement built around a fallen engine.
5. **The Things We Buried · The Hollow · 10 min.** Descend from Lab 07 into a luminous subterranean ocean. Let abandoned equipment, a recording about Chomp and drops of water rising from the floor do the storytelling. Discover the first evidence of other captured worlds. Hear the Curator promise safety.
6. **City of a Million Lights · Meridian · 12 min.** Travel from rainy street markets to elevated transit, then climb the rooftop gardens to the communications tower. From above the clouds, watch the districts go dark one by one. Then the stars disappear.

### Act III · The fall

7. **The Long Night · White Horizon · 9 min.** Take a mountain railway with Bramble, shelter in an ice cave and follow the glow of a geothermal plant through a blizzard. Restore the observatory. Learn why the captain fears losing another home and how extraction might be reversed. The port sends a distress call.
8. **When Mountains Rise · The Broken Coast · 13 min.** Revisit Port Marigold. Boats float above the market and the lighthouse tears away. Drive the morning route in reverse until the road rises, jet between suspended buildings, then fly through the remains of the coast. Chomp joins the evacuation.
9. **No One Left Behind · The Graveyard · 10 min.** Find Pip among rotating wrecks, dock at a passenger ship and cross a gap in zero gravity. Recover the captain's vessel. The morning crew report six hatchlings aboard. Nova finds a way inside the ark.

### Act IV · The impossible

10. **The Garden of Lost Worlds · Celestial Garden · 12 min.** Enter an artificial sky beneath an inverted forest. Follow a waterfall upward to a suspended ocean. Meet families who have lived here for generations. Recognize the lighthouse far across the exhibits. Leave room to wander.
11. **The Last Exhibit · Infinite Museum · 10 min.** Wake in the opening barracks. Watch the same cup spill, the same gull pass and Pip offer the same greeting. Break the loop by changing the morning routine. The Curator offers permanent safety. Nova asks what could ever happen here again. Open the collection.
12. **Bring Them Home · The Great Release · 8 min.** Escape through fragments of earlier worlds. At the sealed exit, let silence hang before Chomp eats the airlock. Pilot the shuttle alongside the freed fleet. Land by the lighthouse. Weeks later, explore a port under repair. Six hatchlings pass the buggy. One turns back and sits beside you.

## Mission 01 · Design sheet

![Pip on the terrace outside the barracks, with the market and lighthouse across the water](Port-Marigold.jpg)

**Opening mission.** Select Port Marigold on the mission map or use `/?marigold`. Tune the market pier and Ranger HQ, then listen to a third station that should not exist. Three optional postcards tell stories from the harbour. Pip, Bramble, the market keeper and the stranger on the radio have [spoken English dialogue](Marigold-Voices.mp3) with subtitles. Continue to the Emerald Archipelago after the radio check.

**The test** — Can a player describe the route home and remember one of its residents before anything goes wrong?

| First play budget | Player experience | What comes back later |
| --- | --- | --- |
| 0–1 min | Wake to Pip's call. Frame the lighthouse in the barracks doorway. Step out and hear the harbour open up. | The museum repeats this morning. |
| 1–3 min | Meet Pip, borrow the buggy, follow the harbour road and cross a bridge. Let the player stop and look around. | The same road folds into the sky in act III. |
| 3–5 min | Leave the buggy at the market. Find the sixth hatchling, coax it out and bring it back to the others. | The player cares how many made it aboard. |
| 5–7 min | Use a short training run to learn the jetpack. See the route just travelled from the lighthouse. | The same move gets the player off the broken road. |
| 7–8 min | Check in with Bramble. Break the morning soundscape, sweep a shadow across the bay and reveal the approaching ship. | This is the last ordinary morning. |

Build a readable coastal route with a sheltered starting room, a working quay, striped awnings, a bridge, an open yard and a red-and-cream beacon. Keep the landmark visible between buildings. Put side stories off the main path. Never make a player wait for a line to finish before they can act.

## Direction

- **Light** — Honey and turquoise at home, jade in the islands, violet inside the carrier, rust in the frontier, luminous teal in the caves, rainy magenta in Meridian, polar blue in the north. Drain the warmth from the coast when the ark arrives. Restore it in the final shot.
- **Sound** — A simple home melody, brass for the Rangers, piano for Nova, low brass for Chomp and an artificial choir for the Curator. Bring those voices together for the escape. Give environmental sound space between cues. Subtitle dialogue and important sound cues.
- **Movement** — Teach one new way to move in a safe situation, reward experimentation and let the player apply it under pressure later. Preserve control during spectacle. Make longer films skippable.
- **Choice** — Support different routes and acknowledge arrival order. Reward curiosity with local stories, postcards and cosmetic unlocks. Save at safe transitions and allow mission replay.
- **Production** — Prove the port at playable scale first. Test navigation without instructions, time the actual route, check touch and desktop controls, then build out the other missions. Add authoring tools for recurring needs such as routes, dialogue triggers and camera cues. Stream distant scenery and use simpler models where profiling warrants it. Keep multiplayer independent.
