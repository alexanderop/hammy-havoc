#pragma once
#include <math.h>
#include <stdint.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

#ifndef WIDTH
#define WIDTH 1920
#endif
#ifdef SUPERSAMPLE
#define W (2 * WIDTH)
#else
#define W WIDTH
#endif
#define H (W * 67 / 160)
#define FPS 30
#define FRAMES 2115
#define RATE 48000
#define BEAT .48
#define PI 3.14159265f
#define COUNT(a) (sizeof(a) / sizeof(*(a)))
typedef struct {
  float x, y, z;
} V;
typedef struct {
  unsigned char r, g, b;
} Pixel;
static inline V v(float x, float y, float z) { return (V){x, y, z}; }
static inline V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, float b) { return v(a.x * b, a.y * b, a.z * b); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V norm(V a) { return mul(a, 1 / sqrtf(dot(a, a))); }
static inline V product(V a, V b) { return v(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline V mix(V a, V b, float u) { return add(a, mul(sub(b, a), u)); }
static inline float sat(float x) { return fminf(1, fmaxf(0, x)); }
static inline float smooth(float a, float b, float x) {
  float u = sat((x - a) / (b - a));
  return u * u * (3 - 2 * u);
}
static inline float sq(float x) { return x * x; }
static inline float fourth(float x) { return sq(sq(x)); }
static inline float random01(uint32_t n) {
  n ^= n >> 16;
  n *= 0x7feb352d;
  n ^= n >> 15;
  n *= 0x846ca68b;
  n ^= n >> 16;
  return (n >> 8) / 16777216.f;
}
static inline Pixel rgb(V c) { return (Pixel){255 * sat(c.x), 255 * sat(c.y), 255 * sat(c.z)}; }
static inline V color(Pixel c) { return v(c.r / 255.f, c.g / 255.f, c.b / 255.f); }
static inline V sample(const Pixel *p, int w, int h, float x, float y) {
  x = fminf(w - 1.01f, fmaxf(0, x));
  y = fminf(h - 1.01f, fmaxf(0, y));
  int i = (int)x, j = (int)y;
  p += j * w + i;
  return mix(mix(color(*p), color(p[1]), x - i), mix(color(p[w]), color(p[w + 1]), x - i), y - j);
}
typedef struct {
  double beat;
  const char *reel;
  double in, speed;
  float zoom, endZoom, centerX, centerY;
  float volume;
} Shot;
extern const Shot edit[];
void sound(FILE *out);
void prepare(void);
void cinematic(Pixel *frame, float time);
void fail(const char *msg);
V cosmos(float x, float y, float scale, float px, float py, float sx, float sy);
V title(V background, float x, float y, float age);
void lettering(void);

#define REVEAL_W 1280
#define REVEAL_H 720
#define REVEAL_SECONDS 102
#define PHOTO_TIME (1699.0 / FPS)
extern const Shot reveal[];
void playShot(const Shot *shot, int frames, bool wideScreen);
void multiplayer(void);
void captions(void);
void mixReveal(FILE *out);
typedef struct {
  float left, right;
} Stereo;
void dialogue(Stereo *bed);
void loadStamps(void);
void stampFrame(Pixel *pixels, float seconds);
void invitation(Pixel *pixels, float seconds);
void endCard(Pixel *output, float age);
void sequence(int start, int end, bool outro);
