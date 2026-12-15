"""Small sample player for VSCO 2 Community Edition (CC0). See README for credits."""

import warnings
from concurrent.futures import ThreadPoolExecutor
from functools import cache
from pathlib import Path
from time import sleep
from urllib.parse import quote
from urllib.request import urlopen

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, uniform_filter1d

RATE = 44100
REV = "440300901dfe9275fd84e0b7763af1f8443ae62e"
CACHE = Path.home() / ".cache" / "hammy-havoc" / REV


# Sample filenames use C3 for middle C in the orchestral sections.
def key(note):
    return (
        24
        + int(note[-1]) * 12
        + ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].index(note[:-1])
    )


def section(pattern, notes, takes=1, transpose=0):
    return {
        key(n) + transpose: [pattern.format(n, i + 1) for i in range(takes)] for n in notes.split()
    }


def drum(pattern, takes=1):
    return {0: ["VSCO 1 Percussion/" + pattern.format(i + 1) for i in range(takes)]}


BANK = {
    "bass": section(
        "Strings/Solo Contrabass/Spic/BKCtbss_Spic_{}_v3_rr{}", "E0 G0 A#0 C1 D1 E1", 2
    ),
    "cello": section("Strings/Cello Section/spic/spic_{}_v2_RR{}", "C1 E1 G1 B1 D2 F2 A2 C3 E3", 2),
    "viola": section(
        "Strings/Viola Section/spic/Violas_spic_{}_v2_rr{}", "C2 E2 G2 B2 D3 F3 A3 C4", 2
    ),
    "bow": section(
        "Strings/Violin Section/Spic/VlnEns_Spic_{}_v2_rr{}", "G2 B2 D3 F#3 A3 C4 E4 G4 B4", 2
    ),
    "strings": section(
        "Strings/Violin Section/susVib/VlnEns_susVib_{}_v2", "G2 B2 D3 F#3 A3 C4 E4 G4 B4"
    ),
    "low": section("Strings/Cello Section/susvib/susvib_{}_v3_1", "C1 E1 G1 B1 D2 F2 A2 C3 E3"),
    "horn": section("Brass/F Horn/sus/MOHorn_sus_{}_v3_1", "G1 A#1 D2 F2 A2 C3"),
    "trumpet": section("Brass/Trumpet/sus/Sum_SHTrumpet_sus_{}_v3_rr1", "A2 C3 D#3 G3 A#3 D4 F4"),
    "brass": section("Brass/Tenor Trombone/sus/tenortbn_sus_{}_v3_1", "D#1 F1 A#1 D2 F2 C3"),
    "stab": section("Brass/Tenor Trombone/stac/tenortbn_stac_{}_v3_rr{}", "F1 A#1 F2 A#2", 2),
    "piano": section("Keys/Upright Nr1/UR1_{}_mf_RR1", "C3 G3 C4 G4 C5 G5 C6", transpose=-12),
    "boom": drum("drums/bass/bdrum_fff_{}", 2),
    "hide": drum("drums/other/ethnic/giant/mallet/EthnicLargeMallet_hit_ff_{}", 2),
    "sticks": drum("drums/other/ethnic/giant/sticks/EthnicLargeSticks_hit_f_{}", 2),
    "tom": drum("drums/tenor/tenor_lower/tenor_f_{}", 2),
    "high": drum("drums/tenor/tenor_higher/tenorH_f_{}", 2),
    "snare": drum("drums/snare/drum3_marching/snare3_f_{}", 2),
    "crash": drum("varMetal/Cymbals/clash/crash_hit_ff_loose"),
    "wash": drum("varMetal/Cymbals/susp/susp_hit_softmall_f"),
    "ride": drum("varMetal/Cymbals/susp/susp_hit_woodmall_p"),
}


def fetch(name):
    target = CACHE / (name + ".wav")
    if target.exists():
        return target
    target.parent.mkdir(parents=True, exist_ok=True)
    url = f"https://raw.githubusercontent.com/sgossner/VSCO-2-CE/{REV}/{quote(name)}.wav"
    for attempt in range(3):
        try:
            with urlopen(url, timeout=30) as response:
                data = response.read()
            if data[:4] != b"RIFF" or data[8:12] != b"WAVE":
                raise ValueError(f"Expected WAV from {url}")
            target.write_bytes(data)
            return target
        except OSError:
            if attempt == 2:
                raise
            sleep(attempt + 1)


def prepare():
    names = [name for patch in BANK.values() for takes in patch.values() for name in takes]
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(fetch, names))


@cache
def sample(name):
    with warnings.catch_warnings():
        warnings.filterwarnings("ignore", "Chunk .non-data. not understood", wavfile.WavFileWarning)
        rate, x = wavfile.read(fetch(name))
    x = x.astype(np.float32)
    if x.ndim == 2:
        x = x.mean(axis=1)
    # Match the ensemble onsets and normalize by the loudest 60 ms, not
    # individual peaks. Leave a few ms of breath before the transient.
    onset = np.argmax(abs(x) > 0.045 * abs(x).max())
    x = x[max(0, onset - int(0.007 * rate)) :][: 5 * rate]
    size = int(0.06 * rate)
    rms = np.sqrt((x[: len(x) // size * size].reshape(-1, size) ** 2).mean(axis=1).max())
    return rate, x / rms


def synthetic(voice, pitch, t):
    freq = 440 * 2 ** ((pitch - 69) / 12)
    phase = 2 * np.pi * freq * t
    if voice == "sub":
        return (np.sin(phase) + 0.27 * np.sin(2 * phase) + 0.13 * np.sin(3 * phase)) * np.exp(
            -1.6 * t
        )
    # A small shifting vowel choir. The vocal formants stay fixed as the
    # fundamental moves, and each singer has an independent vibrato.
    x = np.zeros_like(t)
    for singer in range(5):
        phase_i = phase * (1 + 0.0027 * (singer - 2)) + 2.4 * singer
        phase_i += 0.00055 * freq * np.sin(2 * np.pi * (4.4 + 0.22 * singer) * t + singer)
        for h in range(1, int(3500 / freq) + 1):
            f = h * freq
            amp = sum(
                a * np.exp(-(((f - center) / width) ** 2))
                for center, width, a in [
                    (250, 170, 0.42),
                    (730, 155, 1),
                    (1120, 170, 0.45),
                    (2550, 260, 0.16),
                ]
            )
            x += amp * np.sin(h * phase_i) / np.sqrt(h)
    return x / np.sqrt(np.mean(x * x))


class Orchestra:
    def __init__(self, seconds):
        self.mix = np.zeros((round(RATE * seconds), 2), dtype=np.float32)
        self.rng = np.random.default_rng(4712)
        self.takes = {}

    def play(
        self,
        voice,
        time,
        pitch,
        length,
        volume,
        pan=0,
        *,
        attack=0.003,
        release=0.075,
        cents=0,
        reverse=False,
    ):
        start = round((time + self.rng.uniform(-0.008, 0.008)) * RATE)
        n = round((length + release) * RATE)
        if voice in ("sub", "choir"):
            x = synthetic(voice, pitch, np.arange(n) / RATE)
        else:
            patch = BANK[voice]
            root = min(patch, key=lambda k: abs(k - pitch))
            choices = patch[root]
            take = self.takes.get((voice, root), 0)
            self.takes[voice, root] = (take + 1) % len(choices)
            rate, y = sample(choices[take])
            step = rate / RATE * 2 ** ((pitch - root + cents / 100) / 12)
            n = min(n, int(len(y) / step))
            x = np.interp(np.arange(n) * step, np.arange(len(y)), y)
        a = min(n, round(RATE * attack))
        r = min(n, round(RATE * release))
        x[:a] *= np.linspace(0, 1, a)
        x[-r:] *= np.linspace(1, 0, r) ** 1.5
        if reverse:
            x = x[::-1]
            start -= n
        if start < 0:
            x = x[-start:]
            start = 0
        out = self.mix[start : start + len(x)]
        out += (volume * x[: len(out), None]) * np.sqrt([1 - pan, 1 + pan])


def master(mix):
    # Shared stereo concert hall with discrete early reflections, then a
    # diffuse tail. Keep the low octave out of the hall.
    rng = np.random.default_rng(617)
    dry = signal.sosfilt(
        signal.butter(2, 31, "highpass", fs=RATE, output="sos"), mix, axis=0
    ).astype(np.float32)
    send = signal.sosfilt(
        signal.butter(2, [165, 6300], "bandpass", fs=RATE, output="sos"), dry.mean(axis=1)
    ).astype(np.float32)
    t = np.arange(2 * RATE) / RATE
    for side in range(2):
        ir = rng.normal(size=len(t)) * np.exp(-3.45 * t) * np.clip((t - 0.028) * 18, 0, 1)
        ir *= 0.41 / np.linalg.norm(ir)
        for delay, gain in ((0.021, 0.16), (0.039, -0.12), (0.067, 0.09)):
            ir[int((delay + rng.uniform(-0.006, 0.006)) * RATE)] += gain
        dry[:, side] += signal.oaconvolve(send, ir.astype(np.float32))[: len(dry)]
    # Stereo-linked compression with lookahead for percussion peaks.
    peak = maximum_filter1d(abs(dry).max(axis=1), size=int(0.19 * RATE))
    gain = uniform_filter1d(np.maximum(peak / 7, 1) ** (-0.55), size=int(0.14 * RATE))
    return (0.92 * np.tanh(dry * gain[:, None] / 9.6)).astype(np.float32)
