import type { NovaSpeech } from './novaSpeech'
import { flightDeck } from './ship'
import { ship, relays, overGap } from './shipLayout'
import * as T from 'three'
import { floorHeight } from './basinLayout'
import type { Effects } from './effects'
import { alienModel } from './aliens'
import { alienStats, pulseSpeed, type CampaignState, type Pulse } from './campaign'
import { invasion } from './invasion'
import { sound, tone } from './audio'
import { spatialMix } from './soundscape'
import { add, pt, trace, type State, type Point, type Block } from './arena'
import { footfall } from './footfall'
import { Motion } from './motion'
import { paint, texture } from './surface'
import { missions, type Species } from './encounters'

function plasma() {
  const group = new T.Group()
  const core = new T.Mesh(
    new T.SphereGeometry(0.144, 10, 8),
    new T.MeshBasicMaterial({ color: '#fffde4' }),
  )
  core.scale.z = 1.6
  const halo = new T.Mesh(
    core.geometry,
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.66, depthWrite: false }),
  )
  halo.scale.set(1.48, 1.48, 2.4)
  const streak = new T.Mesh(
    new T.ConeGeometry(0.152, 1.72, 10).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  streak.position.z = -0.86
  const c = paint(64)
  const g = c.createRadialGradient(32, 32, 1, 32, 32, 32)
  for (const [at, value] of [
    [0, '#fff'],
    [0.2, '#fffa'],
    [0.45, '#fff4'],
    [1, '#fff0'],
  ] as const)
    g.addColorStop(at, value)
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  const bloom = new T.Mesh(
    new T.PlaneGeometry(1.85, 1.85),
    new T.MeshBasicMaterial({
      map: texture(c),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  group.add(core, halo, streak)
  return {
    group,
    bloom,
    update(b: CampaignState['bolts'][number], camera: T.Camera) {
      group.position.copy(b.p)
      group.lookAt(b.p.x + b.v.x, b.p.y + b.v.y, b.p.z + b.v.z)
      bloom.position.copy(b.p)
      bloom.quaternion.copy(camera.quaternion)
      const size = b.kind === 'titan' ? 1.65 : 1
      group.scale.setScalar(size)
      bloom.scale.setScalar(size)
      const color = alienStats[b.kind].color
      for (const mesh of [bloom, streak, halo]) mesh.material.color.set(color)
    },
  }
}
function actor(kind: Species) {
  return { ...alienModel(kind), contact: footfall(), motion: new Motion(), kind }
}
function pulseMesh(scene: T.Scene, blocks: Block[]) {
  const segments = 112
  const geometry = new T.RingGeometry(0.9, 1, segments)
  const mesh = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      color: '#ff6719',
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  )
  mesh.frustumCulled = false
  scene.add(mesh)
  let warned = false
  return (pulse?: Pulse) => {
    mesh.visible = !!pulse
    if (!pulse) {
      warned = false
      return
    }
    const { age, source } = pulse
    if (age < 0 && !warned) {
      tone(85, 1.35, 610, 0.087, 'triangle')
      warned = true
    } else if (age >= 0 && warned) {
      sound('pop', 0.7, 0, 0.7)
      warned = false
    }
    const radius = age < 0 ? 1.65 + 0.37 * Math.sin(21 * age) : age * pulseSpeed
    const pos = geometry.attributes.position
    for (let j = 0; j <= 1; j++)
      for (let n = 0; n <= segments; n++) {
        const angle = (n * 2 * Math.PI) / segments,
          r = Math.max(0, radius - j * 0.77)
        const x = source.x + Math.sin(angle) * r,
          z = source.z + Math.cos(angle) * r
        pos.setXYZ(
          n + j * (segments + 1),
          x,
          floorHeight(blocks, x, z) + 0.1 + j * (age < 0 ? 1.05 : 0.56),
          z,
        )
      }
    pos.needsUpdate = true
    mesh.material.opacity =
      age < 0 ? 0.45 + 0.33 * Math.sin(21 * age) : Math.min(0.9, Math.max(0, (26 - radius) / 4))
  }
}
export class CampaignView {
  private wave
  private interior?: ReturnType<typeof flightDeck>
  private sky?: ReturnType<typeof invasion>
  private actors = new Map<number, ReturnType<typeof actor>>()
  private reserves: Record<Species, ReturnType<typeof actor>[]> = {
    skitter: [],
    wraith: [],
    titan: [],
  }
  private pool: ReturnType<typeof plasma>[] = []
  // Interpolated bolt positions change every draw. The launch point stays
  // identical across frames and is shared by every bolt in one volley.
  private heard = new WeakSet<Point>()
  private intact: number[] = []
  private attempt = -1
  private previous = -1
  private live = 0
  constructor(
    private scene: T.Scene,
    map: number,
    radius: number,
    depth: number,
    private blocks: Block[],
    private effects: Effects,
    mission: number,
  ) {
    // Allocate each species up to its largest simultaneous squad once.
    // Hidden reserves stay in the scene for disposal at match exit.
    for (const kind of Object.keys(this.reserves) as Species[]) {
      const count = Math.max(
        ...missions[mission].stages.map(
          (stage) => stage.enemies.filter((enemy) => enemy.kind === kind).length,
        ),
      )
      for (let i = 0; i < count; i++) {
        const model = actor(kind)
        this.reserves[kind].push(model)
        model.group.visible = model.contact.mesh.visible = false
        scene.add(model.group, model.contact.mesh)
      }
    }
    this.wave = pulseMesh(scene, blocks)
    if (map === ship) this.interior = flightDeck(scene, blocks)
    else this.sky = invasion(scene, map, radius, depth)
  }
  reflect(camera: T.PerspectiveCamera, renderer: T.WebGLRenderer) {
    this.interior?.reflect(this.scene, camera, renderer)
  }
  dispose() {
    this.interior?.dispose()
  }
  draw(state: State, camera: T.Camera, dt: number, speech?: NovaSpeech, speaker?: number) {
    const c = state.campaign!
    this.wave(c.pulse)
    if (this.interior) {
      // These explosions are cosmetic. Damage stays in the simulation.
      const flash = (x: number, y: number, z: number) => {
        const at = pt(x, y, z)
        this.effects.push({ kind: 'pop', start: at, end: at, id: -1, hit: -1, ko: false })
      }
      if (c.stage === 3 && (this.previous !== c.stage || this.attempt !== c.retries)) {
        flash(-2, 0.4, -13)
        flash(2, 0.5, -16)
      }
      c.relays.forEach((hp, i) => {
        if (!hp && this.intact[i]) flash(relays[i].x, 1.9, relays[i].z + 1.3)
      })
      this.intact = c.relays.slice()
    }
    this.interior?.update(c, camera, speech)
    this.sky?.update(c.elapsed, c.target, !c.remaining, c.stage)
    if (this.previous !== c.stage || this.attempt !== c.retries) {
      this.attempt = c.retries
      if (this.previous >= 0) {
        tone(420, 0.53, 1060, 0.074)
        sound('boost', 0.34, 0, 1.36)
      }
      this.previous = c.stage
      for (const model of this.actors.values()) {
        model.group.visible = model.contact.mesh.visible = false
        this.reserves[model.kind].push(model)
      }
      this.actors.clear()
    }
    if (!this.interior && this.live && !c.remaining) {
      tone(620, 0.6, 1440, 0.09)
      tone(460, 0.5, 920, 0.046)
    }
    this.live = c.remaining
    const player = state.players[0]
    for (let i = 0; i < Math.max(this.pool.length, c.bolts.length); i++) {
      const bolt = c.bolts[i]
      let model = this.pool[i]
      if (!model) {
        model = plasma()
        this.scene.add(model.group, model.bloom)
        this.pool.push(model)
      }
      model.bloom.visible = model.group.visible = !!bolt
      if (!bolt) continue
      model.update(bolt, camera)
      if (!this.heard.has(bolt.start)) {
        this.heard.add(bolt.start)
        const mix = spatialMix(
          bolt.start.x - player.p.x,
          bolt.start.z - player.p.z,
          player.yaw,
          false,
        )
        sound(bolt.kind, mix.volume * 1.52, mix.pan)
      }
    }
    const labels = []
    for (const p of state.players) {
      const kind = p.species
      if (!kind) continue
      let model = this.actors.get(p.id)
      if (!model) {
        if (c.stage) this.effects.arrival(p.p, alienStats[kind].color, kind === 'titan')
        model = this.reserves[kind].pop()!
        model.reset()
        this.actors.set(p.id, model)
      }
      const root = model.group
      root.position.copy(p.p)
      root.rotation.set(0, -p.yaw, 0)
      model.contact.place(p, model.motion, this.blocks)
      if (this.interior && overGap(p.p.z)) model.contact.mesh.visible = false
      if (p.dead && !root.visible) continue
      const planted = model.update(p, dt, c.elapsed, speaker === p.id)
      if (p.dead) continue
      if (planted) {
        const { volume, pan } = spatialMix(
          p.p.x - player.p.x,
          p.p.z - player.p.z,
          player.yaw,
          false,
        )
        if (kind === 'titan') sound('impact', volume * 0.93, pan, 0.67)
        else sound('step', volume * 0.29, pan, 1.67)
      }
      if (kind === 'titan' || p.sinceHit > 2.3) continue
      const center = add(p.p, pt(0, 1.15))
      const line = new T.Vector3().copy(center).sub(camera.position)
      const dist = line.length()
      if (dist > 40 || trace(camera.position, line.normalize(), this.blocks, dist) < dist - 0.1)
        continue
      const screen = new T.Vector3()
        .copy(p.p)
        .add(new T.Vector3(0, 2.28, 0))
        .project(camera)
      if (Math.abs(screen.z) > 1 || Math.abs(screen.x) > 1 || Math.abs(screen.y) > 1) continue
      const stats = alienStats[kind]
      labels.push({
        name: p.name,
        id: p.id,
        health: (p.life / stats.life) * 100,
        shield: (p.shield / Math.max(1, stats.shield)) * 100,
        x: 50 + 50 * screen.x,
        y: 50 - 50 * screen.y,
        immune: false,
      })
    }
    return labels
  }
}
