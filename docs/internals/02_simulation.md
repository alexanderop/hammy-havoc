# Simulation and prediction

[Local play](../../src/matchSession.ts) accumulates elapsed time and advances fixed steps. The [room host](../../matchmaker.ts) advances multiple steps per broadcast. An input may span several steps or arrive between them.

- Model continuous movement as held state. Retain one-shot presses until consumed, then clear them. Check both a short tap and a held control when changing an input.
- Use tick time for game rules. Pass timestamps into room lifecycle decisions so a test can cross a timeout boundary with two explicit calls.
- [Prediction](../../src/prediction.ts) replays unacknowledged movement through the [shared movement code](../../src/prediction/movePilot.ts). Never feed a smoothing offset back into physics. Reset history at discontinuities such as respawn or entering a vehicle.
- Flight changes must agree across browser, host and prediction. Follow the [Rust verification procedure](../../rust/README.md) and keep the independent reference test useful.

For an issue that appears only under jitter, first replay the input and acknowledgement sequence in [the prediction suite](../../tests/prediction.test.ts). Use a two-client journey if the defect needs a real socket or browser input.

## Tuning arena bots

[ArenaBots](../../src/arenaBots.ts) produces one input per active bot. Local matches and the room host both use `Game.start` to choose a fresh bot seed each round. For a repeatable scenario use `new Game(options, undefined, seed)`. The seed controls bot choices only. For deterministic cosmetics and Fiesta deals at startup and respawn, pass a random source as the fourth argument, as in the [arena property](../../tests/arenaFuzz.ts). Human input is supplied separately. Pilot memory stays in the simulation and resets on death, human takeover and side changes.

| What to adjust                                             | Start here                                                                                                                                                                                                                           |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Difficulty, attention span, strafe and burst intervals     | [Tuning](../../src/sim/bots/tuning.ts)                                                                                                                                                                                               |
| What a bot can see, remember or infer from the tracker     | [Perception](../../src/sim/bots/perception.ts)                                                                                                                                                                                       |
| Opening routes, patrols, target tracking and attack timing | [On-foot decisions](../../src/sim/bots/foot.ts)                                                                                                                                                                                      |
| Cover, shield recovery and engagement distance             | [Movement](../../src/sim/bots/movement.ts)                                                                                                                                                                                           |
| Range preferences, swaps, grenades and melee               | [Weapons](../../src/sim/bots/weapons.ts)                                                                                                                                                                                             |
| Objective priorities and steering                          | [Passes and retrieval](../../src/sim/bots/objectives.ts), [flags](../../src/sim/bots/flags.ts), [Escort](../../src/sim/bots/escort.ts), [vehicles](../../src/sim/bots/vehicles.ts) and [route caching](../../src/sim/bots/routes.ts) |

Use `lead` to investigate a position, `visible` to respond immediately to danger, and `target` to attack after the reaction delay. Keep live enemy lookups in perception. Objectives, team pings and allied positions have their own rules. Sample tactical variation when a decision changes so increasing the render rate cannot change the odds.

1. Reproduce the behavior in [the bot tests](../../tests/arenaBots.test.ts) or the relevant mode suite. Run `pnpm bots:bench 42` before editing to record five short all-bot matches.
2. Change one decision or tuning value. Run `pnpm test tests/arenaBots.test.ts tests/combat.test.ts tests/navigation.test.ts` and the affected mode suite.
3. Repeat the same seed, then try another. The [scrimmage](../../tools/botScrimmage.ts) reports the first player damage, longest gap between damage events (including the opening and end), KOs and objective progress. A quiet interval can indicate a stuck pilot. A contested flag can take longer than the sample. Play a solo rematch to judge how the change feels.

## Campaign aliens

`/?campaign` opens the mission board. New missions are drawn and scripted with [the mission kit](../../CAMPAIGN.md). Open `/?campaign=proving-grounds` for the [Proving Grounds](../../src/campaign/provingGrounds.ts), a street with one bay per alien and a mixed Warband at the end. Bays stay calm until the player walks in and reset a few seconds after they leave. Pause for teleports, invulnerability, a freeze switch and a live readout of what each alien is thinking. `/?campaign=first-contact` opens the first mission.

Aliens are pilots with an `alien` record, so every weapon, blast and melee works on them unchanged. A mission sets its own head count through `roster` on the arena definition. The campaign runs locally and never enters the room protocol.

- **Settings → Alien Lab** or `/?campaign=lab` opens the [Alien Lab](../../src/campaign/lab/AlienLab.vue). The showcase plays every [routine](../../src/campaign/lab/routines.ts) at once. Inspect poses one alien with any action, speed, hit or gesture, in slow motion, and exports a filmstrip. The address bar keeps the settings, so a link reproduces a pose. Add a routine for each new behavior. The Proving Grounds menu has the same skeleton overlay for live fights, plus sight, destinations and game speed.
- [brain.ts](../../src/campaign/brain.ts) picks one action from what an alien knows. Keep it pure and give each new decision a [pose](../../src/campaign/stances.ts) and a shout.
- [minds.ts](../../src/campaign/minds.ts) owns sight, hearing, memory and spot selection. An alien never reads the live player position without a current sighting or sound.
- [alienView.ts](../../src/campaign/alienView.ts) turns an action into motion. Springs move between poses. Bodies move, stop, drop and fire. Keep the pause, because it makes the movement readable.
- [gait.ts](../../src/campaign/gait.ts) pins each foot to the ground until it steps, so starts, stops and turns never slide. [stances.ts](../../src/campaign/stances.ts) holds the poses, one gait per way of moving and the keyframes of each gesture. [gestures.ts](../../src/campaign/gestures.ts) says how long a gesture keeps the feet still. The simulation reads those times, so changing one changes the fight.
- [beasts.ts](../../src/campaign/beasts.ts) drives the aliens that do not fight like soldiers. [armour.ts](../../src/campaign/armour.ts) decides what a shield or plating lets through. Announce every heavy attack with `heat`, and leave an opening after it.
- A `slam` or `charge` commits an alien. While one Crusher is committed the brain holds its partner back, unless it is enraged. Keep that rule when adding a big attack, so the player only ever reads one tell at a time.
- A squad with a `zone` stays calm until the player enters it or shoots. [gates.ts](../../src/campaign/gates.ts) removes open gates from the terrain on both the simulation and the view, so routes and sight lines follow.
- Aliens fight the player only, unless a squad belongs to the wild `brood`. Then every alien picks the closest enemy it can see. `players[0]` is still what wakes a squad, so nobody fights before the player can watch.
- An Infected leaves a `husk`. A Nibbler that reaches it brings the body back. [husks.ts](../../src/campaign/husks.ts) decides which shots destroy it, on the tick they are fired.
- A vent hangs a full pilot below the ceiling. A body that starts any higher overlaps the roof block and gets pushed out on top of it, where nobody can reach it.
- [garage.ts](../../src/campaign/garage.ts) returns a buggy that is lost, stuck or wrecked, so no goal may ever need one.
- A squad marked `summoned` waits out of sight, then drops in, or comes through a vent or door, when its objective comes up. Add `&test` to a mission link to skip objectives from the pause menu, or `&act=2` to start at an act.
- [firstContact.ts](../../src/campaign/firstContact.ts) holds the map, squads and objectives. Each squad owns forward, fallback and last-stand ground, and losses move it back a stage. The minds fill that ground with a grid of firing positions, so check the result after moving a crate.
- Keep fights between 7 and 13 units. Beyond that the aliens are too small to read. Cover on their side stays low for the same reason. The campaign camera is narrower than the arena camera.
- Losing sight of the player runs a fixed sequence of pinning fire, a grenade and a new angle. Every alien has its own `nerve`, which spreads out reactions so a squad never moves as one.

Run `pnpm test tests/campaign.test.ts` after changing a rule or a spot. A fall returns the player to the checkpoint, resets the survivors and leaves the dead down.

## Slipstream racing lines

The [simulation](../../src/race/simulation.ts) resolves charge jumps, ride entry, exits and divider contact through [lines.ts](../../src/race/lines.ts). Local and hosted races use the same positions and race clock. Keep airborne pickup checks on the host. The renderer samples the same [current and ride profiles](../../src/race/tracks/definition.ts). The [finish replay](../../src/race/replay.ts) keeps a short client-side history on the last lap. Playback never rewinds the room or writes results.

On Normal, two bots respond to a fast human pace by attempting more drifts and tricks and opening the throttle earlier when behind. Hard enables this throughout. Both use the same vehicle speed limits and pickups as the player.

## Slipstream item pacing

[Track definitions](../../src/race/tracks/definition.ts) place item rows independently of boost pads. The [simulation](../../src/race/simulation.ts) compares crossing times within a tick and records the winner's position and gap. The [deck](../../src/race/powerDeck.ts) uses those values when the spin ends, checking current inventory and race-wide cooldowns before weighting the draw.

[Nintendo's update history](https://en-americas-support.nintendo.com/app/answers/detail/a_id/26098/~/how-to-update-mario-kart-8-deluxe) describes box regeneration. [Prima's guide](https://primagames.com/eguides/mario-kart-8-deluxe-eguide/how-to-drive/items) explains position at pickup. The Mario Kart Blog documents [timing restrictions](https://japan-mk.blog.jp/mk8dx.info-7) and [estimated odds](https://japan-mk.blog.jp/mk8dx/note4/prob.html). Slipstream uses its own row spacing, respawn interval, item combinations and weights for its eight-kart grid.
