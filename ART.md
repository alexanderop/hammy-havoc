# Art

The built-in image generation tool used the supplied hamster as reference for the costume art. WebP exports live in public/art. File 0 is the crab. Files 1 to 4 are the four quadrants of the costume sheet. Maps 0 to 2 are the three strips of the arena illustration.

## Splash Club

The [map card](public/art/splash-club.webp) is a render of the [playable court](src/maps/splash/scenery.ts). The [submerged floor](src/maps/splash/water.ts) follows [the same depths as movement](src/wading.ts). The deck uses a repeating four-tile ceramic normal texture in `public/art/glaze.ktx2` (linear UASTC with mipmaps), procedural roughness, contact shading and a painted light map. The [resort](src/maps/splash/resort.ts) is built as material batches. The [Pool Day screenshots](https://cs16forge.com/maps/fy/fy_pool_day/) were a visual reference for the poolside theme. The layout and scenery are original.

## Dusk Tracker

The [Dusk Tracker model](src/duskTracker.ts) adds a faceted silver fox mask, chest plates, scarf and a split cloth cape to the common pilot rig. The cape moves with stride, turning and flight and hides while seated. The distant model batches the simplified mask and mantle with the body.

## Reef Ranger

[Suit.blend](art/Suit.blend) contains the armor and two helmet shells. Classic uses the sealed Sentinel shell with a mirrored amber visor and olive Reef paint by default. The other five helmets use the open shell, animated ears and backpack claws. [ranger.ts](src/ranger.ts) attaches the armor to the same joints for the Locker and matches. [plating.ts](src/plating.ts) shapes the reflective glass over each shell.

The [Live Fire lineup](https://www.youtube.com/watch?v=WO-rW2pdaiA&t=19s) and [third-person multiplayer footage](https://www.youtube.com/watch?v=XbLJ9eHW61Y&t=10s) informed the Ranger’s longer stride, shoulder width and camera framing. The hips sit halfway up the 2.74-unit standing body. The helmet takes up roughly one sixth of its height. Ears and hats are cosmetic. All paints and helmet designs share the dimensions in `src/rangerFit.ts`.

## Dual wield

[Halo 2 paired gameplay](https://www.youtube.com/watch?v=n_xu03P15Qw&t=9s) informed the clear space between the two silhouettes and the independent firing rhythms. Both hands use the game’s existing Blender models. Each first-person rig animates its own grip, display, recoil and reload. The third-person Ranger solves each wrist independently. The matching colors on the reticle, equipment readout and touch controls identify each hand.

## isles

Wide landscape 16:9 edge-to-edge premium sunny anime game background illustration for a sky island arena. No characters, no text, no UI. Gorgeous saturated azure to light turquoise blue open sky, massive billowing creamy white cumulus clouds with blue shadows and thin wispy curving jet trails. Scenic distant floating green cliff islands with thin waterfalls evaporating into a sea of fluffy clouds below. At middle left edge (x=10% y=50%) a medium floating island with stylized white futuristic outpost with orange panels, satellite dish, orange wind flags, a few round vivid green trees. Another spectacular floating hill with sci-fi tower at far right. Tiny distant islands in center, small flock of birds, bright warm sunlight from upper left. Lower 20 percent of the picture is a very close lush bright chartreuse grassy ledge with little yellow & white daisy flowers and a few rocks, extending all across the bottom, horizon of grass at 80% height. Leave center left open with bright sky, clouds. Layered atmospheric perspective. High quality polished hand painted Japanese animation game splash background with clean crisp chunky shapes, delicious sunlit color, optimistic, vivid. No platforms in foreground. No border no logo.

## crab

An isolated full body playable character key art cutout, transparent. Reimagine this exact adorable golden and white round cheeked hamster in its lobster-red crab onesie from the provided reference as the star of an exceptionally polished high budget anime cartoon 3D action game. A gorgeous premium 3D cel shaded render with soft gradients, strong sculptural depth, warm soft ambient occlusion, thin dark reddish outline, sparkling highlights and warm sunlit top left rim. A ridiculously cute chubby chibi hero, standing upright in confident wide action stance facing viewer turned slightly to viewer's RIGHT, both tiny paws holding a chunky futuristic toy-like white and dark navy sci-fi blaster with luminous cyan energy highlights and orange trim diagonally across his lower belly, muzzle extending to the viewer's right slightly up. Keep entire sweet face visible above. Large round shiny brown-black eyes with white glints, small pink nose, pink rosy cheeks, happy open cat smile with tiny tongue, whiskers, fluffy cream cheeks. Bright scarlet glossy padded crab hood with two little black bead eyes, two thin bouncy red antennae tipped with red beads, big round tan mouse ears sticking out, red crab pincers on back pack each side, cream belly, two little red boot feet. Clear distinct silhouette. Charming, heroic and funny. Full view from antennae to toes, centered, fills square frame, no clipping. No ground or shadow, no pedestal, no letters, no watermark.

## skins

Transparent background square 2 by 2 sprite sheet of FOUR different costumes of this exact adorable hamster character, one complete separate character centered in each quadrant with clear margins, no crossing the center lines. Premium polished 3D cel shaded anime chibi game key art with smooth gradients, strong sculptural depth, warm ambient occlusion, thin dark outline, sparkling highlights and sunlight from top left. All four are the same cute golden and white chubby hamster, glossy dark eyes, pink cheeks, happy smiling mouth. Each wearing a different plush animal onesie hood. Each standing up facing viewer, slightly turned to viewer's RIGHT, posing heroically, both paws holding a chunky white and navy futuristic toy-like sci-fi blaster with glowing cyan accents across lower belly, muzzle pointing to viewer's right. Top left: mint green dinosaur hood with orange spines. Top right: purple ninja cat hood with pointy ears and yellow scarf. Bottom left: bubblegum pink bunny hood long ears. Bottom right: blue shark onesie hood with fin and little white teeth around face. Full body head to toe including ears, equally sized. No pedestal, no ground, no labels, no text.

## maps

Create a single square sheet of THREE panoramic anime arena environment illustrations, stacked vertically three equal-height horizontal strips each exactly one third of the image height. NO margins NO borders NO words NO characters. Each strip has a separate gorgeous landscape showing a different multiplayer map viewed from slightly above. Polished vibrant anime cel shaded 3D game environments, bold volumes, high contrast, sunshine and shadows, clean details. Top third: Floating grassy sky islands over clouds with beautiful futuristic white buildings with orange accent panels and antenna and orange flags, bridges, bright green trees, azure blue sky, waterfalls. Middle third: dramatic sunset orange layered mesa desert canyon with a futuristic industrial red base, huge stone arches and cacti, pink clouds and yellow sky. Bottom third: purple neon futuristic city at blue night with dazzling cyan pink lights, towering sci-fi glass skyscrapers, glowing floating circular arena. Keep each composition wide and dynamic. Three edge-to-edge panoramic landscapes only.

## sky0, sky1 and sky2

Create a single square texture atlas of three different horizontally tileable hand painted panoramic SKYBOX strips stacked vertically edge-to-edge. Each sky panorama fills exactly one third of the image height and full width with NO gaps, lines or dividers. High-end Japanese anime environment painting for a gorgeous cel shaded adventure game. Absolutely no foreground, no architecture in front, no ground, no characters, no icons, no words. All strips are soft atmospheric distant views from high in the sky, carefully composed wide panoramas extending to infinity, rich gradients. Make the left and right sides of each strip match very closely. No suns or moons.
TOP THIRD: Incredible vivid cerulean blue summer sky, curling wispy clouds, massive billowing creamy white cumulus cloud banks with periwinkle blue shadows, more white clouds below, in the deep distance tucked among clouds a few tiny lush green floating islands levitating with thin waterfalls drifting into mist.
MIDDLE THIRD: Western desert canyon sunset sky, high salmon pink and apricot ribbons of clouds high above distant golden atmospheric glow, in the lower half of this strip layers of monumental but very distant sandstone rock mesas and spires far below in dusty hazy lavender and peach and russet.
BOTTOM THIRD: futuristic blue night sky with a few stars and delicate ribbons of cobalt cloud above a hazy layered distant cyberpunk city skyline of indigo towers with twinkling cyan windows and a magenta glow fading away to lavender mist far below. No foreground.
Vibrant and light filled, premium anime film, very wide angle, views of the distant horizon from mid air only.

## Tidebreak Cove sky, limestone and sand

Create one square photorealistic video-game environment TEXTURE ATLAS. Exactly three sections covering entire canvas. No lines between sections. Top HALF of this square is one seamless panoramic photographic sky texture, twice as wide as tall. Bottom HALF is two side-by-side equal square seamless PBR albedo textures. No labels, diagrams, boxes, words, margins or gutters.
UPPER 50 percent: A gorgeous ultra realistic photographic coastal tropical SKY ONLY. From deep marine blue at the zenith, subtly stormy backlit billowing white and grey clouds with silver edges and some blue openings, down to a bright misty near-white warm horizon at bottom of strip. Mostly blue with contrasting sunlit vapor. Soft sun glow left of center low down. No horizon line, no water, no land or buildings.
BOTTOM LEFT QUARTER: photogrammetry dark weathered coastal limestone rock face. Full bleed flat 2-meter square rock surface perpendicular to camera, no perspective, irregular broken and craggy tan-grey rock with dark cracks, fissures, pitting, warm umber and pale veins, beautiful rugged relief. Uniform lighting, edge to edge tileable.
BOTTOM RIGHT QUARTER: photogrammetry natural pale tan sandy tropical beach ground. Orthographic view straight down on a patch of beach sand 2 meters wide, realistically grainy and subtly uneven windblown, a few dark little pebbles, tiny broken seashells and scattered thin bits of brown organic debris. Mostly clean, light beige sand, natural irregularities. No footprints. Soft even natural lighting. Seamless tileable. High quality game asset.

## Tidebreak Cove vegetation

Create a photorealistic video game coastal VEGETATION TEXTURE ATLAS square with transparency. Four isolated natural cutouts in an exactly aligned 2x2 grid, no frames or borders, no labels. Each quarter has ONE fully visible plant centered and fills most of its own quadrant, generous margin between subjects. FRONT VIEW at eye level. No shadows under the plants, no dirt, no ground, no horizon, fully transparent background. High detail lifelike photographic realism, soft outdoor light.
Top left: dense natural individual tuft of tall arching slender beach grass with both dry straw tan and sage-green thin blades.
Top right: single tropical green leafy thicket, captured as a dense round clump of glossy small dark green broadleaves of seaside shrubs, many fine irregular protruding stems, leaves, lush green and olive highlights. No trunk.
Bottom left: one beautiful irregular sprawling windswept coastal tree with fine branching dark weathered trunk, asymmetrical flat crown of dense small green leaves.
Bottom right: one clump of spiky swordlike tropical pandanus foliage, bent long jade green and yellow green leaves sprouting from a common base.
Natural colors, subtle contrast, as if cut from real landscape photography.

The Tidebreak Cove map card and lobby background are captures of the original Three.js scene without a pilot or HUD. The offshore tide relay is built in [relay.ts](src/relay.ts).

## Blender models

The editable files keep each moving part under a named empty at its game pivot. The game downloads the exported GLBs as the corresponding rigs appear. [The loader](src/detail.ts) keeps the procedural fallback visible during loading or if a download fails.

| Editable scene                   | Runtime asset                             | Contents                                                                                                                               |
| -------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| [Ranger](art/Ranger.blend)       | [ranger.glb](src/assets/ranger.glb)       | Pulse Carbine and both first-person gloves                                                                                             |
| [Gear](art/Gear.blend)           | [gear.glb](src/assets/gear.glb)           | Pip, Popcorn, Comet, Firefly, Starbloom, Flux and Nova                                                                                 |
| [Prism](art/Prism.blend)         | [prism.glb](src/assets/prism.glb)         | Aurora Blaster and hinged jaw, Meteor Lobber and wheel, Dragonfruit and drum                                                           |
| [Suit](art/Suit.blend)           | [suit.glb](src/assets/suit.glb)           | Sealed and open helmets, torso, shoulder and forearm armor, leg armor, boots and jetpack                                               |
| [Fleet](art/Fleet.blend)         | [fleet.glb](src/assets/fleet.glb)         | Riptide chassis, wheel and pod, plus the Manta                                                                                         |
| [Outposts](art/Outposts.blend)   | [outposts.glb](src/assets/outposts.glb)   | Supply and cargo crates, terminal and turbine rotor                                                                                    |
| [Aliens](art/Aliens.blend)       | [aliens.glb](src/assets/aliens.glb)       | Squeaker, Alpha, Bulwark, Crusher, Stalker and Nibbler parts, plus their weapons and shield frame                                      |
| [Wreck](art/Wreck.blend)         | [wreck.glb](src/assets/wreck.glb)         | Ship walls, ribs, ceilings, doors, cargo and hull, plus cliffs, boulders and a palm                                                    |
| [Setpieces](art/Setpieces.blend) | [setpieces.glb](src/assets/setpieces.glb) | Wreckage, camp gear, ship fittings, growth and pickups, plus shore life and landmarks such as a lighthouse, an old ship and a skeleton |

### Editing and exporting

Keep root names aligned with [the model list](src/detail.ts). The gloves use the roots `Grip` and `Support`. Keep the material named `Suit paint` on surfaces that take the pilot's color. Each object can be edited separately. Save the Blender file and run the exporter from the project root using Blender 5.2, substituting the name of the edited scene.

```sh
blender -b art/Fleet.blend --python-exit-code 1 -P art/export.py
```

[The exporter](art/export.py) applies modifiers, recenters each part and bakes contact shadows into vertex colors in a temporary session. It generates reduced meshes for distant views. A second root with the suffix `Far` supplies a hand-built version where small details need to stay readable, such as the supply cross and terminal arrows. The gloves stay close to the camera and only need one mesh each. Include the updated GLB with the source. Normal builds use the exported assets directly.

Campaign aliens use the same loader and finishes as the Ranger. [anatomy.ts](src/campaign/anatomy.ts) lists each joint, and those values have to match the root positions in the scene. Model only the right limbs, because the rig mirrors them. Skin volumes keep a live remesh, so edit the ellipsoids underneath.

[wreck.py](art/wreck.py) builds the Wreck and Setpieces scenes. Change the script and run it before exporting both, because it overwrites edits made by hand in the .blend files. A new set piece also needs its name in [the model list](src/detail.ts), and then [a story can place it](CAMPAIGN.md#place-large-models). Wall parts are one 2 m tile wide, stand on the floor and look along -Y. The [mission renderer](src/campaign/kitParts.ts) draws each part in batches and stretches walls to the roof of a room.

The look of Shipwreck follows Halo's campaigns: the dark, glossy cabins with thin light lines of [The Truth and Reconciliation](https://www.youtube.com/watch?v=kSmTiRqMlSU), the low sun and broken cliffs of [The Silent Cartographer](https://www.youtube.com/watch?v=6UnHXt2GfRA) and the darkness of [343 Guilty Spark](https://www.youtube.com/watch?v=aM7r3qiSVTE). All models, textures and layouts are original to Hammy Havoc.

The game switches levels using camera distance and zoom. A 12% overlap prevents flickering near the threshold. In wide outdoor matches, distant pilots and vehicles can switch again to a single silhouette. [The asset tests](tests/detail.test.ts) check both levels, their pivots, geometry and shading attributes.

## Gear

First-person gear, the Locker, pickups and other pilots use the same Blender designs. [prop.ts](src/prop.ts) draws the live ammo displays and [finish.ts](src/finish.ts) adds wear. The original game rigs still drive moving parts, charge effects and the energy blade. The gloves follow wrist animations and use the selected armor color.

### Aurora Blaster, Meteor Lobber and Dragonfruit

The [first-person recording](Prism-Showcase.mp4) shows three scripted runs on Skyfall Isles, Tidebreak Cove and Ember Canyon. The capture uses the game client, room messages from a local simulation and the game’s audio mix.

The references are three sequences from Halo CE multiplayer in The Master Chief Collection. The [Plasma Rifle at 4:34](https://www.youtube.com/watch?v=ukT_vemMPLE&t=274s) rolls outward and opens during cooling. The [Fuel Rod Cannon at 5:36](https://www.youtube.com/watch?v=ukT_vemMPLE&t=336s) recoils in distinct beats, then releases a green glow. The [Flamethrower at 3:10](https://www.youtube.com/watch?v=ukT_vemMPLE&t=190s) has a continuous bright center with darker smoke after release. Models, sounds, shaders and animations are original to Hammy Havoc.

[Prism](src/prism.ts) animates the jaw around its rear pivot and indexes the wheel and drum with each shot. The first-person wrist and support glove share a cooling curve with the world rig. [EnergyField](src/energyField.ts) draws the moving cores, trails, smoke and embers in two batches. Keep its three local emitter positions aligned with the Blender tips when editing the models.

### Flux Pistol

The [Plasma Pistol showcase](https://www.youtube.com/watch?v=hBXhaN1KrfI&t=719s) shows the difference between taps, the expanding green charge and the hand pulling away as the pistol vents. The [Flux Pistol](src/fluxPistol.ts) uses its own split cobalt fins, orbiting light and bronze heat gauge. Its preview cycles through taps, charging and cooling in **Locker → Gear**.

[Halo’s shield guide](https://support.halowaypoint.com/hc/en-us/articles/24284987877524-Shields-in-Halo-Infinite) and [Banished Honor update](https://support.halowaypoint.com/hc/en-us/articles/25897330878868-Halo-Infinite-Banished-Honor-Update-Patch-Notes) informed the shield damage and vehicle shutdown. The timing and energy costs are tuned for Hammy Havoc.

### Starbloom

[Starbloom](src/starbloom.ts) carries seven faceted pink petals in a staggered fan above a jade and ivory shell. Each petal sinks in three stages and regrows in a wave. The Locker shows the cycle, and the same animation responds to live ammo and reload progress in a match.

The [Halo Infinite inventory](https://support.halowaypoint.com/hc/en-us/articles/6882880281364-Halo-Infinite-Weapon-Equipment-and-Vehicle-Inventory) describes the Needler’s tracking and combined detonation. The [training footage](https://www.youtube.com/watch?v=0uLX4TYH1II&t=13s) shows the pink flash and the regrowth after a volley. The [inspection and firing sequence](https://www.youtube.com/watch?v=XwZkuGiZcJc&t=604s) shows the changing silhouette. Starbloom uses original geometry, synthesized sounds and timing tuned for Hammy Havoc.

### Nova Sword

The [Nova](src/nova.ts) has a hollow, swept blade with an animated blue and violet filament. Six lights track the remaining charge. The [swing](src/novaMotion.ts) drives both the first-person view and the Ranger’s full-body pose.

The [Halo Infinite inspection sequence](https://www.youtube.com/watch?v=XwZkuGiZcJc&t=291s) informed the open space around the blade. A [multiplayer lunge](https://www.youtube.com/watch?v=GxBQypNwfz4&t=7s) shows the reticle change, approach and cross-screen follow-through. The Nova’s shape, materials and poses were built for Hammy Havoc.

### Pip Pistol and quick melee

The [Pip](src/pip.ts) has a spring-loaded outer shell, amber power cell and live counter. The [animation curves](src/gearMotion.ts) keep the first-person gloves, other Rangers and Locker preview in sync. Empty reloads have an extra wrist turn. Quick melee uses the same contact time across six distinct swings.

References for movement and framing were the [Sidekick firing sequence](https://www.youtube.com/watch?v=hBXhaN1KrfI&t=24s), [reload close-up](https://www.youtube.com/watch?v=VwISf3OyoE4&t=1s) and [weapon swing](https://www.youtube.com/watch?v=8XbYTBNodwM&t=80s). The models, animation curves and sounds are original to Hammy Havoc.

### Firefly Launcher

[Firefly](src/firefly.ts) has a rotating twin nose, a removable side pod and a live two-cell display. [Its animation](src/fireflyMotion.ts) drives the model and the Ranger's hands from shot age and reload progress. The Locker loops the sequence under **Gear → Firefly Launcher** and holds the loaded pose when reduced motion is enabled.

I used the [inspection at 1:10](https://www.youtube.com/watch?v=E1_CBO6lX40&t=70s) and [reload at 1:07](https://www.youtube.com/watch?v=VwISf3OyoE4&t=67s) in Halo Infinite as references for right-side framing and the pause between reaching and returning to the resting pose. The geometry, colors, glove movement and animation curves are original to Hammy Havoc.

## Vehicles

[motors.ts](src/motors.ts) animates the orange Riptide and violet Manta from [Fleet.blend](art/Fleet.blend). The Riptide has separate wheel, swivel and turret animations. The Manta banks during turns and stretches its exhaust plumes under boost. [Vehicles](src/vehicles.ts) supplies the seat positions, velocity, hull and heat values shared by the renderer and the online simulation.

The [Halo Infinite driving demonstration](https://www.youtube.com/watch?v=OOJuGFCkApw&t=65s) informed camera steering and rear braking. The [Halo 3 run](https://www.youtube.com/watch?v=3ZNJmOVsoNg) was a visual reference for the chase view and wide turns. The handling values are tuned for Hammy Havoc’s arenas.

## Announcer

The six original [voice clips](public/announcer) were synthesized locally in a single performance with [Qwen3-TTS VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) using a text description of an original arena announcer. The mix adds compression, a slight pitch shift and short echoes. The browser plays the finished MP3 files directly. [Listen to the sequence](Announcer.mp3).

The six skill calls for [combat medals](src/report.ts) use the local Kokoro `am_fenrir` voice. The mix adds a pitch shift, compression and a short echo. A multi-KO call takes priority when several awards arrive at once.

## Bounce and Sticky

The [throw at 2:42](https://www.youtube.com/watch?v=1rug36eaWW4&t=162s) informed the support hand opening, the weapon moving aside and the short trail on the rebound. The [grenades](src/grenadeModel.ts), [articulated glove](src/throwingGlove.ts) and [blast shader](src/grenadeBlast.ts) are original procedural assets. The [throw curves](src/grenadeMotion.ts) drive both camera views. The [renderer](src/grenadeView.ts) connects the grip to the simulated flight path. Only [combat](src/combat.ts) decides impacts and detonation.

## Combat presentation

The [Xbox multiplayer reveal](https://www.youtube.com/watch?v=W18OP8BZc6I) and a [technical preview sound comparison](https://www.youtube.com/watch?v=9Y3s-HqhaBg) were visual and timing references. The [studio audio interview](https://www.halowaypoint.com/en-us/news/inside-infinite-march-2021) informed the prioritization of incoming fire. [Soundscape](src/soundscape.ts) builds the waveforms and stereo mix, and [audio](src/audio.ts) schedules them and limits peaks. No footage or audio from the reference videos ships with the game.

The [match reference](https://www.youtube.com/watch?v=TNYOpI_c2WU) informed the handoff between weapons and the two-step Comet scope. The Striker uses an original procedural assembly with a three-bar amber sight. The [metallic layers](public/sound) mix two trimmed CC0 field recordings into the synthesized bolt and armor cues. The sources are [Karabiner Click by Rudmer_Rotteveel](https://freesound.org/people/Rudmer_Rotteveel/sounds/457457/) and [Metallic / mechanical sound by Breviceps](https://freesound.org/people/Breviceps/sounds/505669/). The synthesized cues also work before the samples load.

[Apollo432’s Team Slayer match](https://www.youtube.com/watch?v=kY-3IBM6wPM&t=65s) informed the short muzzle flare, lit gauntlet and clear sight line during a burst. The [first-person rig](src/firstPerson.ts) drives the [muzzle shader](src/muzzle.ts) from each barrel and seats the Pulse power cell on the reload latch. The [gloves](src/models.ts) and [outer shield](src/hamster.ts) share a [cell pattern](src/shieldCells.ts). Charge progress drives the sweep across the visor and armor.

## Sunspire Basin

[Major Chomp](Sunspire-Chomp.jpg) is an original articulated T. rex. The [character model](src/chompView.ts) uses a transparent helmet, separate jaw, pressure suit, boots and a swaying tail. The [arena simulation](src/chomp.ts) controls patrol, egg landings and hatching. The screenshot uses a staged room snapshot in the game renderer.

Sunspire Basin uses original procedural sandstone walls, arches, outposts, tunnel lighting, ridge gates and a ringed planet. The grass banks and road crests share a height function with the match simulation. The environment reuses the sky, stone, sand and vegetation credited under Tidebreak Cove. The map selector shows the expanded valley rendered with its sandstone crossings, steel bridges, turning turbines and outer circuit. The bridges, vegetation and turbine rotors are generated locally in Three.js. The [Kestrel on the pad](Sunspire-Kestrel.jpg) and [flight over the valley](Sunspire-Flight.jpg) are gameplay captures. The [Kestrel](src/kestrelView.ts) uses a [shuttle mesh](src/shuttle.ts) with retractable landing gear and atmospheric flight animation.

[Halopedia’s overview](https://www.halopedia.org/CE%3ABlood_Gulch) and gameplay frames from [Big Team Battle](https://www.youtube.com/watch?v=sR-9oAo6nLA) and [XboxConnect](https://www.youtube.com/watch?v=z9HQ6my-arQ) informed the long sightlines, rolling grassland and vehicle routes. The arena layout and artwork were built for Hammy Havoc.

## Sunspire wildlife and landmarks

The [hatchlings and saucers](src/parade.ts), [wildlife](src/wildlifeView.ts), [landmarks](src/landmarks.ts), [sky events](src/skyEvents.ts) and [roadside details](src/valleyDetails.ts) are original procedural models and animations. The [Lab 07 recording](public/announcer/hatchery.mp3) uses an original script, synthesized locally with the macOS Samantha voice and processed in FFmpeg for the radio effect.

## On-foot movement and suit feedback

The [side view of a Halo Infinite crouch](https://www.youtube.com/watch?v=yOTWujidPlw&t=8s) and [third-person slide at 7:18](https://www.youtube.com/watch?v=_FlF8P5345k&t=438s) informed the Ranger’s low poses. [Footwork](src/footwork.ts) keeps the front boot planted while the rear knee drops, then alternates short steps as the pilot moves. [Ranger motion](src/rangerMotion.ts) keeps the weapon raised and leans the torso back during slides.

[Shyway's movement breakdown](https://www.youtube.com/watch?v=6R50o9H1VJQ&t=118s) informed the jump arc and the transition out of a sprint. [Team Slayer gameplay](https://www.youtube.com/watch?v=lNJ4wA8xI0U&t=41s) informed the timing of the directional hit flash, warning pulse and recharge sweep. The visor, glove shader and sound effects are original. The four pilot reactions in `public/announcer/pilot-*.mp3` were synthesized locally with Qwen3-TTS VoiceDesign and mixed with FFmpeg. They play offline. No reference footage, voices or audio were imported into the game.

## Frostline

The [map card](public/art/frostline.webp) is a render of the [playable arena](src/maps/frostline/scenery.ts). The orange Solar end sits beneath an eclipsed moon. The blue Polar end sits beneath the [Aurora Engine](src/maps/frostline/engine.ts), whose two rings turn independently. The [station crests](src/maps/frostline/station.ts) are drawn in canvas. The [deck plates and cloud bank](src/maps/frostline/glacier.ts) use separate materials so the sun reflects on the crossing while the tunnels stay warm. Reduced motion stops the ring, lift, cloud and snow animations.

The built-in image generator created the [panorama](public/art/frostline-aurora.webp) and [titanium texture](public/art/frostline-alloy.webp) from the following prompts. The [sky shader](src/maps/frostline/sky.ts) adds the moon and blends the glacial edges together.

### Aurora panorama

> Create an ultra-wide 3:1 cinematic panorama painted as a high-end photoreal video game skybox texture, seamless left and right edges. The viewer is suspended at dizzying altitude between the giant jagged glacial peaks of an alien alpine world at the last light of day. A spectacular luminous ribbon of turquoise and mint northern lights winds across the deep midnight blue and violet star-studded sky. The upper 40 percent is open sky. At the horizon a blazing narrow apricot peach and pink late sunset, concentrated about 35% from the left, sending a few shafts of light between cloud layers, rose-gold light catching the sharp snowy ridgelines. Enormous near silhouetted indigo stone teeth, glaciers of translucent cyan ice and waterfalls of snow streaming off the cliffs frame both sides. A deep view through the middle into layers and layers of atmospheric mountain silhouettes stretching to infinity. The bottom quarter disappears into a billowing ocean of soft lavender mist and clouds far below. Epic, awe-inspiring, subtle filmic grade, tactile, intricate rock and ice detail, atmospheric, beautiful natural lighting, crisp. A continuous immersive environment with no foreground floor, no horizon tilt, no architecture, no planet, no moon, no figures, no overlay, no lettering.

### Titanium plate

> A single perfectly square seamless tileable game texture. Top-down orthographic albedo texture of ONE large square brushed, cold blue-gray titanium armored hull plate from an advanced polar research spacecraft. Perfectly edge-to-edge, fills the entire canvas. Restrained elegant hard-surface industrial design. Spacious mostly plain desaturated medium light silver steel center with fine directional metal striations, mottled salt frost patina, tactile ice crystals gathering toward edges, hairline scratches, slight worn paint. Short fine milled recessed channels, flush dark inset fasteners and small bevels around perimeter, cleanly clipped angular corners. Thin dark seams right at tile boundaries. Square plate aligned to the image edges. No text, no numbers, no symbols, no logos, no markings, no oblique angle, no other objects, no environment, no external frame, no strong directional light or cast shadows. Neutral flat diffuse illumination, physically realistic AAA game material scan, extremely crisp micro detail.

The built-in image generator also produced the [machinery atlas](public/art/frostline-machinery.webp) and [glacier surface](public/art/frostline-serac.webp). The [sky rays](src/maps/frostline/rays.ts) use procedural geometry and shaders.

### Machinery atlas

> Production game texture atlas for an original high-end hard sci-fi polar research facility. A perfectly square 2 by 2 grid of FOUR equally sized square industrial machine wall tiles seen DIRECTLY FRONT ON, orthographic, no perspective. Each tile fills its quadrant exactly, edge-to-edge touching at the exact center of the image. No gaps, white space, padding, labels or outer frame. Each of the four modules has a matching broad chamfered machined metal outer lip, slightly frosted corners and bolts. Realistic AAA industrial fabrication, matte slate blue steel, silver bevels, charcoal recessed areas, occasional small golden orange maintenance tabs, dark rubber seals, soft realistic ambient occlusion, fine brushed metal, restrained fine weathering. Controlled clear hierarchy, large areas of smooth clean armor and precise grouped pockets of greeble detail. Upper left quadrant: a sealed armored hatch with interlocking angular asymmetric ceramic plates, black reveal seams, tiny recessed latches. Upper right: a huge circular recessed industrial ventilation turbine in a square housing with convincing metal radial fan blades, hub and a few concentric rims. Lower left: open rectangular access bay of neatly organized bundled vertical copper pipes, ribbed black coolant hoses, valves, brackets, thin cyan light bars and wiring clusters. Lower right: broad silver horizontal slotted ventilation louvers over black perforated grilles in an armored trapezoidal inset. All four are unobstructed albedo texture assets lit in soft neutral diffuse studio lighting with well-defined local shadowing, no dramatic lights, no directional shadows from outside tile, no extraneous objects, absolutely NO typography, glyphs, branding, watermark or UI. Insist on square tiles divided precisely into even quadrants.

### Glacier surface

> Square seamless tileable albedo material for a AAA sci-fi game, highly detailed extreme close up facing a vertical wall made of dense intensely blue glacier ice and fractured sharp dark basalt rock. No sky, no ground, no horizon, absolutely no landscape, an uninterrupted vertical cross section filling the whole frame. Large ragged roughly vertical striated split ice slabs with translucent luminous turquoise cores, deep indigo blue crevasses, streaks and veins of white rime and snow, shattered edges, midnight blue-gray craggy exposed stone bands. Stunningly beautiful frozen geology with natural variation in scale. Real glacier cliff, atmospheric arctic documentary photograph. No people, no objects, no artificial structures. Orthographic front projection, even indirect lighting across the texture. Detailed yet readable from far away. Consistent value across top bottom and sides to tile.

## Stormhold

The [map card](public/art/stormhold.webp) is a render of the [playable arena](src/maps/stormhold/scenery.ts). The fortress, tower blades and wreck are built in code. The built-in image generator created the [storm panorama](public/art/stormhold-sky.webp) and the [basalt](public/art/stormhold-basalt.webp), [alloy](public/art/stormhold-alloy.webp) and [cliff](public/art/stormhold-crag.webp) scans. Each scan was requested as a square, seamless, evenly lit albedo without text or symbols. The panorama is a 3:1 storm at dusk with its horizon 30 percent from the bottom and no lightning or buildings. The [sky shader](src/maps/stormhold/sky.ts) folds its two ends together.

## First-person weapon handling

The [sniper reload](https://www.youtube.com/watch?v=VwISf3OyoE4&t=48s), [crystal refill](https://www.youtube.com/watch?v=VwISf3OyoE4&t=131s) and [sword lunge](https://www.youtube.com/watch?v=GxBQypNwfz4&t=7s) informed the pauses between hand movements and the direction of follow-through. The [handling poses](src/handling.ts) and [moving hardware](src/receiver.ts) sample the same [timing curves](src/gearMotion.ts). The [case and blade effects](src/weaponTraces.ts) follow camera space after release. [Energy effects](src/ionWake.ts) follow the local emitter. All geometry, motion and effects are original to Hammy Havoc.
