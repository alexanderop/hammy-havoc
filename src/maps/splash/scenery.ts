import type { graphics } from '../../graphics'
import { resort } from './resort'
import { localLight } from '../../rendering/daylight'
import { compressedNormal } from '../../rendering/finishes'
import * as T from 'three'
import { Shapes } from '../../shapes'
import { wetTracks } from '../../rendering/traces'
import type { Block, Pilot } from '../../arena'
import { deck, both, ivory, gold, marine, team, tileMaterial } from './deck'
import { holiday, clubSign, lifesaver, lounger } from './decor'
import { pool } from './definition'
import { swimmingPool } from './water'

function locker(s: Shapes, tiles: Shapes, b: Block) {
  const { x, z, w, d, h } = b
  const color = team(z || x),
    alongX = w > d
  const span = alongX ? w : d,
    thickness = alongX ? d : w
  function box(
    u: number,
    y: number,
    v: number,
    length: number,
    height: number,
    depth: number,
    paint: string,
  ) {
    if (alongX) s.box(x + u, y, z + v, length, height, depth, paint)
    else s.box(x + v, y, z + u, depth, height, length, paint)
  }
  // Stack the trim above the tiles so only the cap has a face at landing height.
  const cap = 0.15
  const band = 0.525
  const body = h - cap - band
  tiles.box(x, body / 2, z, w - 0.08, body, d - 0.08, ivory)
  s.box(x, body + band / 2, z, w, band, d, color)
  s.box(x, h - cap / 2, z, w, cap, d, marine)
  s.box(x, 0.13, z, w, 0.26, d, marine)
  const n = Math.floor(span / 0.87)
  for (const sign of both) {
    if (span > 5 && sign === -Math.sign(alongX ? z : x)) {
      // The pool-facing wall stays clean and carries a rescue ring.
      const offset = sign * (thickness / 2 + 0.14)
      lifesaver(
        s,
        x + (alongX ? 0 : offset),
        1.85,
        z + (alongX ? offset : 0),
        alongX ? 0 : Math.PI / 2,
      )
      box(0, 0.65, (sign * thickness) / 2, span, 0.17, 0.035, color)
      continue
    }
    const size = (span - 0.32) / n,
      height = Math.min(2.94, h - 1.08)
    box(
      0,
      0.3 + height / 2,
      sign * (thickness / 2 - 0.025),
      span - 0.2,
      height + 0.12,
      0.05,
      marine,
    )
    for (let i = 0; i < n; i++) {
      const u = size * (i - (n - 1) / 2)
      const face = sign * (thickness / 2 + 0.015)
      box(u, 0.3 + height / 2, face, size - 0.04, height, 0.05, color)
      box(u + size * 0.28, 0.3 + height * 0.48, face * 1.04, 0.086, 0.36, 0.065, ivory)
      for (let j = 0; j < 3; j++)
        box(u, height - 0.02 - j * 0.095, face + sign * 0.035, size * 0.52, 0.034, 0.02, marine)
    }
  }
}

function tower(s: Shapes, tiles: Shapes, b: Block) {
  const { x, z, w, d, h } = b
  const sign = Math.sign(x)
  if (b.kind === 'step') {
    tiles.box(x, h / 2, z, w, h, d, ivory)
    s.box(x, h - 0.062, z + sign * (d / 2 - 0.014), w, 0.12, 0.034, team(z))
  } else if (b.kind === 'tower') {
    tiles.box(x, h / 2, z, w, h, d, team(z))
    s.box(x, h - 0.13, z, w + 0.03, 0.25, d + 0.03, ivory)
    s.box(x, 0.34, z, w + 0.03, 0.47, d + 0.03, marine)
    lifesaver(s, x, 1.76, z - sign * (d / 2 + 0.15), 0)
  } else {
    const thickness = h - b.bottom!
    s.box(x, h - thickness / 2, z, w, thickness, d, gold, 0.07)
    s.box(x, h - 0.005, z, w - 0.16, 0.02, d - 0.32, marine)
    for (const a of [-1, 0, 1])
      for (const k of both)
        s.box(x + a, h + 0.014, z + k * 0.29, 0.83, 0.03, 0.22, gold).rotation.y = -sign * k * 0.75
  }
}

function perimeter(s: Shapes, tiles: Shapes, b: Block) {
  const { x, z, w, d, h } = b
  const alongX = w > d
  const stripe = (y: number, height: number, color: string, extraDepth = 0.04) => {
    tiles.box(x, y, z, w + (alongX ? 0 : extraDepth), height, d + (alongX ? extraDepth : 0), color)
  }
  const cap = 0.32
  const body = h - cap
  tiles.box(x, body / 2, z, w, body, d, ivory)
  stripe(0.3, 0.6, marine)
  stripe(1, 0.34, team(z || x))
  stripe(4.5, 0.57, team(z || x))
  stripe(5.83, 1.95, '#225680')
  stripe(6.6, 0.24, '#509db5', 0.06)
  stripe(h - cap / 2, cap, marine)
  for (let i = -(alongX ? w : d) / 2; i < (alongX ? w : d) / 2; i += 2.6) {
    s.box(
      x + (alongX ? i : 0),
      5.87,
      z + (alongX ? 0 : i),
      alongX ? 0.16 : w + 0.08,
      2.1,
      alongX ? d + 0.08 : 0.16,
      ivory,
    )
  }
}

export function splashClub(scene: T.Scene, blocks: Block[], r: number, d: number) {
  const s = new Shapes(),
    tiles = new Shapes()
  const first = scene.children.length
  const floor = deck(scene, blocks, r, d)

  for (const b of blocks) {
    if (b.kind === 'rim') perimeter(s, tiles, b)
    if (b.kind === 'locker') locker(s, tiles, b)
    if (b.kind === 'step' || b.kind === 'tower' || b.kind === 'board') tower(s, tiles, b)
    if (b.kind === 'bench') lounger(s, b.x, b.z, b.w, b.d, b.h)
    if (b.kind === 'canopy') {
      const bottom = b.bottom!
      const side = Math.sign(b.z)
      s.box(b.x, (b.h + bottom) / 2, b.z, b.w, b.h - bottom, b.d, team(side))
      s.box(0, b.h - 0.09, b.z, b.w + 0.06, 0.2, b.d + 0.05, ivory)
      for (const k of both) s.box(2.7 * k, bottom - 0.03, b.z, 3.8, 0.062, 0.27, '#edffff')
      clubSign(scene, 0, b.h - 1.5, b.z - side * (b.d / 2 + 0.02), side > 0 ? Math.PI : 0, side)
    }
  }
  const wind = holiday(scene, s, r, d)
  const { toy, ring, ambience, details } = resort(scene, r, d)
  const walls = tiles.finish(scene, true).material
  tileMaterial(walls)
  const clock = { value: 0 }
  for (const material of [floor, walls, s.finish(scene, true).material]) {
    const original = material.onBeforeCompile.bind(material)
    const key = material.customProgramCacheKey()
    material.customProgramCacheKey = () => key + '-pool-light'
    material.onBeforeCompile = (shader, renderer) => {
      original(shader, renderer)
      shader.uniforms['poolClock'] = clock
      shader.fragmentShader =
        'uniform float poolClock;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          vec3 pos=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
          vec2 offset=abs(pos.xz)-vec2(${pool.x.toFixed(1)},${pool.z.toFixed(1)});
          float spill=1.-smoothstep(.0,3.8,max(offset.x,offset.y)+pos.y*1.35);
          if(spill>0.){
            vec2 uv=pos.xz*3.4+pos.y*2.7;
            uv+=.52*sin(uv.yx*.88+poolClock*.81);
            float light=sin(uv.x+poolClock*.57)+cos(uv.y-poolClock*.51)+.61*sin(uv.x+uv.y);
            outgoingLight+=vec3(.035,.22,.25)*spill*(.24+.85*(1.-smoothstep(.0,.35,abs(light))));
          }
          #include <opaque_fragment>
        `,
        )
    }
  }
  for (const node of scene.children) if (node instanceof T.Light) node.layers.enable(1)
  for (const node of scene.children.slice(first)) node.traverse((o) => o.layers.enable(1))
  toy.layers.disable(1)
  ring.layers.disable(1)
  const bounce = localLight(scene, r * 2, d * 2, (proxy) => {
    const plates = new Shapes()
    plates.box(0, -0.6, 0, r * 2, 0.1, d * 2, '#48382e')
    plates.box(0, -0.12, 0, pool.x * 2, 0.1, pool.z * 2, '#08728d')
    for (const b of blocks)
      if (!b.bottom && !b.breakable)
        plates.box(b.x, b.h / 2, b.z, b.w, b.h, b.d, b.kind === 'tower' ? team(b.z) : '#454344')
    plates.lights(proxy)
  })
  let density = 0,
    loaded = false
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const water = swimmingPool(scene)
  const tracks = wetTracks(scene, (x, z) => Math.min(pool.x - Math.abs(x), pool.z - Math.abs(z)))
  function disturb(x: number, z: number, strength: number) {
    water.disturb(x, z, strength)
    if (density && motion) tracks.splash(x, z, strength)
  }
  return {
    disturb,
    dispose: () => {
      water.dispose()
      bounce.dispose()
    },
    configure: (settings: ReturnType<typeof graphics>) => {
      water.resize(settings.reflectionWidth, settings.planarWater)
      density = settings.probeDensity
      details(settings.decoration)
    },
    update(
      time: number,
      camera: T.PerspectiveCamera,
      renderer: T.WebGLRenderer,
      reflect: boolean,
      players: Pilot[],
    ) {
      tracks.update(time, players, density > 0 && motion, disturb)
      if (!loaded && density) {
        loaded = true
        compressedNormal(floor, renderer, 'art/glaze.ktx2', new T.Vector2(r / 2, d / 2))
      }
      bounce.update(renderer, density)
      const t = motion ? time : 0
      wind(t)
      ambience(t, density > 0 && motion)
      toy.position.set(
        7.23 + 0.25 * Math.sin(t * 0.77),
        0.2 + 0.056 * Math.sin(2.6 * t),
        -6 + 0.76 * Math.sin(0.51 * t),
      )
      toy.rotation.set(0.9 + 0.16 * Math.cos(t), t * 0.28, 0.34)
      ring.position.set(
        -7.23 + 0.22 * Math.sin(t),
        0.1 + 0.05 * Math.sin(t * 2.7),
        7 + 0.56 * Math.sin(t * 0.57),
      )
      toy.position.y += water.heave(toy.position.x, toy.position.z, time)
      ring.position.y += water.heave(ring.position.x, ring.position.z, time)
      ring.rotation.set(0.08 * Math.sin(t * 1.9), t * 0.17, 0.054 * Math.cos(t))
      clock.value = time
      water.update(time, camera, renderer, reflect)
    },
  }
}
