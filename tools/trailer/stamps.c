#define _POSIX_C_SOURCE 200809L
#include "film.h"

// Masks use the lobby's Barlow Condensed italic. Place them high enough to
// leave the bottom two subtitle lines clear, even on a phone.
typedef struct {
  float start, end, scale, baseline;
  int width, accent;
} Stamp;
static const Stamp labels[] = {
    {22.08, 23.64, .72, 144, 547, 145}, {23.68, 25.15, .72, 154, 578, 100},
    {39.84, 42.39, .76, 563, 664, 0},   {43.89, 45.72, .59, 562, 787, 168},
    {59.04, 61.63, .51, 562, 1012, 0},  {82.02, 84.43, .57, 562, 843, 0},
};
enum { PHOTO = COUNT(labels), GAP, INVITE, MASKS };
static uint8_t masks[MASKS][128][1280];
void loadStamps(void) {
  FILE *in =
      popen("ffmpeg -v error -i tools/trailer/reveal/titles.png -f rawvideo -pix_fmt gray -", "r");
  if (!in || fread(masks, 1, sizeof masks, in) != sizeof masks || pclose(in))
    fail("Title masks");
}
static float ink(size_t n, float x, float y) {
  if (x < 0 || y < 0 || x >= 1279 || y >= 127)
    return 0;
  int i = x, j = y;
  float a = x - i, b = y - j;
  return ((1 - b) * ((1 - a) * masks[n][j][i] + a * masks[n][j][i + 1]) +
          b * ((1 - a) * masks[n][j + 1][i] + a * masks[n][j + 1][i + 1])) /
         255;
}
// Treat the result as a broadcast photograph. Leave both karts and
// the painted line clear of the caption, including at the tightest crop.
static void photoFinish(Pixel *p, float t) {
  float flash = .82f * fourth(1 - sat(t / .23f));
  float enter = 1 - fourth(1 - sat(t / .31f));
  float alpha = enter * smooth(1.43f, 1.30f, t);
  for (int j = 0; j < REVEAL_H; j++)
    for (int i = 0; i < REVEAL_W; i++) {
      Pixel *pixel = p + j * REVEAL_W + i;
      V c = color(*pixel);
      float l = dot(c, v(.23, .66, .11));
      c = mix(c, mul(v(.71, .91, 1), l), .25f * alpha);
      float x = i - 68 + 140 * (1 - enter), y = j - 264 + .046f * x;
      float u = x + .19f * y;
      if (u >= 0 && u < 374 && y >= 0 && y < 175) {
        V card = mul(v(.023, .055, .15), 1.28f - y / 350);
        if (y > 167)
          card = v(.17, .91, 1);
        card = mix(card, v(.94, .99, 1), ink(PHOTO, (x - 2) / .46f, 114 + (y - 62) / .46f));
        card = mix(card, v(1, .93f - y * .001f, .14),
                   ink(GAP, (x - 1) / .624f, 114 + (y - 144) / .624f));
        c = mix(c, card, .97f * alpha);
      }
      int a = i < REVEAL_W / 2 ? i : REVEAL_W - 1 - i, b = j < REVEAL_H / 2 ? j : REVEAL_H - 1 - j;
      if (a >= 26 && b >= 26 && a < 79 && b < 79 && (a < 30 || b < 30))
        c = mix(c, v(1, 1, 1), alpha);
      *pixel = rgb(mix(c, v(.94, 1, 1), flash));
    }
}

void invitation(Pixel *p, float t) {
  float alpha = smooth(1.92f, 2.25f, t) * smooth(6.43f, 6.12f, t);
  if (!alpha)
    return;
  for (int j = 478; j < 592; j++)
    for (int i = 64; i < 636; i++) {
      float x = i - 350, y = j - 528 - 22 * (1 - alpha);
      float d = fabsf(x + .18f * y);
      float bg = smooth(39, 37, fabsf(y)) * smooth(265, 263, d);
      float text = ink(INVITE, 547 + x / .45f, 77 + y / .45f);
      Pixel *pixel = p + j * REVEAL_W + i;
      V c = mix(color(*pixel), v(.018, .04, .108), .92f * bg);
      if (y > 33 && d < 264)
        c = mix(c, v(.2, .88, 1), bg);
      c = mix(c, v(1, .86, .27), text);
      *pixel = rgb(mix(color(*pixel), c, alpha));
    }
}
void stampFrame(Pixel *p, float seconds) {
  if (seconds >= (float)PHOTO_TIME && seconds < 58.08f)
    photoFinish(p, seconds - PHOTO_TIME);
  for (size_t n = 0; n < COUNT(labels); n++) {
    Stamp l = labels[n];
    if (seconds < l.start || seconds >= l.end)
      continue;
    float t = seconds - l.start, span = l.end - l.start;
    float arrive = 1 - fourth(1 - sat(t / .26f)), leave = smooth(span - .16f, span, t);
    float x0 = 50 - 177 * (1 - arrive) + 10 * t - 32 * leave;
    float alpha = smooth(0, .1, t) * (1 - leave);
    float w = l.width * l.scale;
    for (int j = l.baseline - 117; j < l.baseline + 58; j++)
      for (int i = 0; i < 700; i++) {
        float x = i - x0, y = j - l.baseline + .043f * x;
        float u = x + .19f * y;
        float a = alpha * smooth(-9, 0, arrive * (w + 80) - u);
        if (a <= 0)
          continue;
        float card = smooth(-120 * l.scale, -118 * l.scale, y) * smooth(17, 15, y) *
                     smooth(-6, -4, u) * smooth(w + 24, w + 22, u);
        float edge =
            smooth(14, 15, y) * smooth(21, 19, y) * smooth(-6, -4, u) * smooth(w + 24, w + 22, u);
        float rail = smooth(-120 * l.scale, -118 * l.scale, y) * smooth(21, 19, y);
        if ((u > w + 29 && u < w + 37) || (u > w + 42 && u < w + 46))
          edge = rail;
        float tx = x / l.scale, ty = 114 + y / l.scale;
        V base = color(p[j * REVEAL_W + i]);
        V c = mix(base, v(.013, .031, .102), card * .87f);
        c = mix(c, v(.16, .88, 1), edge);
        float top = sat(ty / 114);
        V paint = tx < l.accent ? mix(v(1, 1, .59), v(1, .70, .033), top)
                                : mix(v(1, 1, 1), v(.80, .93, 1), top);
        c = mix(c, v(.05, .24, .42), ink(n, tx - 1, ty - 5));
        c = mix(c, paint, ink(n, tx, ty));
        p[j * REVEAL_W + i] = rgb(mix(base, c, a));
      }
  }
}
