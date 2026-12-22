import * as T from 'three'
import type { Block, Point, State } from '../arena'
import { sound, tone } from '../audio'
import { sunseed } from '../maps/bloomworks/hauler'
import { Shapes } from '../shapes'
import { inside } from './mission'
import { lightOf } from './roomView'

const { damp, clamp, smoothstep } = T.MathUtils
const violet = '#b26bff'
const glow = (color: string, opacity: number) =>
  new T.MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    fog: false,
  })
/** A shaft of light. Solid through the middle, gone at the edges, so it never looks like a pipe. */
function shaft(color: string) {
  const uniforms = { hue: { value: new T.Color(color) }, strength: { value: 0 } }
  return Object.assign(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying vec3 n, eye; varying float rise;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.);
          n = normalMatrix * normal; eye = -p.xyz; rise = uv.y;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec3 n, eye; varying float rise;
        uniform vec3 hue; uniform float strength;
        void main() {
          float facing = abs(dot(normalize(n), normalize(eye)));
          float glow = pow(facing, 2.2) * .85 + pow(facing, 9.) * .8;
          glow *= .65 + .35 * smoothstep(1., 0., rise);
          gl_FragColor = vec4(mix(hue, vec3(1.), pow(facing, 12.) * .6), glow * strength);
          #include <colorspace_fragment>
        }`,
    }),
    { uniforms },
  )
}
type Shaft = T.Mesh<T.BufferGeometry, ReturnType<typeof shaft>>
const column = (top: number, bottom: number) => {
  const tube = new T.CylinderGeometry(top, bottom, 1, 24, 1, true)
  // Hang it from the top, so a scale is a length.
  tube.translate(0, -0.5, 0)
  return tube
}

/** A city block of alien metal. It has to be read from below, against the sky. */
function mothership(radius: number) {
  const ship = new T.Group()
  const hull = new Shapes()
  const lamps = new Shapes()
  const r = radius
  hull.cylinder(0, 0, 0, r * 0.94, r * 0.07, '#33244f', r, 48)
  hull.cylinder(0, -r * 0.075, 0, r, r * 0.08, '#251a3d', r * 0.8, 48)
  hull.cylinder(0, -r * 0.14, 0, r * 0.76, r * 0.06, '#3d2c60', r * 0.6, 48)
  hull.cylinder(0, -r * 0.19, 0, r * 0.44, r * 0.05, '#1b132e', r * 0.34, 32)
  hull.cylinder(0, r * 0.08, 0, r * 0.4, r * 0.11, '#3d2c60', r * 0.7, 40)
  hull.ball(0, r * 0.13, 0, r * 0.34, r * 0.17, r * 0.34, '#4d3a78', 24)
  // Ribs and three claws break the circle, so it never reads as a dinner plate.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 2 * Math.PI
    const rib = hull.box(
      Math.sin(a) * r * 0.82,
      -r * 0.1,
      Math.cos(a) * r * 0.82,
      r * 0.035,
      r * 0.09,
      r * 0.34,
      i % 2 ? '#4b3873' : '#1d1433',
    )
    rib.rotation.y = a
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 2 * Math.PI + 0.35
    for (let joint = 0; joint < 5; joint++) {
      const out = r * (0.98 + 0.1 * Math.sin(joint * 0.75))
      const claw = hull.box(
        Math.sin(a) * out,
        -r * (0.05 + joint * 0.055),
        Math.cos(a) * out,
        r * (0.17 - joint * 0.028),
        r * 0.12,
        r * (0.13 - joint * 0.02),
        joint % 2 ? '#4b3873' : '#2b1e47',
      )
      claw.rotation.set(-joint * 0.16, a, 0, 'YXZ')
    }
    lamps.ball(
      Math.sin(a) * r * 1.03,
      -r * 0.3,
      Math.cos(a) * r * 1.03,
      r * 0.022,
      r * 0.05,
      r * 0.022,
      '#ff5d8f',
      10,
    )
  }
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * 2 * Math.PI
    const size = i % 6 === 0 ? 0.014 : 0.007
    lamps.ball(
      Math.sin(a) * r * 0.93,
      -r * 0.094,
      Math.cos(a) * r * 0.93,
      r * size,
      r * size,
      r * size,
      i % 6 === 0 ? '#ffd0ff' : violet,
      6,
    )
  }
  const shell = hull.finish(ship, true)
  shell.material.emissive.set('#150c26')
  shell.material.fog = false
  shell.castShadow = shell.receiveShadow = false
  lamps.lights(ship).material.fog = false
  const maw = new T.Mesh(new T.CircleGeometry(r * 0.33, 40), glow('#c07bff', 0.75))
  maw.rotation.x = Math.PI / 2
  maw.position.y = -r * 0.22
  const halo = new T.Mesh(new T.RingGeometry(r * 0.46, r * 0.58, 48), glow(violet, 0.35))
  halo.rotation.x = Math.PI / 2
  halo.position.y = -r * 0.176
  ship.add(maw, halo)
  return { ship, maw, halo }
}

/** What is left of the daylight in a room without any light. Low, but never black. */
const gloom = 0.07
const night = new T.Color('#0a0c18')

/** The lamp on the player's helmet. Built with the scene, because a new light recompiles it. */
function torch(lens: T.PerspectiveCamera) {
  const lamp = new T.SpotLight('#e8f3ff', 0, 38, 0.52, 0.55, 1.15)
  // In front of the weapon, so the lamp never bleaches it.
  lamp.position.set(0.22, -0.12, -1.2)
  lamp.target.position.set(0.05, -0.05, -10)
  // A little spill keeps whatever is right next to the player from vanishing.
  const spill = new T.PointLight('#b8d4ff', 0, 7, 1.4)
  spill.position.set(0, 0.1, -0.4)
  lens.add(lamp, lamp.target, spill)
  return { lamp, spill }
}

/** Everything a story can change around the fight: the lights, the ship and the Sunseed. */
export class SceneView {
  private lamps: { light: T.Light; full: number }[]
  private full: { grade: T.Vector3; ambience: number }
  private power = 1
  private flicker = 0
  private shade = 1
  private target = 1
  private place: string | undefined
  private craft: ReturnType<typeof mothership> | undefined
  private flight = 0
  private north = 0
  private seen: 'away' | 'here' | 'leaving' = 'away'
  private beams: { mesh: Shaft; seat: number }[] = []
  private seed:
    | {
        group: T.Group
        ray: Shaft
        wave: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
        age: number
      }
    | undefined
  /** How hard the ground shakes, 0 to 1. */
  private quake = 0
  private readonly height: number
  private torch: ReturnType<typeof torch> | undefined
  private beam = 0
  private fog: { color: T.Color; near: number; far: number } | undefined
  /** Light where the player stands, from 0 to 1. */
  room = 1
  /** How far indoors the player is, from 0 to 1. Haze and daylight fog stay outside. */
  indoors = 0

  private readonly size: number
  constructor(
    private scene: T.Scene,
    private grade: T.Vector3,
    private radius: number,
    blocks: readonly Block[],
    private calm: () => boolean,
  ) {
    this.lamps = scene.children.flatMap((light) =>
      light instanceof T.DirectionalLight || light instanceof T.HemisphereLight
        ? [{ light, full: light.intensity }]
        : [],
    )
    this.full = { grade: grade.clone(), ambience: scene.environmentIntensity }
    this.size = Math.min(36, radius * 0.6)
    this.height = 21 + this.size * 0.28
    const plinth = blocks.find(({ kind }) => kind === 'core')
    if (plinth) this.plant(plinth)
    if (scene.fog instanceof T.Fog) {
      const { color, near, far } = scene.fog
      this.fog = { color: color.clone(), near, far }
    }
  }

  private plant({ x, z, w, h }: Block) {
    const base = new Shapes()
    base.cylinder(0, h * 0.25, 0, w * 0.62, h * 0.5, '#26344d', w * 0.7, 8)
    base.cylinder(0, h * 0.72, 0, w * 0.42, h * 0.56, '#3a4d70', w * 0.55, 8)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4 + 0.125) * 2 * Math.PI
      const arm = base.box(
        Math.sin(a) * w * 0.52,
        h + 0.5,
        Math.cos(a) * w * 0.52,
        0.34,
        1.9,
        0.5,
        '#ffb43c',
      )
      arm.rotation.set(-0.32, a, 0, 'YXZ')
    }
    const stand = base.finish(this.scene, true)
    stand.position.set(x, 0, z)
    const group = new T.Group()
    sunseed(group)
    group.scale.setScalar(2.3)
    group.position.set(x, h + 1.9, z)
    const ray = new T.Mesh(column(1.5, 2.6), shaft('#ffc04a'))
    ray.position.set(x, 170, z)
    ray.scale.y = 170 - h
    ray.visible = false
    const wave = new T.Mesh(new T.RingGeometry(0.86, 1, 72), glow('#ffe39a', 0))
    wave.rotation.x = -Math.PI / 2
    wave.position.set(x, 0.3, z)
    wave.visible = false
    this.scene.add(group, ray, wave)
    this.seed = { group, ray, wave, age: 0 }
  }

  /** Only maps with rooms carry the cost of two more lights. */
  carryTorch(lens: T.PerspectiveCamera) {
    this.torch ??= torch(lens)
  }

  /** Build the ship while the map loads, never in the middle of a fight. */
  prepare() {
    this.craft = mothership(this.size)
    this.craft.ship.visible = false
    this.scene.add(this.craft.ship)
    const tube = column(0.5, 1.5)
    for (let i = 0; i < 8; i++) {
      const mesh = new T.Mesh(tube, shaft(violet))
      mesh.visible = false
      this.scene.add(mesh)
      this.beams.push({ mesh, seat: -1 })
    }
  }

  update(state: State, dt: number, time: number, lit: boolean) {
    const { campaign } = state
    if (!campaign) return
    const { scene } = campaign
    const [player] = state.players
    const area = (campaign.mission.areas ?? []).find(({ zone }) => inside(player.p, zone))
    // Even a well-lit cabin is darker than the beach. Its own lamps do the rest.
    const cabin = area?.roof ? 0.52 : 1
    this.indoors = damp(this.indoors, area?.roof ? 1 : 0, 4, dt)
    this.dim(area ? lightOf(campaign, area) * cabin : 1, area?.id, dt, time)
    this.shine(lit && !player.dead && player.ride < 0, dt)
    this.light(scene.power, dt, time)
    if (scene.alarm) this.quake = Math.max(this.quake, 0.22)
    this.fly(scene.ship, scene.core, state.players[0].p, dt, time)
    this.glow(scene.core, dt, time)
    this.drops(state, dt)
    this.quake = Math.max(0, this.quake - dt * 0.35)
  }

  /** Vertical shake for the camera, in metres. */
  tremor(time: number) {
    return this.calm() ? 0 : this.quake * 0.045 * (Math.sin(time * 61) + Math.sin(time * 43 + 1))
  }

  /** Eyes adjust to the room the player is in, faster to a lamp than to the dark. */
  private dim(level: number, place: string | undefined, dt: number, time: number) {
    // Walking into a darker room is quiet. Only a room that goes dark makes a sound.
    const cut = place === this.place && level < this.target - 0.12
    this.place = place
    this.target = level
    if (cut && this.flicker <= 0) {
      this.flicker = 1.1
      tone(260, 1.2, 28, 0.1, 'sawtooth')
    }
    const stutter = this.flicker > 0 && !this.calm() && Math.sin(time * 41) > 0.3 ? 0.25 : 0
    this.room = damp(this.room, level, level > this.room ? 3.5 : 2.2, dt)
    this.shade = clamp(this.room + stutter * (this.room - level), 0, 1)
    const { fog } = this.scene
    if (!this.fog || !(fog instanceof T.Fog)) return
    const dark = Math.max(this.indoors, 1 - smoothstep(this.shade, 0.1, 0.7))
    fog.color.copy(this.fog.color).lerp(night, dark)
    fog.near = this.fog.near * (1 - dark * 0.8)
    fog.far = this.fog.far * (1 - dark * 0.7)
  }
  private shine(lit: boolean, dt: number) {
    if (!this.torch) return
    this.beam = damp(this.beam, lit ? 1 : 0, 14, dt)
    this.torch.lamp.intensity = this.beam * 95
    this.torch.spill.intensity = this.beam * 1.6
  }

  private light(power: number, dt: number, time: number) {
    if (Math.abs(power - this.power) > 0.25 && this.flicker <= 0) {
      this.flicker = 1.3
      if (power < this.power) tone(340, 1.5, 34, 0.11, 'sawtooth')
      else tone(55, 2.2, 440, 0.09, 'sawtooth')
    }
    this.flicker = Math.max(0, this.flicker - dt)
    this.power = damp(this.power, power, power < this.power ? 3.2 : 1.1, dt)
    // Tubes stutter before they give up. Reduced motion only fades.
    const stutter =
      this.flicker > 0 && !this.calm() && Math.sin(time * 37) + Math.sin(time * 23) > 0.5 ? 0.35 : 0
    const lit = Math.max(0.12, this.power + (power < this.power ? -stutter : stutter * 0.5))
    const share = gloom + (1 - gloom) * this.shade
    for (const { light, full } of this.lamps) light.intensity = full * (0.3 + 0.7 * lit) * share
    this.scene.environmentIntensity = this.full.ambience * (0.35 + 0.65 * lit) * share
    const { x, y, z } = this.full.grade
    // Night leaves the blues, so shapes stay readable in the dark.
    this.grade.set(x * (0.4 + 0.6 * lit), y * (0.46 + 0.54 * lit), z * (0.66 + 0.34 * lit))
  }

  private fly(
    order: 'away' | 'here' | 'leaving',
    core: boolean,
    below: Point,
    dt: number,
    time: number,
  ) {
    if (!this.craft) return
    const { ship, maw, halo } = this.craft
    if (order !== this.seen) {
      this.seen = order
      this.flight = 0
      if (order === 'here') {
        this.quake = 1
        tone(31, 6, 47, 0.34, 'sawtooth')
        tone(62.5, 6, 93, 0.12, 'square')
      } else if (order === 'leaving') tone(90, 4.5, 28, 0.26, 'sawtooth')
    }
    ship.visible = order !== 'away' && !(order === 'leaving' && this.flight > 13)
    if (!ship.visible) return
    this.flight += dt
    // It hangs over the way ahead and drifts along, always a street further.
    const ahead = below.z - this.size * 2.05
    if (order === 'here') {
      this.north = this.flight < 0.1 ? ahead : damp(this.north, ahead, 0.35, dt)
      // Slides in over the roofs from behind the skyline.
      const arrived = smoothstep(this.flight, 0, 6.5)
      ship.position.set(
        (1 - arrived) * this.radius * 0.9,
        this.height + (1 - arrived) * 46 + Math.sin(time * 0.5) * 0.5,
        this.north - (1 - arrived) * this.radius,
      )
      ship.rotation.set(0, time * 0.05, (1 - arrived) * 0.3)
    } else {
      // Struck, it lurches, then runs.
      const hit = clamp(this.flight / 1.6, 0, 1)
      const run = Math.max(0, this.flight - 2.4)
      ship.position.set(
        run * run * 1.1,
        this.height + Math.sin(hit * Math.PI) * 4 + run * run * 1.5,
        this.north - run * run * 1.2,
      )
      ship.rotation.set(-0.16 * hit, time * 0.05 + run * 0.1, 0.24 * hit)
      if (this.flight < 2.4) this.quake = Math.max(this.quake, 0.8)
    }
    const angry = core
      ? 0.25 + 0.75 * Math.abs(Math.sin(time * 21))
      : 0.6 + 0.2 * Math.sin(time * 2.1)
    maw.material.opacity = angry
    halo.material.opacity = angry * 0.5
  }

  private glow(core: boolean, dt: number, time: number) {
    const { seed } = this
    if (!seed) return
    const { group, ray, wave } = seed
    if (core && !seed.age) {
      sound('discharge', 0.7, 0, 0.5)
      tone(70, 3.4, 880, 0.12, 'sawtooth')
      tone(140, 3.4, 1320, 0.05, 'triangle')
      this.quake = 1
    }
    seed.age = core ? seed.age + dt : 0
    // Asleep it barely turns. The brighter the city, the faster it spins.
    const life = core ? 1 : clamp(this.power * 0.7, 0.15, 0.7)
    group.rotation.y += dt * life * 2.4
    group.position.y +=
      (2.9 + life * 0.9 + Math.sin(time * 1.6) * 0.09 - group.position.y) * Math.min(1, dt * 3)
    group.scale.setScalar(2.1 + life * 0.5 + (core ? Math.sin(time * 9) * 0.05 : 0))
    ray.visible = wave.visible = seed.age > 0
    if (!ray.visible) return
    const surge = smoothstep(seed.age, 0, 0.5)
    ray.material.uniforms.strength.value = surge * (0.85 + 0.12 * Math.sin(time * 17))
    ray.scale.x = ray.scale.z = surge * (1.15 + 1.6 * Math.exp(-seed.age * 1.4))
    // The first light rolls out over the whole city, once.
    const spread = seed.age * 26
    wave.scale.setScalar(Math.max(0.01, spread))
    wave.material.opacity = clamp(1 - spread / (this.radius * 1.5), 0, 1) * 0.7
  }

  /** A shaft of light under everything that falls out of the ship. */
  private drops({ players, campaign }: State, dt: number) {
    for (const p of players) {
      const { alien } = p
      if (!alien || alien.waiting || p.dead || p.p.y < 0.6) continue
      if (alien.way !== 'sky' || !campaign?.mission.squads[alien.squad].summoned) continue
      const beam =
        this.beams.find(({ seat }) => seat === p.id) ?? this.beams.find(({ seat }) => seat === -1)
      if (!beam) continue
      if (beam.seat === -1) tone(700, 0.9, 110, 0.04, 'triangle')
      beam.seat = p.id
      beam.mesh.position.set(p.p.x, this.height, p.p.z)
      beam.mesh.scale.set(alien.scale * alien.girth, this.height, alien.scale * alien.girth)
      beam.mesh.material.uniforms.strength.value = 1
    }
    for (const beam of this.beams) {
      const { strength } = beam.mesh.material.uniforms
      strength.value = Math.max(0, strength.value - dt * 1.3)
      beam.mesh.visible = strength.value > 0.01
      if (!beam.mesh.visible) beam.seat = -1
    }
  }
}
