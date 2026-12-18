#define SUPERSAMPLE
#include "film.h"

enum Finish { PAINT, FUR, EYE, FACE, DARK, LIGHT, BADGE, RUBBER };
typedef struct {
  V center, radius, tint;
  float angle;
  enum Finish finish;
} Part;
typedef struct {
  float depth;
  int id;
  V normal, uv;
} Hit;
typedef struct {
  Part model[256];
  int count, width, height;
  V camera, right, up, forward;
  float lens, light, ignition;
  Hit *hits;
} Set;

static void oval(Set *s, V p, V r, V c, float angle, enum Finish finish) {
  if (s->count >= (int)COUNT(s->model))
    fail("Pilot geometry overflow");
  s->model[s->count++] = (Part){p, r, c, angle, finish};
}
static V rotate(V a, float cs, float sn) {
  return v(cs * a.x - sn * a.y, cs * a.y + sn * a.x, a.z);
}
static void pilot(Set *s, float t, float blink, float lift) {
  V red = v(.93, .083, .061), scarlet = v(.72, .035, .038), gold = v(1, .54, .11);
  V black = v(.042, .057, .105), white = v(1, .912, .762), honey = v(1, .63, .24);
  V pink = v(1, .40, .37), led = v(.21, .93, 1);
  float breath = .026f * sinf(t * 3.1f), h = 1.89f + breath - .17f * lift;
  oval(s, v(0, h, 0), v(1, .843, .832), red, 0, PAINT);
  oval(s, v(0, h - .078, .315), v(.897, .702, .592), scarlet, 0, PAINT);
  oval(s, v(0, h - .078, .355), v(.862, .667, .59), white, 0, FACE);
  oval(s, v(0, h - .118, .951), v(.063, .039, .037), pink, 0, PAINT);
  oval(s, v(0, h - .232, .938), v(.095, .071, .016), v(.205, .04, .064), 0, DARK);
  oval(s, v(0, h - .265, .95), v(.061, .032, .011), pink, 0, FUR);
  oval(s, v(0, h - .012, -.807), v(.339, .338, .082), gold, 0, PAINT);
  oval(s, v(0, h - .012, -.837), v(.314, .316, .082), black, 0, BADGE);
  oval(s, v(0, .824, 0), v(.72, .732, .573), red, 0, PAINT);
  oval(s, v(0, .776, .24), v(.556, .602, .392), white, 0, FUR);
  oval(s, v(0, 1.19, 0), v(.762, .205, .706), black, 0, RUBBER);
  oval(s, v(0, .816, -.54), v(.676, .52, .309), black, 0, PAINT);
  oval(s, v(0, .81, -.667), v(.604, .453, .26), scarlet, 0, PAINT);
  oval(s, v(0, .785, -.854), v(.368, .151, .093), black, 0, RUBBER);
  for (int j = -1; j <= 1; j++)
    oval(s, v(.137 * j, .785, -.948), v(.04, .074, .022), led, -.34, LIGHT);
  for (int i = -1; i <= 1; i += 2) {
    float a = i * .23f;
    oval(s, v(.658 * i, h + .599, -.03), v(.291, .339, .146), honey, -a * 2, FUR);
    oval(s, v(.667 * i, h + .602, .024), v(.238, .29, .135), pink, -a * 2, FUR);
    oval(s, v(.258 * i, h + .575, .545), v(.073, .073, .059), black, 0, EYE);
    float sway = .043f * sinf(t * 3.7f + i * .73f) - .15f * lift;
    for (int k = 0; k <= 28; k++) {
      float u = k / 28.f;
      oval(s, v(i * (.188 + .285 * u * u + sway * u), h + .777 + .43 * u - .106 * u * u, 0),
           v(.031, .041, .031), red, 0, PAINT);
    }
    oval(s, v(i * (.473 + sway), h + 1.106, 0), v(.094, .094, .094), red, 0, PAINT);
    oval(s, v(.298 * i, h - .002, .871), v(.12, .147 * (t > 57 && i > 0 ? 1 : blink) + .008, .075),
         v(.071, .027, .039), a, EYE);
    oval(s, v(.105 * i, h - .154, .936), v(.107, .054, .03), white, a * .33, FUR);
    for (int j = 0; j < 2; j++)
      oval(s, v(.801 * i, h - .155 - .096 * j, .677), v(.249, .007, .01), v(.29, .103, .057),
           (.09f - .24f * j) * i, DARK);
    // Backpack, claws and thrusters.
    oval(s, v(.55 * i, .739, -.586), v(.181, .476, .201), black, 0, PAINT);
    oval(s, v(.55 * i, .543, -.586), v(.193, .139, .215), gold, 0, PAINT);
    oval(s, v(.55 * i, .319, -.586), v(.166, .064, .175), led, 0, LIGHT);
    oval(s, v(.95 * i, 1.164, -.42), v(.349, .081, .082), gold, .36 * i, PAINT);
    oval(s, v(1.151 * i, 1.253, -.41), v(.193, .232, .159), red, 0, PAINT);
    for (int j = -1; j <= 1; j += 2) {
      oval(s, v(1.29 * i, 1.26 + .137 * j, -.415), v(.209, .096, .117), red, -.18 * i * j, PAINT);
      oval(s, v(1.432 * i, 1.26 + .09 * j, -.415), v(.094, .043, .058), red, -.68 * i * j, PAINT);
    }
    for (int j = 0; j < 2; j++) {
      oval(s, v(.794 * i, .69 + .214 * j, -.45), v(.302, .082, .102), red, -.4 * i, PAINT);
      oval(s, v(1.056 * i, .48 + .214 * j, -.45), v(.17, .05, .062), red, -.97 * i, PAINT);
    }
    float arm = .85f + .11f * lift;
    oval(s, v(.684 * i, .955, .212), v(.226, .353, .27), red, -.29 * i, PAINT);
    oval(s, v(.75 * i, arm - .061, .303), v(.20, .15, .21), gold, -.29 * i, PAINT);
    oval(s, v(.773 * i, arm - .131, .33), v(.194, .134, .201), black, -.29 * i, RUBBER);
    oval(s, v(.79 * i, arm - .21, .381), v(.164, .181, .182), white, 0, FUR);
    oval(s, v(.673 * i, arm - .182, .494), v(.076, .097, .088), white, 0, FUR);
    oval(s, v(.45 * i, .375, .035), v(.28, .321, .289), scarlet, 0, PAINT);
    oval(s, v(.483 * i, .211, .115), v(.315, .201, .41), red, 0, PAINT);
    oval(s, v(.483 * i, .129, .125), v(.329, .091, .426), gold, 0, PAINT);
    oval(s, v(.483 * i, .073, .125), v(.329, .076, .426), black, 0, RUBBER);
  }
}

// Intersect only the projected bounding box of each ellipsoid. Scale the
// camera basis into unit-sphere space to handle the narrow, tilted parts.
static void draw(Set *s, int id) {
  Part p = s->model[id];
  V rel = sub(p.center, s->camera);
  float depth = dot(rel, s->forward), size = fmaxf(p.radius.x, fmaxf(p.radius.y, p.radius.z));
  if (depth <= size)
    return;
  float cx = dot(rel, s->right) / depth, cy = dot(rel, s->up) / depth;
  float extent = size / (depth - size) * (1 + fmaxf(fabsf(cx), fabsf(cy)));
  int left = fmaxf(0, s->width * .5f + s->lens * (cx - extent)),
      right = fminf(s->width, s->width * .5f + s->lens * (cx + extent) + 1);
  int top = fmaxf(0, s->height * .5f - s->lens * (cy + extent)),
      bottom = fminf(s->height, s->height * .5f - s->lens * (cy - extent) + 1);
  float cs = cosf(p.angle), sn = sinf(p.angle);
  V inv = v(1 / p.radius.x, 1 / p.radius.y, 1 / p.radius.z);
  V o = product(rotate(rel, cs, -sn), inv), dx = product(rotate(s->right, cs, -sn), inv);
  V dy = product(rotate(s->up, cs, -sn), inv), z = product(rotate(s->forward, cs, -sn), inv);
  float c = dot(o, o) - 1;
  for (int y = top; y < bottom; y++) {
    V row = add(z, mul(dy, (s->height * .5f - y - .5f) / s->lens));
    for (int x = left; x < right; x++) {
      Hit *hit = s->hits + y * s->width + x;
      V ray = add(row, mul(dx, (x + .5f - s->width * .5f) / s->lens));
      float a = dot(ray, ray), b = dot(ray, o), d = b * b - a * c;
      if (d <= 0)
        continue;
      float t = c / (b + sqrtf(d));
      if (t <= 0 || (hit->depth && hit->depth < t))
        continue;
      V uv = sub(mul(ray, t), o);
      *hit = (Hit){t, id, rotate(norm(product(uv, inv)), cs, sn), uv};
    }
  }
}

static V shade(Set *s, Hit hit, V view, int x, int y) {
  Part p = s->model[hit.id];
  V base = p.tint, n = hit.normal;
  float u = fabsf(hit.uv.x), w = hit.uv.y;
  if (p.finish == FACE) {
    float patch = smooth(.105, .144, u - .125f * w * w) * smooth(-.151, -.047, w + .39f * u);
    base = mix(base, v(1, .627, .253), patch);
    base = mix(base, v(1, .403, .381),
               .83f * smooth(1, .23, sq((u - .56f) / .181f) + sq((w + .143f) / .099f)));
  }
  if (p.finish == BADGE) {
    float toe = fminf(sq((u - .165) / .12) + sq((w - .329) / .176),
                      sq((u - .443) / .123) + sq((w - .128) / .152));
    float pad = sq(u / .352) + sq((w + .213 + u * .34) / .278);
    if (fminf(toe, pad) < 1)
      base = v(1, .902, .67);
  }
  float facing = sat(dot(n, view)), edge = 1 - facing;
  float key = sat(dot(n, v(-.719, .61, .331)) + .13f);
  float rim = sat(dot(n, v(.85, .307, -.424)));
  float fresnel = sq(edge);
  V light = add(v(.218, .186, .265), mul(v(.94, .78, .62), key * s->light));
  light = add(light, mul(v(.16, .364, .56), rim));
  light = add(light, mul(v(.048, .15, .29), sat(-n.y) * (.65 + s->ignition)));
  V c = product(base, light);
  V ref = sub(mul(n, 2 * facing), view);
  float shine = sat(dot(ref, v(-.606, .683, .408)));
  float glass = p.finish == EYE ? 1.4f : p.finish == PAINT ? .47f : .031f;
  float spec = fourth(fourth(shine));
  c = add(c, mul(v(1, .91, .764), glass * (spec * spec + .25f * spec)));
  c = add(c, mul(v(.273, .654, 1), rim * rim * (.37f + 1.15f * fresnel)));
  c = add(c, mul(v(1, .492, .201), fresnel * sq(sat(-n.x + .35f * n.y)) * .96f));
  if (p.finish == EYE) {
    c = add(c, mul(v(.32, .54, .89), smooth(.21, .75, ref.y) * .65f));
    c = add(c, mul(v(.79, .355, .079), smooth(-.19, -.87, w) * .91f));
    if (sq((hit.uv.x + .31) / .243) + sq((w - .38) / .207) < 1 ||
        sq(hit.uv.x - .348) + sq(w + .164) < .014)
      c = v(1, 1, 1);
  }
  if (p.finish == LIGHT)
    return v(.55, .984, 1);
  // Contact shading at the joins and a fine grain in the plush.
  static const int taps[][2] = {{2, 1}, {-1, 2}, {-2, -1}, {1, -2},
                                {5, 3}, {-3, 5}, {-5, -3}, {3, -5}};
  float ao = 1;
  float step = fmaxf(1, .012f * s->lens / hit.depth);
  for (size_t i = 0; i < COUNT(taps); i++) {
    int a = x + taps[i][0] * step, b = y + taps[i][1] * step;
    if (a < 0 || b < 0 || a >= s->width || b >= s->height)
      continue;
    float d = hit.depth - s->hits[b * s->width + a].depth;
    ao -= .085f * smooth(.018, .087, d) * smooth(.46, .13, d);
  }
  if (p.finish == FUR || p.finish == FACE)
    ao *= .942f + .111f * random01((unsigned)(fmaxf(w + 1, 0) * 770) * 7919 + (unsigned)(u * 770));
  return mul(c, ao);
}

static V platform(V c, V pos, float ignition) {
  float r = sqrtf(sq(pos.x) + sq(pos.z));
  if (r > 6.2f)
    return c;
  float u = atan2f(pos.x, pos.z) * 5.093f;
  float seam = fabsf(u - roundf(u));
  float line = seam * r;
  float detail = random01((int)(pos.x * 180) + 7919 * (int)(pos.z * 180));
  float ring = fabsf(r - 2.21f);
  float stripe = fabsf(r - 4.1f);
  float energy = .25f + ignition;
  V steel = mix(v(.063, .082, .14), v(.2, .305, .412), sat(.42f + .08f * pos.x - .088f * pos.z));
  steel = mul(steel, .94f + .055f * detail);
  if ((line < .017f && r > 1.8f) || fabsf(r - 1.6f) < .012f || fabsf(r - 2.45f) < .022f)
    steel = mul(steel, .34);
  if (stripe < .07f && seam > .09f)
    steel = v(.91, .42, .094);
  if ((ring < .06f && seam > .024f) || (line < .032f && r > 4.5f))
    steel = v(.447, .942, 1);
  steel = add(steel, mul(v(.105, .57, 1), energy / (1 + sq(5 * ring))));
  steel = mul(steel, .26f + .74f * smooth(.28, 1.66, r));
  return mix(steel, c, .4f * smooth(3, 6.2, r));
}

static void particles(Pixel *frame, float t, float power, float speed, int width, int height) {
  for (int i = 1; i <= 490; i++) {
    float z = .23f + random01(i * 5) * 1.8f;
    float x = random01(i * 5 + 1) + (.013f * t + .025f * sinf(i + t * .45f)) / z;
    float y = random01(i * 5 + 2) - .018f * t / z + speed / z;
    x = (x - floorf(x)) * width;
    y = (y - floorf(y)) * height;
    float r = (.55f + random01(i * 5 + 3) * 1.26f) / z * width / 1920;
    float a = power * (.35f + .34f * sinf(2 * t + i)) * (.2f + random01(i * 5 + 4));
    V col = i % 3 == 0 ? v(.44, .8, 1) : v(1, .54, .24);
    float len = 1 + fminf(speed * 19, 28);
    for (int j = fmaxf(0, y - r * len * 2); j < fminf(height, y + r * len * 2); j++) {
      for (int k = fmaxf(0, x - r * 2); k < fminf(width, x + r * 2); k++) {
        float d = (sq(x - k) + sq((y - j) / len)) / sq(r);
        Pixel *p = frame + width * j + k;
        *p = rgb(add(color(*p), mul(col, a / sq(1 + d))));
      }
    }
  }
}

static void filmPilot(Pixel *output, float t, int width, int height, float outro) {
  Pixel *frame = malloc(width * height * sizeof(Pixel));
  if (!frame)
    fail("Supersampling buffer");
  Set s = {.width = width, .height = height};
  const bool cover = t < 0;
  if (cover)
    t = 13.67f;
  float yaw = 0, tilt = 0, aim = 1.5f, dist = 9, lens = 1, aimX = 0;
  float px = .17f, py = -.021f, scale = 1, sx = -.27f, sy = -.056f;
  float power = .63f, fly = 0, blink = 1, crouch = 0, fade = 1, flash = 0;
  bool hero = true, deck = false, end = t >= 61.44f;
  s.light = 1;
  if (t < 3.84f) {
    float u = t / 3.84f;
    hero = false;
    fade = smooth(0, 1.33, t);
    px = .12f - .062f * u;
    py = .113f - .071f * u;
    scale = 1.25f - .26f * u;
    sx = px - .189f * scale;
    sy = py - .127f * scale;
    power = .16f;
  } else if (t < 7.68f) {
    float u = (t - 3.84f) / 3.84f;
    yaw = PI + .47f - .76f * u;
    tilt = .045f;
    aim = 1.76f + .17f * u;
    dist = 2.86f + 1.86f * u;
    aimX = .05f - .28f * u;
    lens = 1.42;
    px = -.28f + .24f * u;
    scale = 1.43f;
    sx = -.43 + .139f * u;
    sy = -.083f;
    s.light = .38;
  } else if (t < 11.52f) {
    float u = (t - 7.68f) / 3.84f;
    yaw = -.48f + .62f * u;
    tilt = -.068f;
    aim = 1.716f + .19f * u;
    dist = 3.85f + .59f * u;
    aimX = .16f - .19f * u;
    lens = 1.89f;
    px = .35f - .15f * u;
    scale = 1.34f;
    blink = smooth(8.81, 9.37, t);
    s.light = .24f + .85f * smooth(8.25, 10.48, t);
  } else if (t < 15.36f) {
    float u = (t - 11.52f) / 3.84f;
    deck = true;
    yaw = .63f - .94f * u;
    tilt = -.093f;
    aim = 1.466f;
    dist = 10.4f - 2.73f * u;
    lens = .988f;
    px = .195f - .139f * u;
    scale = 1.045f;
    sx = -.212f + .085f * u;
    sy = -.046f;
    s.ignition = smooth(13.13, 15.2, t);
    crouch = smooth(13.6, 14.84, t) - smooth(14.86, 15.15, t);
    fly = 7 * sq(sat((t - 14.96f) / .46f));
    aim -= fly;
    flash = smooth(15.06, 15.39, t);
  } else if (!end) {
    // One last look back at the pilot as the orchestra falls away.
    float u = (t - 57.6f) / 3.84f;
    yaw = -.54f + .79f * u;
    tilt = .024f;
    aim = 1.773f + .16f * u;
    dist = 6.9f - 3.3f * u;
    lens = 1.19f;
    px = -.19f + .15f * u;
    scale = 1.15f;
    blink = 1 - smooth(59.52, 59.74, t) + smooth(59.96, 60.15, t);
    s.ignition = .88f;
    sy = .061f;
    sx = .27f - .21f * u;
    fade = 1 - smooth(60.88, 61.21, t);
  } else {
    hero = false;
    float u = (t - 61.44f) / 9;
    px = .31f - .086f * u;
    py = .116f;
    scale = 1.14f;
    sx = -.34f + .035f * u;
    sy = .077f;
    fade = 1 - smooth(68.05, 70.37, t);
    flash = .64f * (1 - smooth(61.44, 61.77, t));
    power = .36f;
  }
  if (cover) {
    yaw = .39f;
    tilt = -.057f;
    aim = 1.933f;
    aimX = -1.435f;
    dist = 5.97f;
    lens = .988f;
    px = .24f;
    py = .024f;
    scale = 1.32f;
    sx = .041f;
    sy = -.059f;
    deck = false;
    if (outro >= 0) {
      // The final camera pose matches the landing page poster. Keep
      // the title fixed while the pilot and the rings move in depth.
      float travel = 1 - sat(outro / 6.43f);
      float drift = travel * travel;
      yaw -= .54f * drift;
      tilt -= .08f * drift;
      dist -= .92f * drift;
      aimX += .27f * drift;
      px -= .12f * drift;
      sy += .048f * drift;
      sx += .087f * drift;
      flash = .75f * fourth(1 - sat(outro / .38f));
      t -= 6.43f * travel;
      blink = 1 - smooth(2.46, 2.54, outro) + smooth(2.58, 2.69, outro);
    }
  }
  s.right = v(cosf(yaw), 0, -sinf(yaw));
  s.forward = v(-sinf(yaw) * cosf(tilt), -sinf(tilt), -cosf(yaw) * cosf(tilt));
  s.up = v(-sinf(tilt) * sinf(yaw), cosf(tilt), -sinf(tilt) * cosf(yaw));
  s.camera = sub(add(v(0, aim, 0), mul(s.right, aimX)), mul(s.forward, dist));
  s.lens = width * lens;
  if (hero) {
    s.hits = calloc(width * height, sizeof(Hit));
    if (!s.hits)
      fail("Depth buffer");
    pilot(&s, t, blink, crouch);
    for (int i = 0; i < s.count; i++)
      draw(&s, i);
  }
  for (int y = 0; y < height; y++)
    for (int x = 0; x < width; x++) {
      int i = y * width + x;
      float u = (x + .5f - width * .5f) / width, w = (y + .5f - height * .5f) / width;
      V ray = add(s.forward, add(mul(s.right, u / lens), mul(s.up, -w / lens)));
      V c;
      if (hero && s.hits[i].depth) {
        c = shade(&s, s.hits[i], norm(mul(ray, -1)), x, y);
      } else {
        c = cosmos(u, w, scale, px, py, sx, sy);
        if (deck && ray.y < 0 && s.camera.y + fly > 0) {
          V pos = add(s.camera, mul(ray, -(s.camera.y + fly) / ray.y));
          c = platform(c, pos, s.ignition);
        }
      }
      if (deck) {
        float plume = sq((fabsf(u) - .55f * lens / dist) / .038f) +
                      sq((w - (aim - .37f) * lens / dist) / .047f);
        c = add(c, mul(v(.29, .83, 1), s.ignition * (1 + fly) / (1 + plume)));
      }
      if (cover)
        c = title(mul(c, .66f + .34f * smooth(-.04, .094, u)), (u + .227f) * 1.25f,
                  w * 1.25f + (outro >= 0 ? .038f : -.022f), -1);
      if (end)
        c = title(mul(c, .52f), u, w, t - 61.44f);
      float vignette = 1 - .5f * sat(2.1f * sq(u) + 5 * sq(w));
      c = mul(c, vignette);
      c = mix(c, v(.902, .987, 1), flash);
      frame[i] = rgb(mul(c, fade));
    }
  free(s.hits);
  particles(frame, t, fade * power, fly, width, height);
  for (int y = 0; y < height; y += 2)
    for (int x = 0; x < width; x += 2) {
      Pixel *p = frame + y * width + x;
      *output++ = (Pixel){(p[0].r + p[1].r + p[width].r + p[width + 1].r + 2) / 4,
                          (p[0].g + p[1].g + p[width].g + p[width + 1].g + 2) / 4,
                          (p[0].b + p[1].b + p[width].b + p[width + 1].b + 2) / 4};
    }
  free(frame);
}

void cinematic(Pixel *output, float t) { filmPilot(output, t, W, H, -1); }

void endCard(Pixel *output, float age) {
  filmPilot(output, -1, 2 * REVEAL_W, 2 * REVEAL_H, age);
  invitation(output, age);
}
