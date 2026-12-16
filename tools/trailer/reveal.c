#include "film.h"
#include <string.h>

// The reveal uses wall-clock seconds so its voice cues can share the cut points.
#define R(t, source) {t / BEAT, "tools/trailer/reveal/Rangers", source, 1, 1.012, 1.062, .5, .5, 0}
#define P(t, source) {t / BEAT, "tools/trailer/reveal/Rangers", source, 1, 1.25, 1.06, .5, .5, 0}
#define CUT(t, reel, source, g) {t / BEAT, reel, source, 1, 1.02, 1.09, .5, .5, g}
#define POV(t, reel, source) {t / BEAT, reel, source, 1, 1.27, 1.32, .5, .5, .76}
#define CGI(t, source) {t / BEAT, "pilot", source, 1, 0, 0, 0, 0, 0}
#define BLACK(t) {t / BEAT, "black", 0, 1, 0, 0, 0, 0, 0}
#define D "Dual-Wield"
#define G "Prism-Showcase"
#define M "Crownwing-Dawnstar"
#define B "Ranger-Heartbeat"
#define K(t, source) {t / BEAT, "tools/trailer/reveal/Orbit", source, 1, 1, 1.025, .5, .5, 0}
#define WIDE(t, source) {t / BEAT, "tools/trailer/reveal/Workshop", source, 1, 1.01, 1.07, .5, .5, 0}
// clang-format off
const Shot reveal[]={
 // The hamster opens its eyes. The commander cuts straight to roll call.
 CGI(0,8.85), R(1.09,.12),P(2.87,6.12),R(3.91,3.01),
 K(5.04,.02),R(5.87,149.02),CUT(6.54,M,6.18,.79),CGI(7.72,12.18),
 R(9.26,148.01),R(10.03,149.48),R(11.05,160.04),R(11.73,161.28),
 R(12.67,85.22),P(13.71,4.35),BLACK(15.43),R(15.98,9.04),
 // The charge becomes a chase. The three flyovers follow the same camera arc.
 P(17.42,11.67),R(18.6,26.52),R(19.55,29.88),R(20.64,38.04),
 WIDE(22.08,8.36),WIDE(22.61,12.89),WIDE(23.14,17.42),WIDE(23.68,6.1),
 R(24.96,156.02),R(25.66,156.87),R(27.03,33.13),R(28.25,55.15),
 R(29.33,57.13),POV(30.24,G,11.01),R(31.52,165.09),
 CGI(32.4,13.43),CUT(34.08,M,.11,.79),CUT(35.49,M,3.19,.79),
 CUT(36.85,M,6.07,.79),R(38.33,87.24),
 // The starting lights, pickup, banana toss and spin are one racing story.
 K(39.84,3.01),K(40.89,6.08),K(42.48,9.21),K(43.97,15.46),
 K(45.75,18.05),K(46.80,22.10),K(48.27,24.30),K(50.63,45.10),
 K(52.16,27.92),K(53.64,30.23),K(54.97,34.49),K(55.94,43.04),
 K(57.28,40.21),
 // Take the flag and run. Give the co-pilot the last word.
 R(59.04,110.02),R(60.39,111.44),R(61.66,112.32),R(62.23,95.16),
 R(63.38,114.73),R(65.02,116.53),R(65.64,117.91),R(66.55,91.29),
 R(67.85,102.12),R(69.23,104.74),P(70.96,143.08),R(71.78,106.26),
 CUT(73.09,M,8.06,.79),R(74.04,119.03),R(76.02,121.02),
 {76.95/BEAT,B,11.55,1,1.3,1.35,.5,.5,0},BLACK(78.81),
 // Heart gesture, workshop build, outfits and a final cross-mode sprint.
 {80.16/BEAT,B,3.37,.64,1.28,1.54,.5,.41,0},
 WIDE(81.89,.34),WIDE(84.52,24.08),WIDE(84.98,25.32),WIDE(85.44,26.55),
 WIDE(85.9,27.72),WIDE(86.36,28.28),WIDE(87.02,4.1),
 POV(88.8,D,1.76),K(89.86,12.45),CUT(90.78,M,9.66,.79),
 R(91.92,144.06),R(92.64,144.99),K(93.43,37.58),
 CUT(94.19,M,11.92,.79),CGI(94.89,59.42),{.beat=95.52/BEAT}
};
// clang-format on

static Pixel screen[REVEAL_H * REVEAL_W], original[W * H];
static void submit(void) {
  if (fwrite(screen, sizeof(Pixel), COUNT(screen), stdout) != COUNT(screen))
    fail("Reveal frame");
}

static void insert(int n, double source) {
  for (int j = 0; j < n; j++) {
    if (source == 0)
      memset(screen, 0, sizeof screen);
    else {
      cinematic(original, source + j / (float)FPS);
      for (int y = 0; y < 720; y++)
        for (int x = 0; x < 1280; x++)
          screen[y * 1280 + x] =
              rgb(sample(original, W, H, .5f * W + (x - 640) * 1.11f, .5f * H + (y - 360) * 1.11f));
    }
    submit();
  }
}
static void finish(int start) {
  // Pull back from illustrated key art into a clean, dark end card.
  cinematic(original, -1);
  for (int f = start; f < REVEAL_SECONDS * FPS; f++) {
    float t = (f - start) / (float)FPS;
    float fade = smooth(2.3, 2.78, t), bright = 1 - smooth(0, .34, t);
    float z = .91f + .08f * smooth(0, 2.65, t);
    for (int y = 0; y < 720; y++)
      for (int x = 0; x < 1280; x++) {
        float u = (x - 640.f) / 1280, w = (y - 360.f) / 1280;
        float a = W * (.5f + u * z), b = H * .5f + w * W * z;
        V c = color(original[(int)fmaxf(0, fminf(H - 1, b)) * W + (int)a]);
        c = mul(c, 1 - smooth(.191, .245, fabsf(w) * z));
        if (fade > 0) {
          V space = mul(cosmos(u, w, 1.78f, .51f, .28f, -.35f, .051f), .27f);
          c = mix(c, title(space, u, w, t - 2.58f), fade);
        }
        c = mix(c, v(.95, 1, 1), bright * .79f);
        screen[y * 1280 + x] = rgb(mul(c, smooth(6.48, 5.9, t)));
      }
    submit();
  }
}
static int frame(const Shot *s) { return lround(s->beat * BEAT * FPS); }
void multiplayer(void) {
  prepare();
  lettering();
  const Shot *s = reveal;
  for (; s->reel; s++) {
    int n = frame(s + 1) - frame(s);
    if (n < 1)
      fail("Reveal shot order");
    fprintf(stderr, "%6.2f  %s\n", s->beat * BEAT, s->reel);
    if (!strcmp(s->reel, "black") || !strcmp(s->reel, "pilot"))
      insert(n, s->in);
    else
      playShot(s, n, false);
  }
  finish(frame(s));
}
