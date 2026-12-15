# Bring Them Home

[Listen to the complete cue](../../Bring-Them-Home.mp3) or launch the shuttle at `/?escape` to hear the [game loop](../../public/score/bring-them-home.mp3). The game only loads the rendered loop. Campaign music and master mute both apply.

Run `uv run tools/score/bring_them_home.py` from the repository root with FFmpeg (including libmp3lame) on PATH. The first render downloads about 122 MB of individual instrument notes into `~/.cache/hammy-havoc`. The two MP3s are overwritten on each render. The build and the game need neither Python nor the cache.

[The score](bring_them_home.py) is in E minor, in 12/8 at 125 dotted quarters per minute. Change `FORM` for the harmony, `CALL` and `ANSWER` for the brass phrases, or `drums` for the percussion patterns. Each section lasts eight bars.

| Time | Cue |
| --- | --- |
| 0:00 | Low strings and drums launch the shuttle. Horns enter in bar three. |
| 0:15 | Violins take the call up an octave. |
| 0:31 | Trumpet and choir answer over the blockade. |
| 0:46 | Strings carry the theme into open sky. |
| 1:01 | Piano recalls [Port Marigold](../../src/PortMarigold.vue). |
| 1:17 | Low brass and rising violins bring back the chase. |
| 1:32 | The full ensemble plays the call. |
| 1:48 | The closing phrase turns back toward E minor. |
| 2:03 | The game loops. The listening version resolves with a piano coda. |

[The renderer](orchestra.py) alternates recorded takes, varies timing and tuning with a fixed seed, synthesizes the choir and sub bass, and mixes the instruments through a shared stereo hall. The game loop wraps the reverb tails and pickups across the bar line.

Instrument recordings come from [VS Chamber Orchestra 2 Community Edition](https://vis.versilstudios.com/vsco-community.html) by Sam Gossner (Versilian Studios) and Simon Dalzell (Ivy Audio), with sample editing by Elan Hickler (Soundemote). [CC0 1.0, pinned source](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE). No audio from the reference video is used in the render.
