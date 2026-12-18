#define _POSIX_C_SOURCE 200809L
#include "film.h"
#include <pthread.h>
#include <string.h>

#define ARENA "Arena-tour"
#define DUAL "Dual-Wield"
#define MECH "Crownwing-Dawnstar"
#define RACE "Slipstream-Aurora-Run"
#define PRISM "Prism-Showcase"
#define HEART "Ranger-Heartbeat"
#define RUN "Ranger-Footwork"

// Beat, reel, source seconds, rate, lens in/out, center x/y, production sound.
// The intro and finale use the 3D renderer on either side of this list.
// clang-format off
const Shot edit[]={
 {32,ARENA,.04,1,1.37,1,.5,.534,0},
 {38,ARENA,4.59,1,1.07,1,.5,.534,0},
 {41,ARENA,9.12,1,1,1.13,.5,.534,0},
 {44,RUN,10.06,1,2.1,2.36,.75,.465,0},
 {48,DUAL,1.48,1,1.12,1.23,.5,.496,.62},
 {52,DUAL,7.77,1,1.21,1.13,.5,.492,.63},
 {56,DUAL,12.08,1,1.15,1.24,.5,.50,.66},
 {60,HEART,3.54,.5,1.26,1.53,.5,.399,0},
 {64,MECH,.10,1,1.12,1.06,.472,.448,.62},
 {68,MECH,3.02,1,1.11,1,.5,.483,.5},
 {72,MECH,6.03,1,1.07,1.16,.5,.49,.51},
 {76,RACE,6.18,1,1.66,1.55,.5,.553,0},
 {80,RACE,9.4,1,1.57,1.65,.5,.553,0},
 {84,RACE,12.04,1,1.62,1.56,.5,.553,0},
 {88,RACE,16.3,1,1.57,1.65,.5,.553,0},
 {92,RACE,21.14,1,1.65,1.56,.5,.553,0},
 {96,PRISM,5.59,1,1.14,1.19,.5,.49,.44},
 {100,PRISM,10.91,1,1.16,1.26,.5,.49,.45},
 {103,MECH,8.05,1,1.03,1.12,.5,.492,.66},
 {106,MECH,9.5,1,1.09,1,.5,.5,.75},
 {110,RACE,35.87,1,1.57,1.65,.5,.553,0},
 {114,RACE,46.84,1,1.57,1.65,.5,.553,0},
 {116,MECH,12.16,1,1,1.22,.5,.5,.54},
 {.beat=120}
};
// clang-format on
void fail(const char *msg) {
  fprintf(stderr, "Trailer: %s\n", msg);
  exit(EXIT_FAILURE);
}
static int cut(const Shot *shot) { return lround(shot->beat * BEAT * FPS); }
static void writeFrame(Pixel *p) {
  if (fwrite(p, sizeof(Pixel), W * H, stdout) != W * H)
    fail("Cannot write picture");
}
void playShot(const Shot *shot, int n, bool wideScreen) {
  int width = wideScreen ? W : REVEAL_W, height = wideScreen ? H : REVEAL_H;
  int w = 1280, h = 720, hz = 30;
  if (!strcmp(shot->reel, RACE)) {
    w = 1920;
    h = 1080;
    hz = 60;
  }
  if (!strcmp(shot->reel, HEART)) {
    w = 1600;
    h = 900;
    hz = 60;
  }
  if (!strcmp(shot->reel, RUN)) {
    w = 1440;
    h = 708;
    hz = 60;
  }
  if (!strcmp(shot->reel, DUAL) || !strcmp(shot->reel, PRISM)) {
    w = 1440;
    h = 810;
  }

  int last = lround((n - 1) * hz * shot->speed / FPS);
  char cmd[512];
  snprintf(cmd, sizeof cmd,
           "ffmpeg -v error -ss %.6f -i %s.mp4 -an -frames:v %d -pix_fmt rgb24 -f rawvideo -",
           shot->in, shot->reel, last + 1);
  FILE *in = popen(cmd, "r");
  Pixel *src = malloc(w * h * sizeof(Pixel)), *out = malloc(width * height * sizeof(Pixel));
  if (!in || !src || !out)
    fail("Cannot open source");
  int index = -1;
  for (int f = 0; f < n; f++) {
    int target = lround(f * hz * shot->speed / FPS);
    while (index < target) {
      if (fread(src, sizeof(Pixel), w * h, in) != (size_t)(w * h))
        fail(shot->reel);
      index++;
    }
    float time = f / (float)FPS;
    float u = f / (float)n;
    float zoom = shot->zoom + (shot->endZoom - shot->zoom) * smooth(0, 1, u);
    float light = shot == edit ? .83f * (1 - smooth(0, .39, time)) : 0;
    float fade = wideScreen && shot->beat == 60 ? 1 - smooth(.805, 1, u) : 1;
    float scale = w / (width * zoom);
    for (int j = 0; j < height; j++) {
      float b = (j + .5f - height * .5f) * scale + shot->centerY * h;
      for (int i = 0; i < width; i++) {
        float a = (i + .5f - width * .5f) * scale + shot->centerX * w;
        V c = sample(src, w, h, a, b);
        float vig = 1 - .49f * (sq(i / (float)width - .5f) + sq(j / (float)height - .5f));
        c = add(mul(c, 1.105f), v(-.048, -.039, -.026));
        c = mix(mul(c, vig), v(.902, .987, 1), light);
        if (!wideScreen) {
          float l = dot(c, v(.23, .66, .11));
          c = mix(v(l, l, l), c, .89f);
          c = add(c, mul(v(-.017, .009, .019), 1 - l));
        }
        out[j * width + i] = rgb(mul(c, fade));
      }
    }
    if (!wideScreen)
      stampFrame(out, (cut(shot) + f) / (float)FPS);
    if (fwrite(out, sizeof(Pixel), width * height, stdout) != (size_t)(width * height))
      fail("Cannot write shot");
  }
  free(src);
  free(out);
  if (pclose(in))
    fail("Video decoder failed");
}

typedef struct {
  int frame;
  Pixel *pixels;
  bool outro;
} Job;
static void *render(void *job) {
  Job *j = job;
  if (j->outro)
    endCard(j->pixels, j->frame / (float)FPS);
  else
    cinematic(j->pixels, j->frame / (float)FPS);
  return NULL;
}
void sequence(int start, int end, bool outro) {
  size_t count = outro ? REVEAL_W * REVEAL_H : W * H;
  enum { BATCH = 6 };
  Job jobs[BATCH];
  pthread_t threads[BATCH];
  for (int i = 0; i < BATCH; i++) {
    jobs[i].outro = outro;
    jobs[i].pixels = malloc(count * sizeof(Pixel));
    if (!jobs[i].pixels)
      fail("Cannot allocate frame");
  }
  for (int f = start; f < end; f += BATCH) {
    int n = end - f < BATCH ? end - f : BATCH;
    for (int i = 0; i < n; i++) {
      jobs[i].frame = f + i;
      if (pthread_create(&threads[i], NULL, render, jobs + i))
        fail("Cannot start render");
    }
    for (int i = 0; i < n; i++) {
      if (pthread_join(threads[i], NULL))
        fail("Cannot join render");
      if (fwrite(jobs[i].pixels, sizeof(Pixel), count, stdout) != count)
        fail("Cannot write sequence");
    }
  }
  for (int i = 0; i < BATCH; i++)
    free(jobs[i].pixels);
}
int main(int argc, char **argv) {
  if (argc != 2)
    fail("Expected reveal, voices, captions, sound, picture, cover, intro or gameplay");
  if (!strcmp(argv[1], "reveal")) {
    multiplayer();
    return 0;
  }
  if (!strcmp(argv[1], "voices")) {
    mixReveal(stdout);
    return 0;
  }
  if (!strcmp(argv[1], "captions")) {
    captions();
    return 0;
  }
  if (!strcmp(argv[1], "sound")) {
    sound(stdout);
    return 0;
  }
  if (!strcmp(argv[1], "cover")) {
    prepare();
    lettering();
    Pixel *p = malloc(W * H * sizeof(Pixel));
    if (!p)
      fail("Cannot allocate cover");
    cinematic(p, -1);
    writeFrame(p);
    free(p);
    return 0;
  }
  if (!strcmp(argv[1], "intro")) {
    prepare();
    sequence(0, cut(edit), false);
    return 0;
  }
  bool full = !strcmp(argv[1], "picture");
  if (!full && strcmp(argv[1], "gameplay"))
    fail("Unknown render mode");
  if (full) {
    prepare();
    lettering();
    fprintf(stderr, "Rendering prologue\n");
    sequence(0, cut(edit), false);
  }
  const Shot *s = edit;
  for (; s->reel; s++) {
    fprintf(stderr, "%6.2f  %s\n", s->beat * BEAT, s->reel);
    playShot(s, cut(s + 1) - cut(s), true);
  }
  if (full) {
    fprintf(stderr, "Rendering finale\n");
    sequence(cut(s), FRAMES, false);
  }
  return 0;
}
