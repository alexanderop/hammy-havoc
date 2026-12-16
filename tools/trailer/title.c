#include "film.h"

// Custom lettering, in local cap-height units. Distances are positive inside.
static float box(float x, float y, float a, float b) { return fminf(a - fabsf(x), b - fabsf(y)); }
static float glyph(char ch, float x, float y) {
  float dx = fabsf(x), bar = box(x, y, .398, .5);
  switch (ch) {
  case 'H':
    return fminf(bar, fmaxf(dx - .124f, .126f - fabsf(y)));
  case 'A': {
    float d = dx - .237f * y;
    return fminf(fminf(.5f - fabsf(y), .302f - d), fmaxf(d - .042f, .096f - fabsf(y - .142f)));
  }
  case 'M':
    return fminf(fminf(box(x, y, .452, .5), y + .084f + 1.72f * dx),
                 fmaxf(dx - .198f, .304f - y - 1.11f * dx));
  case 'Y':
    return fminf(.5f - fabsf(y),
                 fmaxf(fminf(y + .14f, .14f - dx),
                       fminf(.094f - y, fminf(.214f - .49f * y - dx, dx + .093f + .49f * y))));
  case 'V':
    return fminf(.5f - fabsf(y), fminf(.326f - .24f * y - dx, dx + .025f + .41f * y));
  case 'C': {
    float radius = sqrtf(sq(x) + sq(y * .86f));
    return fminf(fminf(.431f - radius, radius - .16f), fmaxf(-x, fabsf(y) - .142f));
  }
  case 'O': {
    // The O is the paw from the pilot's flight pack.
    float pad = .254f - sqrtf(sq(x * .95f) + sq((y - .171f - .25f * dx) * 1.12f));
    float high = .112f - sqrtf(sq(dx - .124f) + sq((y + .31f) * .7f));
    float low = .096f - sqrtf(sq(dx - .344f) + sq((y + .139f - .65f * (dx - .344f)) * .75f));
    return fmaxf(pad, fmaxf(high, low));
  }
  }
  return -1;
}

#define TW 2400
#define TH 1200
static float logo[TH][TW];
void lettering(void) {
  const char *line[] = {"HAMMY", "HAVOC"};
  const float spacing[][5] = {{-.902f, -.447f, .011f, .487f, .952f},
                              {-.88f, -.417f, .003f, .445f, .924f}};
  for (int j = 0; j < TH; j++)
    for (int i = 0; i < TW; i++) {
      float x = (i - TW * .5f) / 1000, y = (j - TH * .5f) / 1000;
      int row = y > 0;
      float q = (y + (row ? -.292f : .292f)) / .5f;
      float d = -1;
      for (int k = 0; k < 5; k++)
        d = fmaxf(d, glyph(line[row][k], (x - spacing[row][k]) / .5f, q));
      logo[j][i] = d;
    }
}

static float distanceAt(float x, float y) {
  int i = TW * .5f + x * 1000, j = TH * .5f + y * 1000;
  if (i < 0 || j < 0 || i >= TW || j >= TH)
    return -1;
  return logo[j][i];
}

// A small monoline alphabet for the end line, built from straight strokes.
static float segment(float x, float y, float a, float b, float c, float d) {
  x -= a;
  y -= b;
  c -= a;
  d -= b;
  float t = sat((x * c + y * d) / (c * c + d * d));
  return sq(x - c * t) + sq(y - d * t);
}
static float caption(float x, float y) {
  static const char *letters[] = {"0006004040434303",
                                  "00060646",
                                  "062020461333",
                                  "002340232326",
                                  NULL,
                                  "000600400333",
                                  "00060040404343032346",
                                  "0006004003330646",
                                  "0006004003330646",
                                  NULL,
                                  "0006004040460646",
                                  "000600464640",
                                  "00060646",
                                  "2026",
                                  "000600464640",
                                  "0006004003330646"};
  // Explicit point pairs for PLAY FREE ONLINE.
  int k = (int)floorf(x / 8 + 8);
  x -= 8 * (k - 8) + 2;
  if (k < 0 || k >= 16 || !letters[k])
    return 0;
  float d = 100;
  for (const char *p = letters[k]; *p; p += 4)
    d = fminf(d, segment(x, y, p[0] - '0', p[1] - '0', p[2] - '0', p[3] - '0'));
  return smooth(.66, .09, d);
}
V title(V bg, float u, float w, float t) {
  float scale = t < 0 ? .212f : .204f + .249f * fourth(1 - sat(t / .415f)) + .0028f * t;
  float x = u / scale, y = (w + .022f) / scale;
  y += .056f * x;
  x += y * .122f;
  float d = distanceAt(x, y);
  float back = distanceAt(x, y - .031f);
  float edge = fmaxf(d, back);
  float light = 1 - smooth(.006, .112, fabsf(x + .344f * y - ((t - 1.26f) * 1.35f - 1.26f)));
  float a = 1 - smooth(.0, .47, fabsf(x - .15f));
  V c = mix(bg, v(.019, .059, .138), .58f * a);
  if (edge > -.096f) {
    c = v(.028, .062, .15);
    if (edge < -.078f)
      c = mix(v(.077, .283, .49), v(.41, .736, .914), light);
    if (d > -.008f || back > -.01f)
      c = y < 0 ? v(.157, .342, .557) : v(.71, .186, .018);
    if (d > 0) {
      float l = sat((y + (y < 0 ? .524f : -.014f)) * 2);
      c = y < 0 ? mix(v(1, 1, 1), v(.71, .868, 1), l) : mix(v(1, .944, .268), v(1, .494, .021), l);
      if (d < .029f)
        c = mul(c, distanceAt(x, y + .005f) > d ? 1.32f : .841f);
      c = add(c, mul(v(.47, .53, .791), light * .68f));
    }
  }
  float alpha = smooth(2, 2.52, t);
  float ycap = (w - .151f - .012f * (1 - alpha)) * 430;
  if (ycap > -1 && ycap < 7) {
    float text = caption(u * 430, ycap);
    if (fabsf(u) > .174f && fabsf(u) < .23f)
      text = smooth(.52, .04, fabsf(ycap - 3));
    c = mix(c, v(.926, .973, 1), alpha * text);
  }
  return c;
}
