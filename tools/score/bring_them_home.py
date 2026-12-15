# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1"]
# ///
"""Bring Them Home • Starfall, orbital escape. Run with uv run, with ffmpeg on PATH."""

import subprocess
from pathlib import Path

import numpy as np
from orchestra import RATE, Orchestra, master, prepare

ROOT = Path(__file__).resolve().parents[2]
TICK = 60 / 125 / 3  # Twelve eighths per bar, dotted quarter = 125
BAR = 12 * TICK
LEAD = 2  # preroll for upbeats and reversed cymbals

# Bass, then three close voices for the upper strings (MIDI pitches).
HARMONY = {
    "e": (28, 59, 64, 67),
    "C": (36, 60, 64, 67),
    "G": (31, 59, 62, 67),
    "D": (38, 57, 62, 66),
    "a": (33, 60, 64, 69),
    "b": (35, 59, 62, 66),
    "B": (35, 59, 63, 66),
    "s": (35, 59, 64, 66),
    "F": (29, 57, 60, 65),
    "d": (30, 57, 62, 66),
}
# Launch, interceptors, blockade, open sky, radio signal, pursuit, fleet, return.
FORM = [
    "eeCDeGCD",
    "eeCDCGad",
    "eDaCGeCs",
    "GeCDGeaB",
    "GGDDeeCD",
    "eFeDaCsB",
    "eeCDeGCD",
    "GeCDCaBs",
]
BARS = "".join(FORM)

# Each pair is a MIDI note and a length in eighths. 0 indicates a rest.
CALL = [
    [(59, 3), (64, 5), (66, 1), (67, 3)],
    [(64, 6), (62, 3), (59, 3)],
    [(60, 5), (59, 1), (55, 3), (64, 3)],
    [(62, 8), (57, 1), (59, 2), (62, 1)],
    [(64, 6), (67, 3), (71, 3)],
    [(69, 3), (67, 5), (62, 1), (59, 3)],
    [(60, 6), (64, 3), (67, 3)],
    [(66, 6), (62, 3), (66, 3)],
]
ANSWER = [
    [(71, 6), (67, 3), (64, 3)],
    [(69, 5), (66, 1), (62, 6)],
    [(64, 3), (69, 6), (72, 3)],
    [(71, 3), (67, 6), (64, 3)],
    [(62, 3), (67, 5), (69, 1), (71, 3)],
    [(76, 6), (74, 3), (71, 3)],
    [(72, 5), (71, 1), (67, 3), (64, 3)],
    [(66, 9), (0, 3)],
]
FLIGHT = [
    [(67, 8), (69, 1), (71, 3)],
    [(64, 6), (59, 3), (62, 3)],
    [(64, 3), (67, 6), (72, 3)],
    [(69, 9), (66, 3)],
    [(71, 5), (69, 1), (67, 3), (62, 3)],
    [(59, 3), (64, 6), (67, 3)],
    [(69, 6), (72, 3), (71, 3)],
    [(66, 6), (63, 4), (0, 2)],
]
# Port Marigold's four phrases, stretched across eight bars.
HOME = [67, 71, 74, 79, 78, 74, 71, 69, 64, 67, 71, 76, 74, 71, 69, 67]


def melody(o, t, section, bar):
    if section == 4:
        for i, note in enumerate(HOME[bar * 2 : bar * 2 + 2]):
            o.play("piano", t + i * 6 * TICK, note, 1.4, 0.94, -0.18, release=0.8)
            o.play("piano", t + i * 6 * TICK + 0.012, note - 12, 1, 0.41, 0.18, release=0.65)
        return
    if section == 5:
        return
    line = [CALL, CALL, ANSWER, FLIGHT, None, None, CALL, FLIGHT][section][bar]
    if section == 0 and bar < 2:
        return
    if section == 7 and bar >= 4:
        line = [
            [(72, 6), (71, 3), (67, 3)],
            [(69, 6), (64, 3), (60, 3)],
            [(63, 5), (66, 1), (71, 6)],
            [(0, 12)],
        ][bar - 4]
    assert sum(span for _, span in line) == 12
    for note, span in line:
        if note:
            length = span * TICK
            # The horns carry the call at launch. Upper strings answer, with
            # trumpet doubling the high line only when the whole fleet arrives.
            main = (
                note - 12
                if section in (2, 3, 7) or (bar in (4, 5) and section in (0, 1, 6))
                else note
            )
            if section != 3 or bar >= 4:
                for pan, cents in [(-0.32, -6), (0.22, 7)]:
                    o.play(
                        "horn",
                        t - 0.045,
                        main,
                        length - 0.03,
                        0.57,
                        pan,
                        cents=cents,
                        attack=0.035,
                        release=0.13,
                    )
            if section in (0, 1, 2, 6, 7) and span >= 3 and main >= 51:
                o.play("brass", t - 0.025, main - 12, length - 0.045, 0.36, 0.12, release=0.14)
            if section != 0 or bar in (4, 5):
                high = note + 12 if section in (1, 6) else note
                o.play("strings", t - 0.066, high, length, 0.66, -0.36, attack=0.07, release=0.16)
                if section in (2, 6, 7):
                    o.play(
                        "trumpet",
                        t - 0.02,
                        note,
                        length - 0.03,
                        0.39,
                        0.32,
                        attack=0.035,
                        release=0.12,
                    )
        t += span * TICK


def rhythm(o, t, section, bar, chord):
    bass, lo, mid, hi = chord
    soft = section == 4
    build = section == 5
    strength = [0.94, 1, 1.08, 0.72, 0.36, 0.95, 1.12, 1][section]
    # The low desk leans across the beat while the violas keep the triplets.
    pattern = [0, 2, 3, 5, 7, 9, 10] if bar % 2 == 0 else [0, 2, 4, 5, 6, 8, 9, 11]
    if soft:
        pattern = [0, 6]
    for i in pattern:
        accent = (1 if i in (0, 5, 9) else 0.62) * strength
        x = t + i * TICK
        p = bass if i not in (4, 7, 10) else bass + 7
        o.play("cello", x - 0.024, p + 12, 0.17, 0.91 * accent, 0.3, release=0.14)
        o.play("bass", x - 0.022, p, 0.22, 0.78 * accent, 0.05, release=0.15)
        if i in (0, 5, 9) and not soft:
            o.play("sub", x, bass, 0.34, 1.88 * accent, attack=0.014, release=0.19)
    if soft and bar < 6:
        return
    notes = [mid, lo, mid, hi, mid, lo, mid, lo, hi, mid, hi, lo]
    if bar % 2:
        notes = [hi, mid, lo, mid, lo, mid, hi, lo, mid, hi, mid, lo]
    for i, n in enumerate(notes):
        level = [1, 0.48, 0.68, 0.84, 0.57, 0.93, 0.69, 0.56, 0.63, 1, 0.48, 0.73][i] * strength
        x = t + i * TICK
        o.play("viola", x - 0.019, n - 12, 0.128, 0.82 * level, 0.27, release=0.085)
        if section != 0 or bar >= 2:
            o.play(
                "bow",
                x - 0.024,
                n + (12 if build or section == 6 else 0),
                0.14,
                0.69 * level,
                -0.54,
                release=0.11,
            )
    if section in (0, 2, 5, 6):
        for i in [0, 5, 9] if bar % 2 == 0 else [0, 6, 8]:
            x = t + i * TICK
            o.play("stab", x - 0.024, bass + 12, 0.25, 0.6, 0.25, release=0.13)
            o.play("stab", x - 0.015, bass + 19, 0.21, 0.33, -0.22, release=0.12)


def bed(o, t, section, bar, chord):
    bass, lo, mid, hi = chord
    o.play("low", t - 0.04, bass + 12, BAR - 0.04, 0.52, 0.18, attack=0.09, release=0.23)
    if section in (1, 2, 3, 4, 6, 7):
        for n, pan in [(lo, 0.5), (mid, -0.45), (hi, -0.12)]:
            o.play("strings", t - 0.06, n, BAR, 0.21, pan, attack=0.28, release=0.32)
            if section != 1:
                o.play(
                    "choir",
                    t - 0.08,
                    n - 12,
                    BAR,
                    0.22 if section != 4 else 0.16,
                    pan,
                    attack=0.39,
                    release=0.43,
                )
    if section in (0, 3, 4, 5, 7):
        o.play("piano", t, bass + 12, 1.1, 0.63, -0.1, release=0.72)
        if section != 4:
            for i, n in enumerate([hi, mid, lo, mid]):
                o.play(
                    "piano",
                    t + i * 3 * TICK,
                    n + 12,
                    0.48,
                    0.48 if section == 5 else 0.28,
                    -0.15,
                    release=0.45,
                )
    if section == 5:
        for k in (0, 1):
            o.play("brass", t + k * 6 * TICK, bass + 12, 0.72, 0.64, 0.22, release=0.18)
            o.play("horn", t + k * 6 * TICK, mid - 12, 0.73, 0.56, -0.18, release=0.15)
        o.play("strings", t, hi + 12, BAR, 0.17 + 0.047 * bar, -0.24, attack=0.3, release=0.24)


def drums(o, t, section, bar):
    force = [1, 1, 1.12, 0.8, 0.42, 1.08, 1.14, 1][section]

    def hit(voice, i, volume, pan=0, pitch=0, length=0.46):
        o.play(
            voice,
            t + i * TICK - 0.009,
            pitch,
            length,
            volume * force,
            pan,
            release=min(0.45, length * 0.7),
            cents=o.rng.uniform(-22, 22),
        )

    if bar == 0 or (bar == 4 and section in (0, 2, 5, 6)):
        hit("crash" if section in (1, 2, 6, 7) else "wash", 0, 0.7, -0.21, -1, 3.2)
        hit("boom", 0, 2.5, 0, 2, 1.4)
    if section == 4 and bar < 6:
        return
    if bar == 7:
        o.play("wash", t + BAR, -2, 1.43, 0.48, 0.36, reverse=True, release=0.37)
    if section in (0, 2, 5, 6) or bar % 2 == 0:
        hit("boom", 6 if bar % 2 else 5, 1.62, 0, 3, 0.68)
    for i in [0, 3, 5, 9] if bar % 2 == 0 else [0, 4, 6, 8, 11]:
        hit("hide", i, 1.64 if i in (0, 5, 6) else 1.03, -0.12, -8)
        hit("tom", i, 1.18, 0.18, -4)
    for i in [2, 4, 7, 8, 10, 11] if bar % 2 == 0 else [2, 3, 5, 7, 9, 10]:
        hit("sticks", i, 0.5 if i % 3 else 0.79, -0.35, 1)
        if i in (2, 7, 10):
            hit("high", i, 0.53, 0.42, 3)
    if section != 0 or bar >= 4:
        for i in (3, 9):
            hit("snare", i, 0.75, 0.1, -3, 0.31)
            hit("snare", i - 0.135, 0.29, -0.44, 1, 0.2)
        for i in (0, 3, 6, 9):
            hit("ride", i, 0.23 if i else 0.32, 0.36, 0, 0.35)
    if bar in (3, 7):
        for i in range(8):
            hit("snare", 8 + i * 0.5, 0.15 + 0.068 * i, -0.22 + 0.06 * i, -2, 0.14)
            hit("high" if i < 4 else "tom", 8 + i * 0.5, 0.49 + 0.04 * i, 0.4 - 0.1 * i, -i, 0.26)


def write(path, audio):
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ar",
            str(RATE),
            "-ac",
            "2",
            "-i",
            "pipe:0",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "192k",
            "-metadata",
            "title=Bring Them Home",
            "-metadata",
            "album=Hammy Havoc - Starfall",
            str(path),
        ],
        input=audio.astype("<f4").tobytes(),
        check=True,
    )


def render():
    prepare()
    end = LEAD + BAR * len(BARS)
    o = Orchestra(end + 9)
    for j, symbol in enumerate(BARS):
        t = LEAD + j * BAR
        s, bar = divmod(j, 8)
        chord = HARMONY[symbol]
        rhythm(o, t, s, bar, chord)
        bed(o, t, s, bar, chord)
        melody(o, t, s, bar)
        drums(o, t, s, bar)
    # Fold all sample releases and hall tails across the game loop, including
    # the tiny amount of pre-roll on the downbeat.
    a, b = round(LEAD * RATE), round(end * RATE)
    full = master(o.mix)
    loop = full[a:b].copy()
    loop[: len(full) - b] += full[b:]
    loop[-a:] += full[:a]
    assert len(loop) == round(len(BARS) * BAR * RATE)
    assert np.isfinite(loop).all() and np.max(np.abs(loop)) < 1
    write(ROOT / "public/score/bring-them-home.mp3", loop)

    # Concert ending for listening outside the game.
    for voice, pitch, vol, pan in [
        ("low", 40, 0.92, 0.17),
        ("brass", 40, 0.62, 0.03),
        ("horn", 52, 0.72, -0.3),
        ("horn", 59, 0.61, 0.27),
        ("strings", 67, 0.65, -0.42),
        ("strings", 76, 0.53, 0.44),
        ("choir", 55, 0.36, 0.05),
        ("choir", 64, 0.28, -0.35),
    ]:
        o.play(voice, end, pitch, 2.4, vol, pan, release=1.3)
    o.play("boom", end, 2, 2, 2.2, release=1)
    o.play("crash", end, -2, 3, 0.65, release=1.8)
    for i, n in enumerate([64, 67, 71, 76]):
        o.play("piano", end + 1.92 + i * 0.32, n, 2, 0.81, -0.12, release=2)
    write(ROOT / "Bring-Them-Home.mp3", master(o.mix)[a - int(0.12 * RATE) :])


if __name__ == "__main__":
    render()
