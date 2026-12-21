import * as T from 'three'
import type { Block } from '../../arena'
import type { graphics } from '../../graphics'
import { chamferBox } from '../../propKit'
import { planarReflection } from '../../rendering/planarReflection'
import { scan, weathered } from '../../rendering/weathered'
import { Shapes } from '../../shapes'
import { pt, type Point } from '../../arena'
import { bolts, stormSea, stormSky } from './sky'
import { build, bronze, gold, keep, kit, silver, teamLight, towerBlade } from './masonry'
import { headland, wreckage } from './cliffs'
import { beam, rainfall } from './weather'
import { coverMap } from './cover'
import { flash, strike, thunderDelay } from './strikes'
import { hall } from './definition'

const both = [-1, 1]

function emitter(scene: T.Scene, material: T.Material) {
  const metal = new Shapes(),
    glow = new Shapes()
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const claw = metal.piece(
      chamferBox(0.5, 0.9, 1.5, 0.14),
      Math.cos(a) * 2.5,
      0,
      Math.sin(a) * 2.5,
      i % 2 ? silver : bronze,
    )
    claw.rotation.y = -a
    const lamp = glow.box(Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7, 0.07, 0.5, 0.5, '#bdfaff')
    lamp.rotation.y = -a
  }
  const band = metal.piece(new T.TorusGeometry(2.6, 0.2, 8, 48), 0, 0, 0, silver)
  band.rotation.x = Math.PI / 2
  const ring = new T.Group()
  metal.textured(ring, material)
  const lights = glow.lights(ring)
  lights.material.color.setScalar(2)
  ring.position.y = hall.roof - 0.4
  ring.traverse((o) => o.layers.enable(1))
  scene.add(ring)
  return ring
}

export function stormholdScenery(scene: T.Scene, blocks: Block[], radius: number, depth: number) {
  const clock = { value: 0 },
    lightning = { value: 0 },
    strength = { value: 0 }
  const first = scene.children.length
  scene.background = new T.Color('#2b333f')
  scene.fog = new T.Fog('#333c49', 34, 330)
  const ambient = new T.HemisphereLight('#a9c4e6', '#5b5a63', 1.15)
  const sun = new T.DirectionalLight('#ffa562', 3.3)
  sun.position.set(-62, 34, 12)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -44,
    right: 44,
    top: 40,
    bottom: -34,
    near: 1,
    far: 150,
  })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.0002
  sun.shadow.normalBias = 0.035
  sun.shadow.radius = 2
  // A cold back light outlines pilots against the dark stone. It casts nothing.
  const cold = new T.DirectionalLight('#7fb4ff', 0.75)
  cold.position.set(46, 22, -8)
  scene.add(ambient, sun, cold)

  const sky = stormSky(scene, lightning)
  const sunward = new T.Vector3(-1, 0.09, 0).normalize()
  stormSea(scene, clock, sunward)

  const cover = coverMap(blocks, radius, depth)
  const mirror = planarReflection(scene)
  const basalt = scan('stormhold-basalt'),
    plate = scan('stormhold-alloy')
  const stone = weathered(basalt, cover, clock, {
    scale: 0.29,
    gain: 5.2,
    relief: 0.12,
    roughness: 0.74,
    metalness: 0.02,
  })
  // The tower and the wreck are far larger than anything within reach.
  const monument = weathered(plate, cover, clock, {
    scale: 0.052,
    gain: 2.5,
    relief: 0.16,
    roughness: 0.5,
    metalness: 0.36,
  })
  const alloy = weathered(plate, cover, clock, {
    scale: 0.21,
    gain: 2.5,
    relief: 0.035,
    roughness: 0.46,
    metalness: 0.42,
  })
  const crag = weathered(scan('stormhold-crag'), cover, clock, {
    scale: 0.085,
    gain: 5.4,
    relief: 0.9,
    roughness: 0.8,
    metalness: 0,
    blend: true,
  })
  const paving = weathered(basalt, cover, clock, {
    scale: 0.23,
    gain: 4.6,
    relief: 0.12,
    roughness: 0.72,
    metalness: 0.02,
    puddles: { mirror: mirror.target.texture, transform: mirror.transform, strength },
  })

  const parts = kit(),
    blades = new Shapes()
  build(parts, blocks)
  keep(parts, radius, depth)
  for (const b of blocks) if (b.kind === 'tower') towerBlade(blades, parts.glow, b.x, b.w, b.d)
  // Inlaid guides lead from both gates to the sword.
  for (const s of both) {
    for (const side of both) {
      parts.glow.box(side * 2.6, 0.012, s * 9.6, 0.07, 0.012, 6.4, gold)
      parts.glow.box(side * 3.4, 0.012, s * 31.8, 0.08, 0.012, 7, teamLight(s))
    }
    parts.glow.box(0, 0.012, s * 28.3, 6.8, 0.012, 0.08, teamLight(s))
  }
  const walls = parts.stone.textured(scene, stone.material)
  const trim = parts.metal.textured(scene, alloy.material)
  const tower = blades.textured(scene, monument.material)
  const lamps = parts.glow.lights(scene)
  lamps.material.color.setScalar(3)
  const court = new T.Mesh(new T.PlaneGeometry(radius * 2, depth * 2 + 1), paving.material)
  court.geometry.rotateX(-Math.PI / 2)
  const white = new Float32Array(court.geometry.attributes['position'].count * 3).fill(0.84)
  court.geometry.setAttribute('color', new T.BufferAttribute(white, 3))
  court.receiveShadow = true
  scene.add(court)

  const rock = new Shapes(),
    ruin = new Shapes(),
    ruinGlow = new Shapes()
  headland(rock, radius, depth)
  wreckage(ruin, ruinGlow)
  const cliffs = rock.textured(scene, crag.material)
  cliffs.castShadow = false
  const distant = ruin.textured(scene, monument.material)
  distant.castShadow = false
  const embers = ruinGlow.lights(scene)
  embers.material.color.setScalar(1.6)

  const ring = emitter(scene, alloy.material)
  const charge = beam(scene, clock)
  const rain = rainfall(scene, cover, clock)
  const discharge = bolts(scene)

  const lights: T.PointLight[] = []
  function lamp(x: number, y: number, z: number, color: string, power: number, reach: number) {
    const light = new T.PointLight(color, power, reach, 1.7)
    light.position.set(x, y, z)
    scene.add(light)
    lights.push(light)
    return light
  }
  const core = lamp(0, 6.6, 0, '#8feaff', 46, 13)
  for (const s of both) lamp(8 * s, 3, -1.5 * s, '#ff9a3c', 52, 14)
  for (const s of both) lamp(0, 3.9, 31.6 * s, teamLight(s), 15, 13)

  for (const mesh of [walls, trim, tower, lamps, distant, embers]) mesh.layers.enable(1)
  for (const node of scene.children.slice(first)) if (node instanceof T.Light) node.layers.enable(1)

  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const base = ambient.intensity
  const signal: Point[] = [pt()]
  const quiet: Point[] = []
  let planar = false
  return {
    sky,
    configure(settings: ReturnType<typeof graphics>) {
      planar = settings.planarWater
      strength.value = planar ? 1 : 0
      mirror.resize(settings.reflectionWidth)
      for (const surface of [stone, alloy, monument, crag, paving])
        surface.setRelief(settings.decoration)
      rain.set(motion ? (settings.ultra ? 1 : settings.decoration ? 0.7 : 0.3) : 0)
      // Phones keep the two warm hall lamps and lose the rest.
      for (const [i, light] of lights.entries())
        light.visible = settings.decoration || i === 1 || i === 2
    },
    update(
      time: number,
      camera: T.PerspectiveCamera,
      renderer: T.WebGLRenderer,
      reflect: boolean,
    ): readonly Point[] {
      sky.dome.position.set(camera.position.x, 0, camera.position.z)
      const t = motion ? time : 0
      clock.value = t
      charge(t)
      ring.rotation.y = t * 0.35
      core.intensity = 46 + 7 * Math.sin(t * 2.1)
      const { age, bolt } = strike(t)
      const power = motion ? flash(age) : 0
      lightning.value = power
      ambient.intensity = base * (1 + power * 1.5)
      discharge(bolt, power)
      if (planar) mirror.update(camera, renderer, reflect)
      return motion && age > thunderDelay && age < thunderDelay + 0.4 ? signal : quiet
    },
    dispose() {
      mirror.dispose()
      cover.map.dispose()
      sky.texture.dispose()
    },
  }
}
