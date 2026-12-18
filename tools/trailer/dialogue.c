#define _POSIX_C_SOURCE 200809L
#include "film.h"

enum Voice { COMMANDER, COPILOT, UNSTOPPABLE, HAVOC, PICKUP, WHISKER, SMALL };
static const char *files[] = {
    "tools/trailer/reveal/commander.flac", "tools/trailer/reveal/copilot.flac",
    "public/announcer/unstoppable.mp3",    "public/announcer/total-havoc.mp3",
    "tools/trailer/reveal/pickup.flac",    "tools/trailer/reveal/whisker.flac",
    "tools/trailer/reveal/small.flac"};
typedef struct {
  double start;
  enum Voice voice;
  double in, out;
  const char *line;
} Cue;
// clang-format off
static const Cue lines[]={
 {0.26,COMMANDER,0,1.98,"Rangers. Look around you."},
 {3.04,COMMANDER,2.13,4.92,"Every pilot here was told the same thing."},
 {7.74,COMMANDER,4.99,6.35,"You're too small."},
 {9.28,COMMANDER,6.61,8.17,"Too small to hold the line."},
 {11.01,COMMANDER,8.4,10.22,"Too small to turn a battle."},
 {13.36,COMMANDER,14.01,16.48,"So today… prove them wrong."},
 {17.19,COMMANDER,36.24,37.44,"Fight as a team."},
 {18.92,COMMANDER,19.86,22.82,"Or go free for all, and take on everyone."},
 {22.03,COPILOT,2.94,6.81,"Eleven arenas. Eight players.\nOne very bad idea."},
 {26.85,COPILOT,6.84,8.17,"Jetpack online."},
 {30.2,UNSTOPPABLE,0,1.72,"Unstoppable!"},
 {32.38,COPILOT,0,1.61,"Pilot link established."},
 {34.16,COPILOT,10.70,11.98,"Crownwing is ready."},
 {35.84,COPILOT,12,13.45,"You're cleared for takeoff."},
 {39.69,COPILOT,13.53,16.27,"Slipstream. Three laps in orbit."},
 {43.67,PICKUP,0,1.53,"Twenty-three power-ups."},
 {45.48,PICKUP,1.59,3.04,"And you picked… a banana?"},
 {52.82,COPILOT,18.48,20.36,"That was the last guardrail."},
 {57.04,WHISKER,0,.88,"By a whisker!"},
 {59.27,COMMANDER,17.74,18.80,"Take their flag."},
 {60.81,COMMANDER,18.81,19.77,"Bring it home."},
 {63.82,COPILOT,23.34,25.30,"Relax. I have a plan."},
 {66.47,COPILOT,20.38,21.32,"Incoming!"},
 {70.65,COPILOT,25.34,28.10,"Okay, new plan. Drive!"},
 {76.18,COPILOT,28.15,29.52,"Flag captured."},
 {77.73,SMALL,0,1.19,"Still too small?"},
 {79.13,COPILOT,31.65,32.70,"Rematch?"},
 {80.26,COMMANDER,23.03,24.79,"You can train against bots."},
 {82.14,COMMANDER,24.92,26.80,"You can build your own arenas."},
 {84.56,COMMANDER,26.88,28.68,"But when your friends come online…"},
 {86.91,COMMANDER,28.73,30.94,"that's when we find out\nwhat you're made of."},
 {89.69,COMMANDER,31.08,33.49,"Rangers… make some noise!"},
 {93.39,HAVOC,0,2.05,"Total havoc!"},
 {95.91,COMMANDER,33.55,34.65,"Hammy Havoc."},
 {98.45,COMMANDER,34.71,36.22,"Play free in your browser."}
};
// clang-format on
static void stamp(double t) {
  int ms = lround(t * 1000);
  printf("%02d:%02d:%02d,%03d", ms / 3600000, ms / 60000 % 60, ms / 1000 % 60, ms % 1000);
}
void captions(void) {
  for (size_t k = 0; k < COUNT(lines); k++) {
    Cue q = lines[k];
    double next = k + 1 < COUNT(lines) ? lines[k + 1].start : REVEAL_SECONDS;
    printf("%zu\n", k + 1);
    stamp(q.start);
    printf(" --> ");
    stamp(fmin(next - .025, q.start + fmax(1.21, q.out - q.in + .25)));
    printf("\n%s\n\n", q.line);
  }
}
#define SAMPLES (REVEAL_SECONDS * RATE)
static float voice[SAMPLES], duck[SAMPLES];
void dialogue(Stereo *bed) {
  // Read each performance once, then place takes by sample. Short, different
  // reflections in the left and right channels keep the dry voice centered.
  for (size_t channel = 0; channel < COUNT(files); channel++) {
    char cmd[320];
    snprintf(cmd, sizeof cmd, "ffmpeg -v error -i %s -ar %d -ac 1 -f f32le -", files[channel],
             RATE);
    FILE *in = popen(cmd, "r");
    float *src = malloc(40 * RATE * sizeof(float));
    if (!in || !src)
      fail("Cannot open voice");
    int total = fread(src, sizeof(float), 40 * RATE, in);
    if (pclose(in))
      fail(files[channel]);
    for (size_t k = 0; k < COUNT(lines); k++) {
      Cue q = lines[k];
      if (q.voice != channel)
        continue;
      int start = lround(q.start * RATE), first = lround(q.in * RATE),
          n = lround((q.out - q.in) * RATE);
      if (n <= 0 || first < 0 || first + n > total || start < RATE / 5 ||
          start + n + RATE / 2 > SAMPLES)
        fail(q.line);
      float bass = 0, air = 0;
      double sum = 0;
      for (int j = 0; j < n; j++) {
        float x = src[first + j];
        bass += ((channel == COPILOT || channel == PICKUP || channel == WHISKER) ? .021f : .009f) *
                (x - bass);
        air += .39f * (x - air);
        float v = x - bass + .32f * (x - air);
        v *= smooth(0, .009f * RATE, j) * smooth(0, .021f * RATE, n - j);
        voice[start + j] = v;
        sum += v * v;
      }
      float gain = fminf(6, .172f / sqrtf(sum / n + 1e-8f));
      for (int j = 0; j < n; j++) {
        float v = voice[start + j] * gain;
        voice[start + j] = .58f * tanhf(2.13f * v);
      }
      for (int j = -RATE / 5; j < n + RATE / 2; j++) {
        float a = smooth(-RATE * .20f, 0, j) * smooth(n + RATE * .50f, n, j);
        duck[start + j] = fmaxf(a, duck[start + j]);
      }
    }
    free(src);
  }
  for (int i = 0; i < SAMPLES; i++) {
    float base = .95f - .57f * duck[i];
    float near = voice[i] + (i >= 6240 ? .064f * voice[i - 6240] : 0);
    bed[i].left = base * bed[i].left + near + (i >= 1557 ? .091f * voice[i - 1557] : 0);
    bed[i].right = base * bed[i].right + near + (i >= 2091 ? .086f * voice[i - 2091] : 0);
  }
}
