#include "film.h"

// A background plate sampled by each camera move.
#define SW 4608
#define SH 2304
static Pixel sky[SH][SW];
static float noise(float x, float y) {
  int i = floorf(x), j = floorf(y);
  float a = smooth(0, 1, x - i), b = smooth(0, 1, y - j);
  unsigned h = i + j * 7919;
  return (1 - b) * ((1 - a) * random01(h) + a * random01(h + 1)) +
         b * ((1 - a) * random01(h + 7919) + a * random01(h + 7920));
}
static float clouds(float x, float y) {
  float n = 0;
  for (float a = .5f; a > .003f; a *= .53f) {
    n += a * noise(x, y);
    float u = x;
    x = 1.81f * x + 1.02f * y;
    y = 1.81f * y - 1.02f * u;
  }
  return n;
}
static float halo(float d, float w) { return 1 / (1 + sq(d / w)); }
static void stars(void) {
  for (int i = 1; i < 22000; i++) {
    int x = 12 + random01(i * 7) * (SW - 24), y = 12 + random01(i * 7 + 1) * (SH - 24);
    float q = random01(i * 7 + 2), r = .25f + fourth(q) * .95f;
    V c = mix(v(.48, .76, 1), v(1, .82, .59), random01(i * 7 + 3));
    int b = q > .984f ? 11 : 2;
    for (int u = -b; u <= b; u++)
      for (int k = -b; k <= b; k++) {
        float d = (u * u + k * k) / (r * r);
        float energy = (.24f + .9f * q) / (1 + d * d);
        if (b > 2)
          energy += .34f * ((u == 0 || k == 0) ? 1 : .22f) / (1 + .095f * d);
        Pixel *p = &sky[y + k][x + u];
        *p = rgb(add(color(*p), mul(c, energy)));
      }
  }
}
void prepare(void) {
  for (int y = 0; y < SH; y++)
    for (int x = 0; x < SW; x++) {
      float u = (x - SW * .5f) / 3000, w = (y - SH * .5f) / 3000;
      float n = clouds(5 * u, 8 * w);
      float mist = clouds(14 * u + 1.5f * n, 18 * w + 2 * n);
      float band = halo(w - .21f * u + .19f * n - .07f, .09f);
      V c = add(v(.009, .019, .058), mul(v(.028, .052, .125), n));
      c = add(c, mul(mix(v(.25, .105, .36), v(.065, .46, .74), smooth(.55, .21, n)),
                     band * sq(mist) * 1.6f));
      sky[y][x] = rgb(c);
    }
  stars();
  // Ring plane and sphere in a common camera space. The near arc crosses the limb.
  for (int y = 0; y < SH; y++)
    for (int x = 0; x < SW; x++) {
      float u = (x - SW * .5f) / 3000, w = (y - SH * .5f) / 3000;
      float a = u * .959f - w * .283f, b = w * .959f + u * .283f;
      float R = .223f, d = sqrtf(u * u + w * w), rho = sqrtf(a * a + sq(b / .189f)) / R;
      V c = color(sky[y][x]);
      V glow = v(.26, .64, 1);
      c = add(c, mul(glow, .22f * halo(d - R, .036f) + .72f * halo(d - R, .0038f)));
      if (d < R) {
        float z = sqrtf(R * R - d * d);
        float light = sat((-.76f * u - .57f * w - .34f * z) / R);
        float f = b + .008f * noise(38 * u, 42 * w) + .003f * noise(73 * u, 132 * w);
        float s =
            noise(12 * f, 143 * f) + .32f * noise(87 * a, 591 * f) + .3f * noise(7 * a, 35 * b);
        V body = mix(v(.24, .18, .44), v(1, .83, .66), sat(s - .23f));
        c = add(v(.013, .031, .086), mul(v(.09, .17, .34), s * .32f));
        c = add(c, mul(body, sqrtf(light)));
        float rim = 1 - z / R;
        c = add(c, mul(glow, rim * rim * (.7f + light)));
      }
      if (rho > 1.23f && rho < 2.31f && (d > R || b > 0)) {
        float grains = noise(522 * rho, 2) + .55f * noise(89 * rho, 1) + .3f * noise(29 * rho, 2);
        float ring = smooth(1.23, 1.51, rho) * smooth(2.31, 2.24, rho);
        if ((rho > 1.91f && rho < 1.98f) || (rho > 2.16f && rho < 2.18f))
          ring *= .12f;
        float shadow = smooth(.19, .235, fabsf(b * 4.8f - .42f * a)) + .2f;
        V ice = mix(v(.38, .57, .92), v(1, .86, .77), sat(grains * .85f));
        c = mix(c, mul(ice, shadow), sat(ring * grains * .84f));
      }
      sky[y][x] = rgb(c);
    }
}

V cosmos(float x, float y, float scale, float px, float py, float sx, float sy) {
  V c = sample(&sky[0][0], SW, SH, SW * .5f + (x - px) * 3000 / scale,
               SH * .5f + (y - py) * 3000 / scale);
  float u = x - sx, w = y - sy, d2 = u * u + w * w;
  float f = .012f / (.031f + d2) + .00056f / (.00052f + d2) + .000039f / (.000006f + d2);
  c = add(c, mul(v(1, .655, .37), f));
  return add(c, mul(v(.45, .62, .86), halo(w, .0018f) * halo(u, .134f)));
}
