# Hammy Havoc trailers

## Multiplayer reveal

[Watch the narrated trailer](../../Hammy-Havoc-Multiplayer-Reveal.mp4) · [English subtitles](../../Hammy-Havoc-Multiplayer-Reveal.srt)

Run `make -f tools/trailer/Makefile reveal` from the repository root. Both cuts use Make, Bash, a C17 compiler, pthreads, FFprobe and FFmpeg with libx264 and AAC on a little-endian POSIX machine. The reveal also uses the mov_text subtitle encoder. Keep the original game recordings and music in the root. The trailer tools are independent of the web build.

The reveal runs 2 minutes 26 seconds at 1280 × 720, 30 fps. It follows the pace of the [Halo Infinite multiplayer reveal](https://www.youtube.com/watch?v=4i86Ckj8xKk). A squad briefing leads into arena play, a co-pilot takes over for the vehicle sequence, and a flag getaway ends with a pause for “Rematch?” before the final sprint. All footage and sound belong to the Hammy Havoc production.

- [reveal.c](reveal.c) sets the shot times in seconds. Each shot lasts until the next entry. [Rangers.mp4](reveal/Rangers.mp4) combines in-engine footage of bot matches with staged shots, including the lineup and flag chase. The edit also draws on the existing game reels and the C-rendered pilot.
- [dialogue.c](dialogue.c) places each voice line on the timeline and generates both the optional MP4 subtitles and the standalone SRT. The [commander](reveal/commander.flac) and [co-pilot](reveal/copilot.flac) are original synthetic voices made locally with Qwen3-TTS VoiceDesign. The game announcer supplies two calls. To replace a performance, change its recording and adjust the source in/out times and text in the cue list. The build needs no speech model.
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
