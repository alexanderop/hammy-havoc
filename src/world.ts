import * as T from 'three'
import { breeze, livingWorld } from './ambientView'
import { zone, type Block, type State } from './arena'
import { atmosphere } from './atmosphere'
import { gateScenery, landingPads } from './basin'
import { skyLight, supportsHDR } from './lighting'
import { mapLook, type Settings } from './mapLook'
import type { Layout } from './maps/compiler'
import { cascades } from './rendering/daylight'
import { ring } from './shapes'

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
  const look = mapLook(definition)
  const blocks = look.liveTerrain
    ? terrain
    : terrain.filter((b) => !b.breakable && !(b.kind && drawnElsewhere.has(b.kind)))
  const wind = breeze()
  const environment = look.scenery(scene, layout, blocks, wind)
  if (layout.features.aircraft) landingPads(scene, depth)
  const rotors = gateScenery(scene, layout.gates)
  const boundary = ring(scene, zone, 0.19, 0.075, mode ? '#ffcb13' : definition.accent)
  if (!look.openCourt && !mode) boundary.visible = false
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
  scene.environmentIntensity = look.glare ?? 0.8
  const sun = scene.children.find((o) => o instanceof T.DirectionalLight)
  const air = atmosphere(scene, look, blocks)
  const split =
    look.cascades && sun instanceof T.DirectionalLight
      ? cascades(scene, sun, look.cascades)
      : undefined
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const { climate } = look
  // Added after the environment so it never joins the reflection proxy or static bakes.
  const living = climate ? livingWorld(scene, climate, wind, blocks, radius, depth) : undefined
  let decorated = true
  let probe: T.WebGLCubeRenderTarget | undefined
  return {
    field,
    boundary,
    grade: air.grade,
    look: air.look,
    disturb: environment.disturb,
    skyReady: () => !!environment.sky.texture.image,
    setQuality(settings: Settings) {
      decorated = settings.decoration
      living?.setQuality(settings)
      split?.enable(settings.ultra)
      if (sun instanceof T.DirectionalLight) sun.shadow.mapSize.setScalar(settings.shadowSize)
      environment.configure?.(settings)
      environment.reflectionSize?.(settings.reflectionWidth)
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
        if (sky.texture.image) probe = skyLight(renderer, scene, sky.dome, sky.ground)
      }
      const rays = air.update?.(time, decorated, motion)
      living?.update(time, motion)
      const signals = environment.update(time, camera, renderer, reflect, state)
      for (const rotor of rotors) rotor.rotation.y = time * 1.35
      return rays ?? signals ?? undefined
    },
    dispose() {
      environment.dispose?.()
      living?.dispose()
      split?.dispose()
      scene.environment = null
      probe?.dispose()
    },
  }
}
