# Hammy Havoc

[Play now](https://alexanderop.github.io/hammy-havoc/) · [Sunspire Basin](https://alexanderop.github.io/hammy-havoc/?map=sunspire) · [Campaign](https://alexanderop.github.io/hammy-havoc/?campaign) · [Orbital escape](https://alexanderop.github.io/hammy-havoc/?escape)

Three.js and Vue arena game with one customizable Reef Ranger, five arenas, four competitive modes, the twelve-mission Starfall adventure and the original alien rescue. Choose 2–8 total players in the lobby. Solo play fills the other slots with bots. In an online room, each friend replaces a bot and leaving restores a bot.

## Judas × Heartbeat

[![Watch Lady Gaga and the Reef Ranger make the heart gesture side by side](Judas-vs-Heartbeat.jpg)](https://alexanderop.github.io/hammy-havoc/Judas-vs-Heartbeat-with-song.mp4)

**[▶ Watch with “Judas” by Lady Gaga · 15 seconds](https://alexanderop.github.io/hammy-havoc/Judas-vs-Heartbeat-with-song.mp4)** · [Download MP4 (27 MB)](Judas-vs-Heartbeat-with-song.mp4?raw=true)

The [original music video](https://www.youtube.com/watch?v=wagn8Wrmzuc&t=102s) plays on the left and the Reef Ranger dances on the right. To try Heartbeat in a match, stand still and press **B** or tap the music note. The in-game dance has its own beat.

## Play

The GitHub Pages edition includes all five arenas with bots, the campaign and the Locker. For online rooms, run the Node server described below. The Pages workflow tests and publishes the static build on every push to `main`. Run `pnpm build:pages` to produce the same static files locally.

Use Node 24 (as in CI) or Node 22.18+ with pnpm so Oxlint can load the TypeScript rules. Run `pnpm install` and `pnpm dev`, then open the local address Vite prints. The browser needs WebGL 2.

- Cycle Ranger colors with the arrows or click the portrait to open the Locker. In the Locker, select Idle, Run or Fly, drag the model to rotate it, and tap it to hop. With the model focused you can also use Left and Right to turn and Space to hop. Settings changes your display name and sensitivity. Stats and preferences stay in your browser.
- Open **Locker → Gear** to inspect all eight models. Use the chevrons to cycle through them. Drag or press Left and Right to rotate, or tap the model for a quarter turn. Select Idle to return to the pilot. Previewing gear leaves your match equipment unchanged.
- Free for All awards a point per knockout. The first player to 10 wins. In Zone Control, stay in the center below three units of altitude without opponents to score one point per second. Reach 30 points to win. Free for All and Zone Control have a three-minute limit. At timeout the highest score wins, with knockouts breaking ties.
- Click the arena to capture the mouse. Move with WASD, aim with the mouse, fire with left click or F, tap **Space** to jump without using fuel, and tap **Shift** to dash. Keep holding **Shift + W** after the dash to sprint. Aiming or firing brings you back to running speed. Hold Tab for scores and use Escape for the menu. If mouse capture is unavailable, drag to aim or use the arrow keys.
- Press **B** while standing still or tap the music note on touchscreens to start [Heartbeat](Ranger-Heartbeat.mp4). Your camera turns to face you and other players see the dance. The beat plays locally. Press **B** again, move, or use equipment to stop and return to your previous view.
- Keep **Space** or the touch **Fly** button held after takeoff for up to 1.5 seconds of jetpack thrust. Tap just before landing to jump again or just after stepping off a ledge to catch yourself. Split the tank into short bursts to cross gaps or slow a fall. Fuel only returns on landing. A drained pack takes two seconds on the ground to refill. Release and press again to launch.
- Touch players use the left stick to move, swipe to aim, and use the crosshair to fire. Tap the up arrow to jump or hold it to fly. Tap the chevrons to dash or keep them pressed while moving forward to sprint.

## Capture the Flag

[Start a Sunspire flag match](https://alexanderop.github.io/hammy-havoc/?mode=ctf) or select **Capture the Flag** on any arena. Choose 2v2, 3v3 or 4v4. Red and Blue each have a home stand. The first team to three captures wins. The team ahead at six minutes also wins. A tie starts one minute of sudden death, then a draw if nobody scores.

- Touch the enemy flag to steal it. Follow the **Home** marker back to your stand. Your own flag must be home to score.
- A knockout or disconnect drops the flag. A defender can touch it to return it, an attacker can pick it back up, and an unattended flag returns in 15 seconds.
- Drive through a flag with a Riptide or Manta to collect it. Kestrels can escort carriers, but cannot transport flags. Friendly fire is disabled for teammates and their occupied vehicles.
- The HUD marks teammates in mint and shows when to intercept or escort a carrier. Hold **Tab** for teams, captures and knockouts.
- In online rooms, human players normally join the less populated team. The ride-with-host option requests the host’s side when a slot is open. Bots fill vacant slots and can drive, operate a turret, switch seats and fly.

## Sunspire shortcuts and barriers

In any arena match on Sunspire, run over the gold chevrons leaving either base to launch down the valley. On foot, enter a turquoise ring on the outer road to skip across midfield on that flank. If the exit is occupied, it waits until the path is clear.

Approach the lit console near the inner end of either steel bridge. Press **E** or tap **Raise barrier** to close the middle road for ten seconds. The wall blocks vehicles, sight and shots. It needs a clear road to activate and takes 20 seconds to recharge. Jet over it or detour beneath the bridge.

## Exploring Sunspire

Start a match on **Sunspire Basin**, open **Pause → Waypoint** and pick one of eleven destinations. Resume to see the direction and distance. Select **Off** to hide it. On foot, press **E** or tap the action prompt to interact.

- Pick **East crossing** or **West crossing** to meet six hatchlings. Drive a Riptide past them and watch the last one turn around. The herd is harmless. If a saucer marks your buggy, drive out of the mint circle within 2.6 seconds to avoid a short ride. Crew pickups are disabled in Capture the Flag.
- Visit either **sky port** to reach a floating island 38 m up. The green pad refills your supplies and the cyan pad returns you to the valley. Flag carriers cannot launch. Look for three golden crabs across the map. Each player keeps their own collection until the round ends, including through respawns.
- Play the recording in **Lab 07**, visit the vending machine at **Orbital Gas**, search the wreck of the **S.S. Crumble** or ride the **Dust Mine** lift. The **Lucky Claw** wheel gives a 30-second glow without affecting scores.
- Watch for warning rings near **Gorilla Gulch** and moving sand when players cluster on the outer roads. At **King Clack Lake**, the giant crab briefly grabs visitors and retreats underwater.
- **Basin radio** announces events. Follow meteor smoke or the delivery robot to find a supply crate. Look for an eclipse, a rolling dust front and a tornado that lifts empty buggies. Free for All also has a 12-second low-gravity window. The jetpack still uses fuel.

Choose **Invasion** on Sunspire or open `/?mode=invasion`. The first player to down six saucers wins. Red circles warn of a pulse that launches anyone standing below a saucer. Knockouts only break ties at the three-minute limit. This mode is separate from the solo campaign.

The [Sunspire roadmap](SUNSPIRE-ROADMAP.md) lists all 33 features, the original estimates and remaining playtest questions.

## Starfall · The Aurelia campaign

Choose **Starfall** in the lobby or open `/?starfall`. Begin with **Another Beautiful Morning** to meet Pip and learn your way around the port. The [four-act campaign guide](STARFALL.md) contains spoilers. **Campaign** still opens the original alien rescue with its own save.

The mission map lets you play any chapter, continue from its last checkpoint or replay a finished mission. For a direct start use `/?starfall=1` through `/?starfall=12`. The shortcut `/?marigold` also opens the first chapter. Progress stays in this browser. Each mission has three gold postcards. Find six, twelve and eighteen to unlock new shuttle and HUD colors. Read the cards again on the mission map.

[Listen to the Port Marigold cast](Marigold-Voices.mp3). The campaign includes English voices and subtitles. Click, tap or press a movement key to enable audio on a direct visit. The sound switch mutes the voices. Music and the competitive announcer have separate controls.

### Getting around

- **WASD** moves, **Shift** boosts, **E** interacts and **Esc** pauses. Click the scene to use the mouse or turn with the arrow keys. Press **F** to face your destination. From mission 02, hold **F** while moving to follow the route.
- **W/S** drives and reverses the buggy. **A/D** steers. Use **Space** to jump or climb. In flight, release thrust to descend. The gold marker guides you to the next hoop.
- In the harbour, reunite the hatchling with its family and jet to the lighthouse. Tune the radio with **← / →** until all ten signal bars light up. Press **E** to receive a message. Leaving mid-flight or during the radio check resumes at the launch pad.
- From the islands onward, pick a route at a fork. Find the three mint signals at rescue sites in any order, then return to the gold marker. Use **Q** or hold the mouse button to pulse collectors. Face a collector for a stronger pulse. Move out of red circles.
- At a console use **1–4** or **← / →** and **E**. **R** replays a memory sequence. Outside consoles, **R** retries the current section. Replaying a mission keeps its postcards.
- On touchscreens, drag on the left to move and the right to look. Tap prompts and hold the on-screen flight, guide or pulse controls.

## Alien campaign

Choose **Campaign** to board the Starfall in first person and rescue Princess Nova from the aliens. A new run opens with [the royal convoy ambush](public/film/starfall.mp4). Press **Esc** or choose **Skip intro** to go straight to the airlock. You can pause the film with Space or the on-screen control. If your browser blocks automatic playback, choose **Play intro**.

Resuming a saved run or retrying a room skips the movie. **Settings → Replay campaign intro** plays it without changing your checkpoint.

The captain and Princess Nova speak over the radio, with subtitles even when sound is muted. The lobby's Announcer switch controls competitive callouts separately. If you enter directly at `/?campaign`, click the arena to enable audio and capture the mouse.

Listen for the aliens between transmissions. Skitters warn one another and scatter when a leader falls. Wraiths bank into low passes. A Titan raises its arms before a shockwave. The voices follow the speaker in stereo and the captions stay on when you mute the game.

Each compartment has a different way forward. The radio and the objective in the upper left tell you what to do. Passing through a blast door resupplies you and saves your progress.

1. Clear the **Airlock**. Press Shift or tap Dash to crash into a scout or reflect incoming plasma. A successful hit shortens the cooldown, so you can chain dashes. Steer during a slide, push back to brake or dash in the air to stop a fall. Watch for Skitters crouching before a leap, especially while you reload.
2. Choose a **Cryo Bay** passage. The left ring gives you Arc, which chains a dash hit to a nearby alien. The right ring gives you Guard, which restores shields on a hit or parry. Pass the next door to save the upgrade.
3. Shoot both orange locks in **Engineering**. Time each overload to catch nearby aliens in the discharge.
4. In **Hull Breach**, hold Space or the touch flight button while moving across the gap. Fly through the glowing ring to launch toward Security and refill your shields. Release to land. An emergency tether brings you back if you fall.
5. Defeat the Titan in **Security**. Jump over its shockwave or dash into it to send it back.
6. In the **Hangar**, defeat the guards and the squad dropped by the alien ship. Once a red circle locks onto your position, bait the Titan into it and dash clear before the countdown ends. Approach the front of Nova’s pod to free her.

7. Launch the shuttle in **Orbital escape**. Steer with WASD, arrows or the mouse. Fly through blue rings for speed and shields. Missing an opening in a red field costs 40% of your shield. Hold Space or click to fire at interceptors, then break both shield drones and the carrier core. Shift rolls through incoming plasma. With touch, drag to steer and double tap to roll. The shuttle fires automatically on touch devices.

The shuttle saves at the start of each of three sectors. You can try it separately at `/?escape` without changing the campaign save.

[**Bring Them Home**](Bring-Them-Home.mp3) plays in the lobby and during the shuttle escape. If the lobby opens quietly, click, tap or press a key to start playback. Use **Settings → Lobby & campaign music** to turn it off without muting sound effects. Listen for the Port Marigold melody on piano at 1:01. The [score and renderer](tools/score/README.md) generate both the in-game loop and the full track.

The music changes with the action and drops under voices. Turn it off independently in Settings. Death restarts the current encounter. The pause menu lets you retry, restart or leave. Selecting **Campaign** again resumes your last compartment or flight sector in this browser. Finishing the rescue resets your next run to the airlock.

Select **Outdoor missions** from the campaign menu or open `/?invasion` to play the original missions. They have a separate save. Clear each squad to advance automatically.

- **Low Tide** starts on Tidebreak Cove. Green Skitters scatter when their squad takes a loss. Purple Wraiths strafe above the inlet.
- **Dust Run** crosses Sunspire Basin. The Manta lets one pilot drive and fire. The first Titan guards the far outpost.
- **Blackout** runs along the east side of Neon Heights to a final Titan encounter in the courtyard. Watch for the orange ring and use the jetpack to clear it.

## Reef Ranger

The Reef Ranger is the only playable pilot. Mix ten armor colors with six helmets in the Locker for 60 looks. Try Classic, Mohawk, Crown, Sprout, Propeller or Lucky Duck. Your browser saves the combination. Older costume saves start with Reef paint and the Classic helmet.

Press V during a match to switch between the gloves and the full third-person view. Everyone in a room can choose their own look. Capture the Flag uses red and blue armor, with your paint on the ear trim. The scoreboard shows each player's chosen colors and helmet.

## Arena routes

The player count sets the map size before each match. On the four square maps, duels use a 60 × 60 arena, the default four-player layout is 84 × 84, and eight players get 116 × 116. The game remembers your preferred count. Larger layouts add flanking routes, cover and pickup pads around the central arena. The host sets the online room size for the entire round, so the terrain stays put when friends join or leave.

The radar shows opponents within 24 units. Nameplates also require a clear view. Flying above the cover can reveal opponents sooner.

**Sunspire Basin** is a long sandstone valley. Pick it after Tidebreak Cove or open `/?map=sunspire` to preselect it. The field grows from 172 × 236 for a duel to 192 × 256 with four players and 232 × 296 with eight. The red and blue outposts mark the ends of the valley.

- Facing the valley from either end, take the right stairs to a glowing gate. Walk into the beam to reach the ridge above the side road. The left stairs lead to the Comet pickup.
- [**Major Chomp**](Sunspire-Chomp.jpg) patrols the middle in arena matches, including Capture the Flag. The lime radar marker tracks him. Within 23 m, he sends a giant spotted egg toward the nearest exposed player or bot. Move outside the pink ring or jet up before impact. A hit bounces you up and costs 55 shield or health points. An occupied vehicle takes one 60-point hit to the hull. Defeat him to clear the crossing for 22 seconds. He hatches again without awarding match points.
- Follow the cyan Kestrel sign past the right stairs to the [aircraft pad](Sunspire-Kestrel.jpg). The [view from above](Sunspire-Flight.jpg) shows the roads between the outposts.
- Take the center road for the shortest run. Follow the orange reflectors for the outer loop through the cliff tunnels. The six turning turbines mark the flanks.
- On the inner roads, drive or fly low under the steel bridges. Jet up from the sandstone shelves for a resupply on either deck.
- The match starts in first person unless you have already saved a camera preference.

**Tidebreak Cove** opens in first person unless you've already set a camera preference. Cross the shallow inlet on foot or fly above the rocks. In Zone Control the capture point sits in the middle of the water. The glowing offshore relay is a landmark you can use to get your bearings. It and the sea stacks sit outside the arena.

The other three maps have four stairways each. Walk up the marked steps to reach raised cover while saving jetpack fuel. The low perimeter rail marks the edge of play. The scenery beyond it is decorative.

- **Skyfall Isles** has rooftop landing marks, a suspended ring and wind turbines. The inner sniper pads sit on terraces.
- **Ember Canyon** has stepped sandstone bluffs and a rock arch. Follow the tire tracks around the mesas to flank the center.
- **Neon Heights** has illuminated stairs and elevated signs. The two tallest towers in the arena overlook opposite corners.

## Reading a fight

The reticle flashes orange when its center ray reaches a vulnerable opponent. A brief X confirms a hit. A red arc points toward incoming damage and turns as you look around. The equipment panel shows one segment per remaining charge and fills during reload. A fresh tap in the final 80 milliseconds of the firing cooldown queues one shot at the next legal instant. Holding fire keeps the same cadence.

With sound enabled, incoming hits take priority over distant fights. Left and right follow your camera. You can hear footsteps change to splashes in the shallows, and the loudest sounds briefly push the ambient audio into the background. The lobby sound toggle controls all game audio.

Open **Settings → Preview** beside **Announcer** to hear the six voice lines. Each KO gives you five seconds to earn the next call. The sequence goes from Kill to Double Kill, Multi Kill, Ultra Kill, Unstoppable and finally Total Havoc for six or more. Dying resets the count. Only your own KOs trigger the voice in solo and online matches. If you knock out multiple opponents at once, you hear the highest call. Switch **Announcer** off to keep the on-screen callouts and other sounds.

## Vehicles

Two parking areas on each map have an orange **Riptide** and a violet **Manta**. Look for their colored diamonds on the radar. Walk up to a vehicle and press **E** or tap the boarding prompt. Press **E** again to exit. If a pickup is within reach it takes priority.

- **Riptide** seats three. Board in order as driver, rear gunner and front passenger. The gunner controls the rear turret independently. The passenger can look around and carry the flag. Press **Q** or tap the seat button to take an open position. An empty driver seat takes priority.
- Hold **W** to drive toward the camera heading, **S** to brake and reverse, and **A/D** to steer to either side. Release the throttle to coast. Hold **Space** or the touch **Brake** button while turning to swing the tail out, then release to regain traction. Hold **Shift** to boost.
- **Manta** seats one. Strafe with A and D while aiming and firing. Hold Shift while moving forward to boost. Boosting interrupts Manta fire. The Riptide gunner can keep firing through a boost.
- **Kestrel** is a single-seat aircraft on Sunspire Basin. Follow the cyan arrows to the right of either outpost as you face the valley. Press **E** to board. Steer with the mouse, use **WASD** to move and release to brake into a hover.
  - **Space** climbs up to 66 m. **C** descends. Look around freely in level flight.
  - Hold **W + Shift** to boost. Look up to climb or down to dive. **Space** and **C** override the angle of your view.
  - Tap **Q** in open air to roll right, or **A + Q** to roll left. On touch, steer to either side and tap **Roll**. Allow 2.4 seconds between rolls.
  - Use **left click** for pulse fire and **right click** to launch one rocket toward the crosshair. Rockets reload in 2.5 seconds, independently of pulse heat. Release boost to fire. On touch screens use the up and down arrows for altitude and tap the rocket icon to launch.
- All vehicles use a chase camera, have a hull meter and need to cool after sustained fire. A wreck ejects any surviving riders and returns to its parking spot after ten seconds once the spot is clear. On touch screens use the stick, drag to aim, and use the on-screen seat and exit buttons.

For a quick ride together, create an online room and take the Riptide driver seat. Friends can check **Ride with host** when entering the code. The first gets the rear seat and the next gets the passenger seat. If the car is full they start on foot. Choose at least three players for a full crew, or 3v3 or larger in Capture the Flag. In Free for All and Zone Control, riders score individually and bots can pilot Mantas. In Capture the Flag, only teammates can share a vehicle.

## Arena equipment

The red and gold **Firefly Launcher** appears on two red-orange pads along the central approach. Its rockets travel through the scene and burst on impact. Nearby pilots and vehicles take splash damage, including the player who fired. Cover blocks the blast.

Press **V** to switch between the shoulder camera and first-person view. Your preference stays on this device. Blue shields flare on impact. Orange sparks and a warning indicate a break. Getting hit interrupts zoom.

Each pilot starts with **90 shield and 60 health**. Recharge starts after **three seconds** without damage if you still have full health and more than half your shield. Otherwise it takes **five seconds**. The thin line under the shield counts down the wait. Listen for the rising tone and the chime when it fills. An empty shield takes two seconds to refill. Health starts recovering ten seconds after the last hit. Even a hit absorbed entirely by your shield restarts both timers.

A flash at the edge of the visor shows the direction of a hit. Watch for an amber warning at low shield and a red pulse when it breaks. The pilot calls out a break and recovery when the radio is free. Turn off **Announcer** in Settings to silence pilot reactions and awards while keeping warning tones. The shield icon beside the critical health warning shows how long until the shield starts to recharge.

Against a fully recovered pilot, the Pulse Carbine breaks the shield on hit seven and knocks them out on hit eleven. The Pip Pistol breaks it on hit four. A precision hit can finish the duel on hit five, or seven body hits will do it. Bots use the same damage and firing intervals at every difficulty. See the [combat balance notes](COMBAT-BALANCE.md) for measured duels and recovery tests.

You spawn with the Pulse Carbine, Pip Pistol, two bouncing grenades and one sticky grenade. You can carry two weapons. Colored diamonds on the radar mark the shared equipment pads. Stand close to a floating pickup and press **E** to replace your current slot. The blue-violet Nova Sword appears in the center. The orange Popcorn Shotgun and mint Comet Sniper appear on opposite sides in pairs. Green supply crates refill reserves and grenades. Sword pads return after 25 seconds and other pads after 16 seconds.

| Key | Action |
| --- | --- |
| Q or scroll wheel | Switch slots |
| R | Reload the active slot |
| Right mouse or Z | Hold or toggle zoom, up to 4× on the sniper |
| G | Throw the current grenade |
| H | Switch between bounce and sticky |
| C | Strike with the equipped weapon, even when empty |
| Left click or F | Fire, or lunge with the sword |

The **Pip Pistol** fires once per tap. Release and tap again for each shot. **C** interrupts a reload and lowers the scope. The strike lands 0.15 seconds into the swing, so an opponent can duck behind cover. All eight weapons share the same melee reach and timing. A quick strike costs no ammo, including with the Nova Sword.

Pick up the lime **Flux Pistol** with **E**. Tap fire for a quick bolt or hold for 0.85 seconds until the green ring fills. Release to send a tracking bolt that strips a shield or disables a vehicle for 1.8 seconds. The amber arc shows heat. A full charge costs four units and opens the cooling fins for 1.25 seconds. Switch with **Q** to follow up while the pistol cools. **R** refills the cell.

Look for the pink **Starbloom** pads on the flanks, near the bases in Sunspire Basin or in the ship’s Cryo Bay. Press **E** to pick one up. When the seven brackets turn orange, hold fire. Each crystal curves toward the opponent you aimed at. Pink diamonds show how many are stuck. Land seven within 1.15 seconds for a burst that can knock out a fully shielded Ranger. A late dash or a turn behind cover can break tracking. Each petal on the model holds three shots. Press **R** to grow them back.

The **Nova Sword** starts with six charges. Its brackets turn orange and point inward when a lunge is available. Press fire to commit to a short dash and sweep. Opponents can sidestep or move behind cover before contact. Only a connected strike spends a charge. Two opposing swings can clash and bounce apart without draining either sword. When the light goes out, **C** still works.

Each ranged weapon has its own sight. Try **Q** to switch from the carbine’s open 1.5× sight to the pistol’s circular 1.9× scope. The shotgun keeps a wide 1.3× view, the launcher uses a 1.55× targeting frame, and the sniper has a graduated 4× scope. The sword stays unzoomed.

On touch screens use the swap, reload, zoom, camera and grenade selector buttons. Tap a pickup prompt to collect it. The grenade and crossed swords buttons trigger a throw and quick melee.

## Host an online game

Run `pnpm build` then `pnpm start` from this folder. The Node process serves both the game and WebSockets on port 3000 or the PORT environment variable. Other devices on a trusted network can use the host machine's LAN address and port if local firewall settings allow.

Choose **Online → Create room**. The round starts immediately. Share the five-character code and the game URL. Friends choose **Online → Join with room code** on the same server. Bot difficulty in rooms is Normal. An online menu leaves the match running. Rooms close when everyone leaves or the round ends.

For internet hosting use a single persistent Node process with the project files, dependencies and built dist folder. Route HTTPS and WebSocket upgrades for /arena to that process. Static hosting alone supports only solo play. Room codes are temporary invitations. The prototype uses in-memory rooms with no accounts, matchmaking, reconnect or cross-server persistence.

## Checking frame rate

Press **F3** during a match or shuttle flight to show FPS and the slowest frame in the last sample. You can also [start with the counter enabled](https://alexanderop.github.io/hammy-havoc/?fps). The counter measures game frames about once a second. Pausing resets the sample. The renderer can reduce internal resolution under sustained load and gradually recover after five smooth seconds.

When the browser delivers high-refresh frames, the game automatically targets **120 FPS**. Seeing 120 distinct frames per second requires a display running at 120 Hz or higher and a browser that allows that rate. Local matches interpolate movement between 60 Hz simulation steps, keeping combat timing unchanged.

Online rooms broadcast 30 updates per second. The renderer buffers about 50 ms of movement for other pilots on foot to smooth out uneven delivery. Your own look input stays live. If updates stop, remote pilots hold their last known position. Teleports, respawns and seat changes appear immediately.

[Watch the movement comparison](Ranger-Movement.mp4) for a 60 FPS replay of the same strafe, jump and turn in Ember Canyon with simulated network jitter.

[Compare Ranger footwork](Ranger-Footwork.mp4) in a 60 FPS replay of the same walk, jog, run, lateral cuts and squad stop. The close and distant models share the same poses. Each pilot has a consistent stride timing and lead foot.

At high refresh, matches cap the internal image at 1.28 megapixels (0.94 in Sunspire arena matches with six or more players), stagger shadows and reflections, and reduce contact shading and multisampling. Distant vehicles and pilots use simplified models on high-refresh displays and regain their full detail when you approach or zoom in. At 60 Hz the usual 2.35 megapixel cap and effects remain available.

### Running the 120 FPS regression test

Run `pnpm test:fps` on an idle machine with a hardware GPU. It builds the production game and runs the same performance cases included in `pnpm e2e`. Use `pnpm exec playwright install chromium` to install the test browser if needed.

- Chromium runs one scene at a time at 1440 × 900 CSS pixels with device scale factor 2. The report includes the GPU and actual render size.
- After warm-up, each of the five arenas, the Starfall opening and the shuttle gets six seconds of scripted play. The tests move, fire, zoom and swap in matches and steer through gates in flight. A separate Sunspire 4v4 case boards a vehicle and drives with seven active bots.
- The strict run disables the browser frame cap and reads one pixel after each rendered frame to wait for GPU completion. Every rolling 120-frame window must finish in one second or less. At least 99% of frames must finish within 8.33 ms (1/120 s), and every measured frame must stay within the previous 16.67 ms budget (1/60 s). The test rejects software rendering. Other workloads and OS pauses can affect the result.
- Run `FPS_DISPLAY=1 pnpm test:fps` to report normal browser pacing without forced GPU synchronization. Display mode is diagnostic and leaves the timing thresholds off.
- The GitHub Pages workflow runs the timing logic and an eight-player simulation budget test with `pnpm test`. The rendering benchmark requires a GPU and runs separately from the hosted CPU checks.

## Verification

Valibot checks multiplayer messages and saved settings at runtime. The server bounds movement and keeps quick button presses until the next simulation step. The client closes the connection if a room sends a malformed snapshot. Invalid saved values fall back individually so a broken preference leaves valid checkpoints intact.

- `pnpm check` runs formatting checks, linting, type checking and the unit tests. The Pages workflow runs these checks before publishing.
- `pnpm format:check` checks the source, tests and configuration with Prettier. Use `pnpm format` to apply the formatting.
- `pnpm lint` runs type-aware Oxlint with strict Unicorn rules for array callbacks, event listeners, error handling and control flow. TypeScript filenames use camelCase and Vue components use PascalCase. Use `pnpm lint:fix` to apply safe fixes.
- Oxlint also enforces 14 [anti-slop rules](https://github.com/dmmulroy/anti-slop/tree/63dbb09f73438e550a6991dc6d778f979ffbf183). Prefer narrowing or a typed initializer. If a cast is necessary, add a nearby `// SAFETY:` comment explaining the invariant. Chained assertions remain errors even with a comment.
- `pnpm typecheck` checks the Vue components, simulation, server, configuration, vendored lint rules and tests with `vue-tsc`.
- `pnpm test` exercises the shared simulation.
- `pnpm build` checks TypeScript and creates the production site.
- After building, `pnpm e2e` starts a test server on port 3912 and runs Playwright in Chromium. If needed, install Chromium with `pnpm exec playwright install chromium`.

The art directory contains the WebP lobby assets and match skies. ART.md records the built-in generation prompts and which assets came from each sheet. The in-match models, terrain and particle systems are rendered in Three.js.
