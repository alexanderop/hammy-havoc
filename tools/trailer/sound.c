#define _POSIX_C_SOURCE 200809L
#include "film.h"

#define LENGTH (FRAMES * RATE / FPS)
static Stereo mixdown[REVEAL_SECONDS * RATE];

static void track(const char *file, double start, double offset, double duration, float gain,
                  bool score) {
  int first = lround(start * RATE), n = lround(duration * RATE);
  char cmd[512];
  snprintf(cmd, sizeof cmd, "ffmpeg -v error -ss %.6f -i %s -vn -t %.6f -ar %d -ac 2 -f f32le -",
           offset, file, duration, RATE);
  FILE *in = popen(cmd, "r");
  if (!in)
    fail("Cannot start audio decoder");
  Stereo frame;
  int i = 0;
  for (; fread(&frame, sizeof frame, 1, in) == 1; i++) {
    if (i >= n || i + first >= REVEAL_SECONDS * RATE)
      continue;
    float t = i / (float)RATE;
    float volume = gain * smooth(0, .019, t) * smooth(duration, duration - .055, t);
    if (score) {
      volume *= smooth(0, 1.08, t) * smooth(70.29, 68.21, t);
      // Leave space for the hand-heart, then for the announcer.
      volume *= 1 - .88f * smooth(28.8, 29.52, t) * smooth(30.72, 30.48, t);
      volume *= 1 - .91f * smooth(57.69, 59.42, t) * smooth(61.43, 61.29, t);
    }
    mixdown[first + i].left += volume * frame.left;
    mixdown[first + i].right += volume * frame.right;
  }
  if (pclose(in) || i < n - RATE / 25)
    fail(file);
}
static void pan(int i, float v, float p) {
  if (i < 0 || i >= REVEAL_SECONDS * RATE)
    return;
  mixdown[i].left += v * sqrtf(1 - p);
  mixdown[i].right += v * sqrtf(1 + p);
}
static void impact(float start, float level, float pitch) {
  for (int i = 0; i < RATE * 2; i++) {
    float t = i / (float)RATE;
    float phase = 2 * PI * pitch * (t + .042f * (1 - expf(-31 * t)));
    float env = level * smooth(0, .004, t) * expf(-4.3f * t);
    pan(lroundf(start * RATE) + i, env * (sinf(phase) + .36f * sinf(2.013f * phase)), 0);
  }
}
static void sweep(float when, float length, float level, float width, float pitch) {
  int n = length * RATE;
  float low = 0, body = 0, phase = 0;
  for (int i = 0; i < n; i++) {
    float u = i / (float)n, p = smooth(.14, .93, u);
    float profile = fourth(sinf(PI * u));
    float hiss = 2 * random01(i + (unsigned)(when * 613001)) - 1;
    low += .009f * (hiss - low);
    body += (.018f + .138f * profile) * (hiss - body);
    phase += (pitch * (1.38f - .68f * p) + 8 * profile) * 2 * PI / RATE;
    float sample = low * 3 + .75f * body + .19f * sinf(phase) + .099f * sinf(2.04f * phase);
    pan(lroundf(when * RATE) + i - n / 2, sample * level * profile, width * (2 * p - 1));
  }
}
static void chime(float when, float hz, float volume) {
  for (int i = 0; i < 2 * RATE; i++) {
    float t = i / (float)RATE, angle = 2 * PI * hz * t;
    float bell = sinf(angle) + .35f * sinf(angle * 2.013f) + .12f * sinf(angle * 3.94f);
    pan(lroundf(when * RATE) + i, bell * volume * smooth(0, .012f, t) * expf(-3.1f * t),
        .27f * sinf(t * 5));
  }
}
static void engines(float start, float end) {
  float phase = 0, air = 0;
  for (int i = start * RATE; i < end * RATE; i++) {
    float t = i / (float)RATE, u = t - start;
    float env = smooth(0, .35, u) * smooth(end, end - .22, t);
    float rev = .5f + .5f * sinf(2.4f * u - 1.6f);
    phase += (65 + 36 * rev + 7 * sinf(4 * u)) * 2 * PI / RATE;
    air += .059f * ((2 * random01(i) - 1) - air);
    float motor = .038f * sinf(phase) + .023f * sinf(phase * 2.01f) + .014f * sinf(phase * 4.01f);
    pan(i, env * (motor + .18f * air), .4f * sinf(3.14f * u));
  }
}
void sound(FILE *out) {
  // The concert mix has a 120 ms pickup before bar one. Enter at bar 33.
  track("Bring-Them-Home.mp3", 0, 61.56, 70.40, .879, true);
  for (const Shot *s = edit; s->reel; s++) {
    if (s->volume == 0)
      continue;
    char path[128];
    snprintf(path, sizeof path, "%s.mp4", s->reel);
    track(path, s->beat * BEAT, s->in, (s[1].beat - s->beat) * BEAT, s->volume, false);
  }
  track("public/announcer/total-havoc.mp3", 59.52, 0, 2.035, 1.28, false);
  sweep(2.59, 6.1, .165, .67, 45);
  impact(3.84, .184, 49);
  sweep(7.7, 1.83, .24, -.78, 88);
  chime(9.23, 987.77, .075);
  chime(9.54, 1318.51, .045);
  impact(11.52, .245, 41);
  sweep(14.99, 3.8, .46, .54, 71);
  sweep(15.39, 1.08, .64, -.91, 179);
  impact(15.36, .41, 47);
  sweep(18.22, 1.41, .4, .96, 153);
  sweep(19.65, 1.28, .39, -.9, 192);
  for (int j = 0; j < 8; j++)
    impact(21.12f + j * .24f, j % 2 ? .114f : .162f, 76);
  sweep(23, 1, .32, -.7, 133);
  impact(29.49, .28, 59);
  impact(29.73, .167, 72);
  chime(29.93, 783.99, .078);
  sweep(30.71, 1.03, .47, .86, 84);
  impact(30.72, .44, 42);
  sweep(32.69, 1.21, .34, -.53, 109);
  sweep(34.48, 1.89, .44, .62, 98);
  engines(36.39, 46.19);
  engines(52.79, 55.71);
  sweep(36.55, 1.4, .58, -.83, 155);
  sweep(39.2, 1.2, .51, .89, 191);
  sweep(41.55, 1.46, .39, -.85, 179);
  sweep(42.59, .66, .49, .95, 254);
  sweep(44.51, 2.19, .56, -.88, 193);
  impact(46.08, .23, 54);
  sweep(49.52, 1.33, .36, .78, 83);
  impact(49.92, .351, 44);
  sweep(51.34, .83, .3, -.89, 187);
  sweep(53.78, 1.64, .52, .8, 119);
  sweep(55.69, 1.03, .48, -.9, 242);
  sweep(57.39, 2.02, .64, .76, 112);
  impact(57.6, .27, 44);
  impact(59.61, .14, 53);
  sweep(61.37, 1.23, .57, -.52, 72);
  impact(61.44, .45, 41);
  chime(63.44, 1318.51, .055);
  for (int i = 0; i < LENGTH; i++) {
    // Soft saturation on the combined peaks, keeping quiet details linear.
    Stereo *s = &mixdown[i];
    s->left = .895f * tanhf(1.38f * s->left);
    s->right = .895f * tanhf(1.38f * s->right);
  }
  if (fwrite(mixdown, sizeof(Stereo), LENGTH, out) != LENGTH)
    fail("Cannot write mix");
}

// A pair of detuned, overdriven strings. The low part follows the lobby
// arrangement, including the new chase passage under the orbital race.
static void strings(float when, float hz, float length, float level) {
  for (int side = -1; side <= 1; side += 2) {
    float freq = hz * (1 + .0041f * side), prev = 0;
    int start = lroundf(when * RATE) + side * 168;
    for (int k = 0; k < length * RATE; k++) {
      float t = k / (float)RATE;
      float a = 2 * PI * freq * (t + .0011f * (1 - expf(-65 * t)));
      float harmonic =
          sinf(a) + .53f * sinf(1.499f * a) + .34f * sinf(2.003f * a) + .15f * sinf(3.017f * a);
      float pick = (random01(k + start) * 2 - 1) * expf(-100 * t);
      float drive = tanhf((harmonic + .63f * pick) * 2.1f);
      prev += .23f * (drive - prev);
      float env = smooth(0, .002f, t) * smooth(length, length - .055f, t) * expf(-2.2f * t);
      pan(start + k, level * env * prev, side * .86f);
    }
  }
}

static void pulseBed(void) {
  static const int root[64] = {40, 40, 36, 38, 40, 43, 36, 38, 40, 40, 36, 38, 36, 43, 45, 42,
                               40, 38, 45, 36, 43, 40, 36, 35, 43, 40, 36, 38, 43, 40, 45, 35,
                               40, 40, 36, 38, 40, 43, 36, 38, 40, 41, 40, 38, 45, 36, 35, 35,
                               40, 40, 36, 38, 40, 43, 36, 38, 43, 40, 36, 38, 36, 45, 35, 35};
  for (int measure = 0; measure < 48; measure++) {
    int bar = measure < 24 ? measure : measure + 16;
    float t = 3.36f + 1.92f * measure;
    if (t < 15.9f || measure == 15 || bar == 55 || bar == 63)
      continue;
    float freq = 440 * exp2f((root[bar] - 69) / 12.f);
    float level = bar >= 56 ? .035f : .027f;
    strings(t, freq, .41, level);
    strings(t + .48f, freq, .26, level * .84f);
    strings(t + .80f, freq, .43, level);
    strings(t + 1.44f, freq * 1.5f, .36f, level);
    impact(t, .119, 54);
    impact(t + .8f, .087, 63);
    if (bar % 4 == 3)
      sweep(t + 1.9f, .83, .17, -.55, 127);
  }
}
// Kart motor with three rising gears and a stereo tyre squeal on the spin.
static void circuit(void) {
  float phase = 0, slip = 0, prev = 0;
  for (int k = 0; k < (PHOTO_TIME - 39.84) * RATE; k++) {
    float t = k / (float)RATE;
    float x = t < 1.6f ? t / 1.6f : .73f + .27f * sinf(t * 3);
    float lift = smooth(13.71f, 14.4f, t) * smooth(16.22f, 15.92f, t);
    float rev = 89 + 126 * x + 47 * fmodf(t, .89f) - lift * 54;
    phase += 2 * PI * rev / RATE;
    float noise = 2 * random01(k + 36897) - 1;
    prev += .12f * (noise - prev);
    float turn = smooth(7.14f, 7.36f, t) * smooth(8.44f, 7.55f, t);
    slip += 2 * PI * (1280 - 485 * sat(t - 7.22f) + prev * 202) / RATE;
    float engine =
        .039f * sinf(phase) + .014f * sinf(phase * 2) + .009f * sinf(phase * 4) + .04f * prev;
    float tire = .069f * turn * (sinf(slip) + .3f * sinf(slip * 2.7f) + 2 * prev);
    float env = smooth(0, .14f, t) * smooth(PHOTO_TIME - 39.84, PHOTO_TIME - 39.92, t);
    pan((int)(39.84 * RATE) + k, env * (engine * (1 - .86f * lift) + tire), .68f * sinf(t * 2.3f));
  }
  const float coins[] = {40.37, 40.59, 40.81, 41.60, 42.66, 42.82,
                         44.56, 44.7,  51.25, 52.46, 55.73};
  for (size_t j = 0; j < COUNT(coins); j++) {
    chime(coins[j], j % 2 ? 1318.51 : 987.77, .057);
    chime(coins[j] + .067, 1975.53, .031);
  }
  sweep(47.13, .53, .42, -.57, 175);
  sweep(49.68, 1.35, .35, .77, 91);
  sweep(54.84, 2.18, .34, -.88, 72);
  sweep(56.24, .69, .36, .86, 139);
  // Shutter leaves, then a short ratchet as the image locks.
  for (int j = 0; j < 3; j++) {
    float start = PHOTO_TIME + (j == 0 ? 0 : j == 1 ? .052f : .087f);
    float prev = 0;
    for (int k = 0; k < RATE / 12; k++) {
      float t = k / (float)RATE;
      float hiss = random01(k + 1937 * j) - .5f;
      float tap = (hiss - prev) * .46f + .26f * sinf(t * 2 * PI * (1040 - 190 * j));
      prev = hiss;
      pan(lroundf(start * RATE) + k, tap * expf(-126 * t) / (1 + j * .35f), j ? .25f : -.25f);
    }
  }
  chime(58.08, 659.26, .072);
  chime(58.16, 830.61, .062);
  chime(58.24, 987.77, .066);
}
void mixReveal(FILE *out) {
  // Keep the 125 BPM downbeats intact. Skip the two middle eight-bar
  // sections, so the final chord and reveal now coincide at 95.52 s.
  track("Bring-Them-Home.mp3", 3.36, .12, 46.08, .86, false);
  track("Bring-Them-Home.mp3", 49.44, 76.92, 52.56, .86, false);
  pulseBed();
  for (int i = 0; i < REVEAL_SECONDS * RATE; i++) {
    float t = i / (float)RATE;
    float a = (1 - .92f * smooth(14.86, 15.37, t) * smooth(16.08, 15.86, t)) *
              (1 - .76f * smooth(32.1, 32.4, t) * smooth(34.15, 33.52, t)) *
              (1 - .69f * smooth(45.31, 45.68, t) * smooth(47.42, 46.94, t)) *
              (1 - .98f * smooth(PHOTO_TIME - .10, PHOTO_TIME, t) * smooth(58.12, 57.94, t)) *
              (1 - .98f * smooth(77.29, 77.72, t) * smooth(80.48, 80.14, t));
    mixdown[i].left *= a;
    mixdown[i].right *= a;
  }
  for (const Shot *s = reveal; s->reel; s++) {
    if (!s->volume)
      continue;
    char path[128];
    snprintf(path, sizeof path, "%s.mp4", s->reel);
    track(path, s->beat * BEAT, s->in, (s[1].beat - s->beat) * BEAT, s->volume, false);
  }
  const float hits[] = {.12,   1.09,  2.87,  5.04,  5.87,  6.54,  7.72,  9.26,  11.67, 12.67,
                        15.99, 18.60, 20.64, 22.08, 23.68, 24.96, 27.03, 29.33, 30.24, 32.4,
                        34.08, 36.85, 38.33, 39.84, 40.89, 42.48, 43.97, 47.23, 48.27, 50.63,
                        52.16, 53.64, 55.54, 58.08, 59.04, 62.23, 63.38, 66.55, 69.23, 70.96,
                        73.09, 74.04, 76.12, 77.29, 80.16, 81.89, 82.64, 83.37, 84.52, 86.36,
                        87.02, 88.8,  89.86, 90.78, 91.92, 93.43, 94.19, 95.52, 98.11};
  for (size_t j = 0; j < COUNT(hits); j++) {
    float t = hits[j];
    impact(t, j == COUNT(hits) - 2 ? .44f : .205f, 42 + 7 * (j % 3));
    sweep(t - .035f, j % 3 ? 1.12f : .65f, .28f, j % 2 ? .81f : -.83f, 94 + 31 * (j % 4));
  }
  sweep(2.15, 5.1, .24, .71, 53);
  sweep(15.26, 2.1, .23, -.76, 85);
  for (int j = 0; j < 14; j++)
    impact(16.01 + j * .234f, .124, 81);
  engines(4.99, 5.89);
  engines(35.64, 39.83);
  circuit();
  engines(62.23, 71.88);
  engines(74.04, 76.84);
  engines(89.86, 90.78);
  const float signals[] = {.25,   7.74,  22.08, 23.68, 26.85, 32.38, 34.16, 39.84, 43.89,
                           47.29, 59.04, 66.47, 76.18, 79.13, 80.16, 82.1,  95.62, 98.41};
  for (size_t j = 0; j < COUNT(signals); j++) {
    chime(signals[j], 659.26, .072);
    chime(signals[j] + .105, 987.77, .044);
  }
  const float bursts[] = {5.87, 10.07, 19.92, 20.83, 25.72, 26.29, 28.49, 29.43, 31.61};
  for (size_t j = 0; j < COUNT(bursts); j++) {
    track("Dual-Wield.mp4", bursts[j], 2.08, .61, .55, false);
    impact(bursts[j], .13, 77);
  }
  track("Prism-Showcase.mp4", 11.92, 6.11, .72, .56, false);
  track("Prism-Showcase.mp4", 25.87, 11.18, 1.12, .47, false);
  track("Crownwing-Dawnstar.mp4", 92.42, 9.81, 1.42, .83, false);
  sweep(93.92, .94, .52, -.93, 209);
  sweep(94.81, 1.16, .63, .89, 82);
  dialogue(mixdown);
  for (int i = 0; i < REVEAL_SECONDS * RATE; i++) {
    float a =
        smooth(0, .16f * RATE, i) * smooth(REVEAL_SECONDS * RATE, (REVEAL_SECONDS - .6f) * RATE, i);
    mixdown[i].left = .735f * tanhf(1.29f * mixdown[i].left) * a;
    mixdown[i].right = .735f * tanhf(1.29f * mixdown[i].right) * a;
  }
  if (fwrite(mixdown, sizeof(Stereo), COUNT(mixdown), out) != COUNT(mixdown))
    fail("Reveal mix");
}
