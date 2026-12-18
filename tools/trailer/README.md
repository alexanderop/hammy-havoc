# Hammy Havoc trailers

## Multiplayer reveal

[Watch the narrated trailer](../../Hammy-Havoc-Official-Trailer.mp4) · [English subtitles](../../Hammy-Havoc-Official-Trailer.srt) · [Original 2:26 cut](../../Hammy-Havoc-Multiplayer-Reveal.mp4)

Run `make -f tools/trailer/Makefile reveal` from the repository root. Both cuts use Make, Bash, a C17 compiler, pthreads, FFprobe and FFmpeg with libx264 and AAC on a little-endian POSIX machine. The reveal also uses the mov_text subtitle encoder. Keep the original game recordings and music in the root. The trailer tools are independent of the web build.

Run `make -f tools/trailer/Makefile web` to render the full cut and replace the page's MP4 and WebVTT together. The web copy uses the same video and audio streams. Its captions live in a separate file so the browser offers one English track. If the runtime or cue count changes, update the [landing page](../../src/Trailer.vue) and [playback test](../../tests/trailer.pw.ts) together. Bump the media and caption URL versions for each new release.

### Editing notes

The current cut runs 1:42 at 1280 × 720 and 30 fps. The original followed the timing of the [Halo Infinite multiplayer reveal](https://www.youtube.com/watch?v=4i86Ckj8xKk). This edit keeps the briefing, co-pilot and flag chase. It gets to the new racing footage 26 seconds earlier.

| Time | Change                                                                                                                                                        |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00 | The pilot opens its eyes on the commander's first line. The first six seconds introduce the squad, kart and arena.                                            |
| 0:22 | Three aerial shots follow the same camera path through different maps. The arena and player counts stay readable with sound off.                              |
| 0:40 | The original race stayed behind the kart. The new cameras follow a pickup from the driver's hand to the pursuing kart, then track the slide, jump and finish. |
| 0:56 | Cut from the overtake to the timing line. The shutter interrupts the score for “By a whisker!” before the winner celebrates.                                  |
| 0:59 | The squad steals the flag. The commander's “Still too small?” lands on the pilot's wink after the capture.                                                    |
| 1:22 | The Switchyard containers assemble in time with the workshop line. A moving close-up cuts between Locker outfits.                                             |
| 1:36 | The camera pulls back to the poster framing. The invitation holds for four seconds where the Play now button appears.                                         |

### Source material

- [reveal.c](reveal.c) sets the shot times in seconds. Each shot lasts until the next entry. [Rangers.mp4](reveal/Rangers.mp4) combines in-engine footage of bot matches with staged shots, including the lineup and flag chase. The edit also draws on the existing game reels and the C-rendered pilot.
- [Orbit.mp4](reveal/Orbit.mp4) contains 17 three-second takes from the updated Slipstream simulation and renderer. The camera, grid positions and starting items were staged for the trailer. The game simulation drives the peel, spin, drift and trick. [Workshop.mp4](reveal/Workshop.mp4) contains the animated assembly, team lineup, flyovers and outfit changes. The container drop is a cinematic visualization of the map editor.
- [Finish.mp4](reveal/Finish.mp4) cuts between two cameras on the same staged last lap. The red buggy starts 92 units from the finish with a boost active and the blue skimmer starts 22.36 units ahead. Slipstream recorded crossings at 115.31221 and 115.33964 seconds. The graphic rounds the difference to 0.027 seconds. The reel plays one simulation tick per frame at 30 fps. Frame 33 holds the red kart's crossing. If you reshoot it, update the gap in the mask generator and the hold in [reveal.c](reveal.c).
- [dialogue.c](dialogue.c) places each voice line on the timeline and generates both the optional MP4 subtitles and the standalone SRT. The [commander](reveal/commander.flac) and [co-pilot](reveal/copilot.flac) are original synthetic voices made locally with Qwen3-TTS VoiceDesign. The [banana](reveal/pickup.flac) and [finish](reveal/whisker.flac) lines use the same synthetic co-pilot. The [callback](reveal/small.flac) uses the commander. The game announcer supplies two calls. To replace a performance, change its recording and adjust the source in/out times and text in the cue list. The build needs no speech model.
- [stamps.c](stamps.c) animates six callouts, the photo finish and the closing invitation in the lobby typeface. Their [masks](reveal/titles.png) are baked into the project. To change the words, edit [the mask generator](lettering/stamps.c) and run `make -f tools/trailer/Makefile titles` with the project fonts, pkg-config and FreeType installed.
- [sound.c](sound.c) rearranges the game's score, synthesizes the rhythm part and effects, and adds production sound from the game reels. The mix lowers the backing track around dialogue and centers the voices over short stereo reflections.

## Bring Them Home

[Watch the trailer](../../Hammy-Havoc-Trailer.mp4) · [Cover](../../Hammy-Havoc-Trailer.jpg)

Run `make -f tools/trailer/Makefile trailer` from the repository root to replace the original film and cover. The reveal has separate outputs.

The 70.5-second film runs at 30 fps in a 1920 × 804 scope frame. The opening, closing close-up and title are original cinematics. The middle uses seven existing Hammy Havoc capture reels, including staged demonstrations. The edit crops the captures, changes lenses and grades the color. The heart gesture plays at half speed.

- [pilot.c](pilot.c) casts camera rays against articulated ellipsoids, shades the visible surfaces, draws the launch pad and particles, and downsamples four samples per pixel. The negative time used by the cover selects its own camera.
- [space.c](space.c) generates the star field, atmosphere, planet bands and rings. [title.c](title.c) draws the wordmark, paw, bevels and end line without a font.
- [edit.c](edit.c) sets the in-points and framing. One beat lasts 0.48 seconds. Each shot ends where the next begins. The last entry marks the return to the pilot. If you replace a recording, update its native dimensions and rate in `playShot`.
- [sound.c](sound.c) starts the game's [concert recording](../score/README.md) at bar 33, mixes the capture audio and [announcer](../../public/announcer/total-havoc.mp3), and synthesizes impacts, chimes, engines and flybys. FFmpeg handles decoding, color conversion, compression and muxing.

## Direction

The [D&AD account of Halo 3's Believe](https://www.dandad.org/work/d-ad-awards-archive/believe) describes a real diorama filmed to Chopin. Its focus on one hero informed the slow reveal from the backpack badge to the eyes. The [Halo Infinite multiplayer reveal](https://www.youtube.com/watch?v=4i86Ckj8xKk) and its [shot breakdown](https://www.halopedia.org/A_New_Generation) informed the switches between player views and wider action. No Halo footage, models, audio or titles are used.
