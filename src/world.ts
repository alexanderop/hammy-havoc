import { cascades } from './rendering/daylight'
import { polarSky } from './maps/frostline/sky'
import { frostlineScenery } from './maps/frostline/scenery'
import { atmosphere } from './atmosphere'
import type { graphics } from './graphics'
import { bloomworksScenery } from './maps/bloomworks/scenery'
import { heavenScenery } from './maps/heaven/scenery'
import { canopyScenery } from './maps/canopy/scenery'
import { overdriveScenery } from './maps/overdrive/scenery'
import { stormholdScenery } from './maps/stormhold/scenery'
import { splashClub } from './maps/splash/scenery'
import { switchyardScenery } from './maps/switchyard/scenery'
import { roomLight, skyLight, supportsHDR } from './lighting'
import type { Layout } from './maps/compiler'
import { gateScenery, landingPads, sunspire } from './basin'
import * as T from 'three'
import { Shapes, ring } from './shapes'
import { coreRadius, zone, type Block, type State } from './arena'
import { surface, paint, texture as canvasTexture } from './surface'
import { buildings } from './buildings'
import { cove } from './cove'
import { shoreGround, shoreScenery, shoreSky } from './campaign/shore'
import type { ArenaDefinition } from './maps/definition'
import { landscape } from './landscape'
import { biome } from './ambient'
import { breeze, livingWorld, type Breeze } from './ambientView'

function sky(scene: T.Scene, map: number, scale: number, frost = false) {
  const night = map === 2,
    desert = map === 1
  const horizon = frost ? '#a59cc3' : ['#c2e9ff', '#ffc091', '#817ae4'][map]
  const zenith = frost ? '#111541' : ['#0557c6', '#7b5991', '#061344'][map]
  scene.background = new T.Color(horizon)
  scene.fog = new T.Fog(
    horizon,
    frost ? 23 : (night ? 32 : 34) * scale,
    frost ? 99 : (night ? 109 : 118) * scale,
  )
  const ambient = new T.HemisphereLight(
    night ? 0xcbdfff : 0xfffaff,
    night ? 0x9588e5 : 0xbeb9f2,
    frost ? 1.48 : night ? 1.86 : 1.12,
  )
  const sun = new T.DirectionalLight(
    night ? 0xc1faff : desert ? 0xffdda2 : 0xfff5dc,
    night ? 1.64 : 2.26,
  )
  sun.position.set(desert ? 22 : -29, desert ? 25 : 38, 19).multiplyScalar(scale)
  if (frost) sun.position.set(-23, 26, -32).multiplyScalar(scale)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -36 * scale,
    right: 36 * scale,
    top: 36 * scale,
    bottom: -36 * scale,
    near: 0.1,
    far: 110 * scale,
  })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.021
  sun.shadow.bias = -0.00015
  sun.shadow.radius = 2
  scene.add(ambient, sun)

  const sky = new T.Group()
  scene.add(sky)
  const dome = new T.SphereGeometry(160, 48, 32)
  const rgb = []
  for (let i = 0; i < dome.attributes['position'].count; i++) {
    const y = dome.attributes['position'].getY(i)
    rgb.push(
      ...new T.Color(horizon).lerp(new T.Color(zenith), T.MathUtils.smoothstep(y, 0, 85)).toArray(),
    )
  }
  dome.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  const ceiling = new T.Mesh(
    dome,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false }),
  )
  if (frost) ceiling.renderOrder = 2
  sky.add(ceiling)
  const texture = new T.TextureLoader().load(
    frost ? 'art/frostline-aurora.webp' : 'art/sky' + map + '.webp',
  )
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = T.MirroredRepeatWrapping
  texture.repeat.x = frost ? 1 : 2
  texture.offset.x = frost ? 0 : 0.27
  const panorama = new T.CylinderGeometry(106, 106, frost ? 166 : 144, 128, frost ? 12 : 40, true)
  const shades = []
  for (let i = 0; i < panorama.attributes['position'].count; i++) {
    const v = panorama.attributes['uv'].getY(i)
    shades.push(1, 1, 1, Math.min(1, v * 6, (1 - v) * 7))
  }
  panorama.setAttribute('color', new T.Float32BufferAttribute(shades, 4))
  const backdrop = new T.Mesh(
    panorama,
    new T.MeshBasicMaterial({
      map: texture,
      vertexColors: true,
      transparent: true,
      side: T.BackSide,
      depthWrite: false,
      fog: false,
    }),
  )
  if (frost) polarSky(backdrop)
  backdrop.position.y = frost ? 1 : map ? 22 : 12
  backdrop.renderOrder = -5
  sky.add(backdrop)
  if (map) {
    const glow = new T.Mesh(
      new T.CircleGeometry(night ? 6 : 8, 64),
      new T.MeshBasicMaterial({
        color: night ? '#e1fdff' : '#fffad1',
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    )
    glow.position.set(night ? 21 : -14, night ? 33 : 11, -75)
    glow.lookAt(0, 0, 0)
    glow.renderOrder = -4
    sky.add(glow)
    const veil = paint(128)
    const gradient = veil.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, night ? '#71ccffac' : '#ffcd72c4')
    gradient.addColorStop(1, night ? '#4493ff00' : '#ff995800')
    veil.fillStyle = gradient
    veil.fillRect(0, 0, 128, 128)
    const halo = new T.Mesh(
      new T.PlaneGeometry(45, 45),
      new T.MeshBasicMaterial({
        map: canvasTexture(veil),
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    )
    halo.position.copy(glow.position)
    halo.lookAt(0, 0, 0)
    halo.renderOrder = -3
    sky.add(halo)
  }
  return { dome: sky, texture, ground: frost ? '#8885ab' : ['#648354', '#955437', '#373061'][map] }
}

/** The mission views own these. */
const drawnElsewhere = new Set<NonNullable<Block['kind']>>([
  'gate',
  'core',
  'roof',
  'bulkhead',
  'door',
  'sea',
  'crate',
  'freight',
  'barrier',
  'prop',
])

export function world(scene: T.Scene, layout: Layout) {
  const {
    definition,
    blocks: terrain,
    radius,
    depth,
    identity: { mode },
  } = layout
  const { theme } = definition
  // Keep the live terrain array for animated shutters. All other scenery is baked once.
  const blocks =
    theme === 'overdrive'
      ? terrain
      : terrain.filter((b) => !b.breakable && !(b.kind && drawnElsewhere.has(b.kind)))
  const wind = breeze()
  const environment =
    theme === 'cove'
      ? cove(scene, blocks, radius)
      : theme === 'stormhold'
        ? stormholdScenery(scene, blocks, radius, depth)
        : theme === 'basin'
          ? sunspire(scene, blocks, radius, depth)
          : typeof theme === 'number'
            ? classic(
                scene,
                theme,
                blocks,
                radius,
                definition.architecture,
                layout.cover,
                wind,
                terrain,
              )
            : court(scene, theme, blocks, radius, depth)
  if (layout.features.aircraft) landingPads(scene, depth)
  const rotors = gateScenery(scene, layout.gates)
  const boundary = ring(scene, zone, 0.19, 0.075, mode ? '#ffcb13' : definition.accent)
  if (typeof theme === 'string' && !mode) boundary.visible = false
  const field = new T.Mesh(
    new T.CylinderGeometry(zone, zone, 2.4, 64, 1, true),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.2,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  field.position.y = 1.2
  field.visible = mode === 1
  if (mode > 1) boundary.visible = false
  scene.add(field)
  scene.environmentIntensity = theme === 2 || theme === 'overdrive' ? 1.1 : 0.8
  const sun = scene.children.find((o) => o instanceof T.DirectionalLight)
  const air = atmosphere(scene, definition, blocks)
  const split =
    theme === 'pool' && sun instanceof T.DirectionalLight ? cascades(scene, sun, 72) : undefined
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const climate = biome(definition)
  // Added after the environment so it never joins the reflection proxy or static bakes.
  const living = climate ? livingWorld(scene, climate, wind, blocks, radius, depth) : undefined
  let decorated = true
  let probe: T.WebGLCubeRenderTarget | undefined
  return {
    field,
    boundary,
    grade: air.grade,
    look: air.look,
    disturb: 'disturb' in environment ? environment.disturb : undefined,
    skyReady: () => !!environment.sky.texture.image,
    setQuality(settings: ReturnType<typeof graphics>) {
      decorated = settings.decoration
      living?.setQuality(settings)
      split?.enable(settings.ultra)
      if (sun instanceof T.DirectionalLight) sun.shadow.mapSize.setScalar(settings.shadowSize)
      if ('configure' in environment) environment.configure(settings)
      if ('reflectionSize' in environment) environment.reflectionSize(settings.reflectionWidth)
    },
    update(
      time: number,
      camera: T.PerspectiveCamera,
      renderer: T.WebGLRenderer,
      reflect: boolean,
      state: State,
    ) {
      // Wait for the panorama, then reuse the roughness mip levels for the whole match.
      if (!probe && supportsHDR(renderer)) {
        const { sky } = environment
        if (!sky) probe = roomLight(renderer, scene, 0.28)
        else if (sky.texture.image) probe = skyLight(renderer, scene, sky.dome, sky.ground)
      }
      const rays = air.update?.(time, decorated, motion)
      living?.update(time, motion)
      const signals = environment.update(time, camera, renderer, reflect, state)
      for (const rotor of rotors) rotor.rotation.y = time * 1.35
      return rays ?? signals ?? undefined
    },
    dispose() {
      if ('dispose' in environment) environment.dispose()
      living?.dispose()
      split?.dispose()
      scene.environment = null
      probe?.dispose()
    },
  }
}
type Scenery = {
  /** Only water that answers to footsteps has this. */
  disturb?: undefined
  sky: { dome: T.Object3D; texture: T.Texture; ground: string }
  update(
    time: number,
    camera: T.Camera,
    renderer: T.WebGLRenderer,
    reflect: boolean,
    state: State,
  ): void
}
// An island of its own. The sea and the rooms are cut out of the solid blocks, so the ground
// needs the whole terrain and not only what is left to build.
function shore(scene: T.Scene, blocks: Block[], terrain: Block[], radius: number): Scenery {
  const backdrop = shoreSky(scene, radius / coreRadius)
  shoreGround(scene, terrain, radius)
  const animate = shoreScenery(scene, terrain, radius)
  // Rocks and cargo come from the kit. This is for platforms and stairs.
  const rest = blocks.filter(({ kind }) => kind !== 'rock')
  if (rest.length > 0) {
    const s = new Shapes()
    buildings(scene, s, 0, rest)
    s.finish(scene)
  }
  return {
    sky: backdrop,
    update(
      time: number,
      camera: T.Camera,
      _renderer: T.WebGLRenderer,
      _reflect: boolean,
      state: State,
    ) {
      backdrop.dome.position.copy(camera.position)
      animate(time, camera.position, 0.35 + 0.65 * Math.min(1, state.campaign?.scene.power ?? 1))
    },
  }
}
function classic(
  scene: T.Scene,
  map: number,
  blocks: Block[],
  radius: number,
  architecture: ArenaDefinition['architecture'],
  cover: Layout['cover'],
  wind: Breeze,
  terrain: Block[],
): Scenery {
  if (architecture === 'shore') return shore(scene, blocks, terrain, radius)
  const backdrop = sky(scene, map, radius / coreRadius)
  const s = new Shapes()
  surface(scene, map, blocks, radius)
  const cranes =
    architecture === 'freight' ? switchyardScenery(scene, s, blocks, radius, cover) : undefined
  if (!cranes) buildings(scene, s, map, blocks)
  const updateScenery = landscape(scene, s, map, blocks, radius, wind)
  s.finish(scene)
  function update(
    time: number,
    camera: T.Camera,
    _renderer: T.WebGLRenderer,
    _reflect: boolean,
    state: State,
  ) {
    cranes?.(time, state.integrity)
    backdrop.dome.position.copy(camera.position)
    updateScenery(time)
  }
  return { sky: backdrop, update }
}

const courts = {
  frostline: frostlineScenery,
  bloomworks: bloomworksScenery,
  heaven: heavenScenery,
  canopy: canopyScenery,
  overdrive: overdriveScenery,
}

function court(
  scene: T.Scene,
  theme: keyof typeof courts | 'pool',
  blocks: Block[],
  radius: number,
  depth: number,
) {
  const backdrop = sky(
    scene,
    theme === 'overdrive' ? 2 : 0,
    depth / coreRadius,
    theme === 'frostline',
  )
  // The stadium stands extend beyond the default 106 m panorama at the far turn.
  if (theme === 'overdrive' || theme === 'bloomworks') backdrop.dome.scale.setScalar(2)
  if (theme === 'pool') {
    backdrop.dome.traverse((o) => o.layers.enable(1))
    const pool = splashClub(scene, blocks, radius, depth)
    return {
      sky: backdrop,
      configure: pool.configure,
      dispose: pool.dispose,
      disturb: pool.disturb,
      update(
        time: number,
        camera: T.PerspectiveCamera,
        renderer: T.WebGLRenderer,
        reflect: boolean,
        state: State,
      ) {
        backdrop.dome.position.copy(camera.position)
        pool.update(time, camera, renderer, reflect, state.players)
      },
    }
  }
  const animate: (time: number, state?: State) => void = courts[theme](scene, blocks, radius, depth)
  return {
    sky: backdrop,
    update(
      time: number,
      camera: T.Camera,
      _renderer: T.WebGLRenderer,
      _reflect: boolean,
      state: State,
    ) {
      backdrop.dome.position.copy(camera.position)
      animate(time, state)
    },
  }
}
