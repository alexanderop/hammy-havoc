import * as T from 'three'
import { GrenadeBlast } from './grenadeBlast'
import { impactSurface, ImpactMarks } from './impacts'
import type { Theme } from './maps/definition'
import { floorHeight, type Terrain } from './basinLayout'
import { diveRadius, sweepRadius } from './crownwing'
import { paint, texture } from './surface'
import { bloom, gear, heatsUp, type Heated } from './equipment'
import { emitters, EnergyField } from './energyField'
import { sound, tone } from './audio'
import { cometEject } from './gearMotion'
import { spatialMix } from './soundscape'
import { handCell, type Shot, type Point, type Orb, type Pilot } from './arena'
import { GroundMarks } from './groundMarks'
import { impactProfiles, muzzleProfile, viewSmoke } from './impactProfiles'
import { SparkPool } from './sparkPool'

const vec = (p: Point) => new T.Vector3(p.x, p.y, p.z)
function flare(star: boolean) {
  const c = paint(256)
  c.translate(128, 128)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 128)
  g.addColorStop(0, 'white')
  g.addColorStop(0.08, '#ffffffdd')
  g.addColorStop(0.25, '#ffffff49')
  g.addColorStop(0.55, '#ffffff18')
  g.addColorStop(1, '#ffffff00')
  c.fillStyle = g
  c.fillRect(-128, -128, 256, 256)
  if (star)
    for (let i = 0; i < 13; i++) {
      c.rotate(2.4)
      c.beginPath()
      c.moveTo(-7, 0)
      c.lineTo(0, -7)
      c.lineTo(i % 3 ? 58 : 123, 0)
      c.lineTo(0, 7)
      c.fillStyle = '#ffffffb0'
      c.fill()
    }
  return texture(c)
}

const limit = 320
const golden = (Math.sqrt(5) - 1) / 2
export class Effects {
  private glow = flare(false)
  private star = flare(true)
  private plane = new T.PlaneGeometry()
  private line = new T.CylinderGeometry(0.13, 1, 1, 6).rotateX(Math.PI / 2)
  private ring = new T.TorusGeometry(1, 0.018, 5, 48)
  private arc = new T.TorusGeometry(1, 0.052, 6, 36, 2.1)
  private particles = new SparkPool(limit)
  private sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
    limit,
  )
  decorated = true
  shelter = 0
  dust(position: T.Vector3, color: number, size: number) {
    this.field.puff(position, color, size, 0.68)
  }
  private readonly marks: ImpactMarks
  private readonly scuffs: GroundMarks
  private readonly fragments = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial(),
    limit,
  )
  private light = new T.PointLight(0x66efff, 0, 2.2)
  private pivot = new T.Object3D()
  private pool: {
    mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
    age: number
    life: number
    size: number
    alpha: number
    expand: number
  }[] = []
  private queue: Shot[] = []
  private readonly blasts: GrenadeBlast
  private field: EnergyField
  private venting: (Heated | undefined)[] = []
  private spool = [0, 0]
  private dual = false
  private rebounds = new Set<number>()
  private next = 0
  private tmp = new T.Color()
  private away = new T.Vector3()
  private base = new T.Vector3()
  constructor(
    private scene: T.Scene,
    private id: number,
    private waterMargin: (x: number, z: number) => number,
    private blocks: Terrain,
    private theme: Theme,
  ) {
    this.nightfall = theme === 'stormhold'
    this.blasts = new GrenadeBlast(scene)
    this.marks = new ImpactMarks(scene, blocks)
    this.scuffs = new GroundMarks(scene, blocks)
    this.fragments.frustumCulled = false
    this.fragments.count = 0
    this.fragments.setColorAt(0, this.tmp)
    scene.add(this.fragments)
    this.field = new EnergyField(scene)
    this.sparks.frustumCulled = false
    this.sparks.count = 0
    this.sparks.setColorAt(0, this.tmp)
    scene.add(this.sparks, this.light)
    // Keep both shader variants in the pool from the first render.
    this.allocateFlash(this.plane, this.star)
    this.allocateFlash(this.plane, this.glow)
    this.allocateFlash(this.line, null)
  }
  private allocateFlash(geometry: T.BufferGeometry, map: T.Texture | null) {
    const mesh = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        fog: false,
      }),
    )
    mesh.visible = false
    mesh.material.forceSinglePass = true
    this.scene.add(mesh)
    const entry = { mesh, age: 0, life: 0, size: 0, alpha: 0, expand: 0 }
    this.pool.push(entry)
    return entry
  }
  private flash(
    g: T.BufferGeometry,
    at: T.Vector3,
    color: T.ColorRepresentation,
    life: number,
    size: number,
    alpha: number,
    expand = 0,
    map: T.Texture | null = null,
  ) {
    // Reuse a bounded pool, including when a whole room fires in one frame.
    let f = this.pool.find((f) => !f.mesh.visible && !!f.mesh.material.map === !!map)
    if (!f && this.pool.length < 100) f = this.allocateFlash(g, map)
    if (!f) f = this.pool.find((f) => !f.mesh.visible)
    f ??= this.pool[this.next++ % this.pool.length]
    Object.assign(f, { age: 0, life, size, alpha, expand })
    const m = f.mesh
    m.visible = true
    m.geometry = g
    m.position.copy(at)
    m.rotation.set(0, 0, 0)
    m.scale.set(size, size, 1)
    if (!!m.material.map !== !!map) m.material.needsUpdate = true
    m.material.map = map
    m.material.color.set(color)
    m.material.opacity = alpha
    return m
  }
  disturb?: (x: number, z: number, strength: number) => void
  ripple(at: Point, size = 0.18) {
    this.disturb?.(at.x, at.z, Math.min(1.6, size * 3))
    const ripple = this.flash(this.ring, vec(at), '#bfffff', 0.49, size, 0.79, 4.7)
    ripple.position.y = 0.045
    ripple.rotation.x = -Math.PI / 2
    ripple.scale.z = 0.1
  }
  wake(p: Point, v: Point, camera: T.Camera) {
    const speed = Math.hypot(v.x, v.z)
    if (speed < 3) return
    const pos = vec(p).project(camera)
    if (Math.abs(pos.z) > 1) return
    const visible =
      1 - T.MathUtils.smoothstep(Math.max(Math.abs(pos.x), Math.abs(pos.y)), 0.94, 1.15)
    if (!visible) return
    const yaw = Math.atan2(v.x, v.z)
    for (const side of [-1, 1]) {
      const x = p.x + ((side * v.z - v.x) * 1.1) / speed,
        z = p.z + ((-side * v.x - v.z) * 1.1) / speed
      const depth = T.MathUtils.smoothstep(this.waterMargin(x, z), 0, 2)
      if (!depth) continue
      const foam = this.flash(
        this.arc,
        new T.Vector3(x, 0.054, z),
        '#bcfbff',
        0.52,
        0.62 * depth,
        0.56 * depth * visible,
        2.4,
      )
      foam.rotation.set(-Math.PI / 2, yaw, side === 1 ? -0.82 : 2.08, 'YXZ')
    }
  }
  push(s: Shot) {
    this.queue.push(s)
  }
  projectiles(
    orbs: Orb[],
    pilots: Pilot[],
    camera: T.PerspectiveCamera,
    hand: T.Group,
    yaw: number,
    dt: number,
    left: T.Group,
  ) {
    const me = pilots[this.id]
    this.dual = me.dual
    for (const i of [0, 1]) {
      const offhand = i === 1
      const active = me.slots[offhand ? 1 - me.slot : me.slot].kind
      if ((offhand && !me.dual) || me.dead || me.ride >= 0 || !heatsUp(active)) {
        this.venting[i] = undefined
        continue
      }
      const cell = handCell(me, active, offhand)
      this.spool[i] = cell.charge
      const pan = offhand ? -0.46 : me.dual ? 0.46 : 0.18
      const ventHand = offhand ? left : hand
      if (cell.vent && this.venting[i] !== active) {
        sound('vent', 0.39, pan, active === 'aurora' ? 1.15 : active === 'meteor' ? 0.76 : 0.93)
        if (ventHand.visible) {
          const port = ventHand.localToWorld(emitters[active].clone().multiplyScalar(0.47))
          this.field.puff(port, 0xcbeafa, 0.18, 0.37)
        }
      } else if (this.venting[i] === active && !cell.vent) {
        sound('latch', 0.24, pan)
        tone(420, 0.11, 790, 0.03)
      }
      this.venting[i] = cell.vent ? active : undefined
    }
    for (const id of this.rebounds) if (!orbs.some((o) => o.id === id)) this.rebounds.delete(id)
    for (const o of orbs) {
      if (o.kind !== 'meteor' || o.attached !== -2 || this.rebounds.has(o.id)) continue
      this.rebounds.add(o.id)
      const mix = spatialMix(o.p.x - camera.position.x, o.p.z - camera.position.z, yaw, false)
      sound('rebound', o.owner === this.id ? 0.4 : mix.volume, mix.pan)
      this.flash(this.ring, vec(o.p), gear.meteor.color, 0.18, 0.16, 0.91, 4).quaternion.copy(
        camera.quaternion,
      )
    }
    this.field.update(orbs, me, camera, hand, dt, pilots)
  }
  private emit(s: Shot, camera: T.PerspectiveCamera, hand: T.Group, yaw: number) {
    const local = s.id === this.id,
      incoming = s.hit === this.id
    const detonation = s.kind === 'meteor' && s.extra && s.hit < 0
    const burst = s.kind === 'pop' || s.kind === 'jelly',
      slash = s.kind === 'melee' || s.kind === 'sword'
    const from = vec(s.start),
      to = vec(s.end)
    const color = s.mend
      ? '#5effa1'
      : s.mount === 'mech'
        ? s.kind === 'melee'
          ? '#51ffdb'
          : '#ffae36'
        : s.mount === 'skimmer'
          ? '#fc73ff'
          : s.mount === 'buggy'
            ? '#ffcd68'
            : s.kind === 'pop'
              ? '#ff8b38'
              : s.kind === 'jelly'
                ? '#b076ff'
                : s.kind === 'melee'
                  ? '#ffe9b2'
                  : gear[s.kind].color
    const mix = spatialMix(from.x - camera.position.x, from.z - camera.position.z, yaw, incoming)
    if (
      !local &&
      !incoming &&
      !s.extra &&
      !s.mount &&
      (s.kind === 'sniper' || s.kind === 'pulse' || s.kind === 'striker' || s.kind === 'pistol')
    ) {
      const path = to.clone().sub(from)
      const along = camera.position.clone().sub(from).dot(path) / Math.max(0.001, path.lengthSq())
      if (along > 0 && along < 1) {
        const pass = path.multiplyScalar(along).add(from).sub(camera.position)
        const miss = pass.length()
        if (miss < 2.8)
          sound(
            'flyby',
            0.49 * (1 - miss / 2.8),
            spatialMix(pass.x, pass.z, yaw, false).pan,
            s.kind === 'sniper' ? 0.83 : 1.13,
          )
      }
    }
    if (!s.extra) {
      const close = local && !burst
      const pan = s.offhand ? -0.47 : this.dual ? 0.47 : 0
      const volume = close
        ? this.dual
          ? 0.49
          : 0.6
        : burst
          ? Math.min(0.86, mix.volume * 2.7)
          : mix.volume
      const flame = s.kind === 'dragon'
      sound(
        s.charged ? 'discharge' : (s.mount ?? s.kind),
        flame ? volume * 0.65 : s.kind === 'aurora' ? volume * 0.76 : volume,
        close ? pan : mix.pan,
        close
          ? s.kind === 'aurora'
            ? 0.93 + 0.21 * this.spool[s.offhand ? 1 : 0]
            : s.offhand
              ? 0.956
              : 1
          : 0.92,
        0,
        !local && from.distanceToSquared(camera.position) > 22 ** 2,
      )
      if (s.mount === 'mech' && slash)
        sound('sword', volume * 0.88, close ? 0 : mix.pan, s.kind === 'sword' ? 0.7 : 0.86)
      if (close && !slash && !flame) sound('latch', 0.105, pan || -0.18, 1.3, 0.04)
      // Keep remote automatic volleys to one voice per pulse, even in a full room.
      if (!slash && !flame && (close || s.kind !== 'aurora') && volume > 0.13)
        sound(
          s.mount ?? s.kind,
          volume * (0.09 + 0.14 * this.shelter),
          close ? -(pan || 0.48) : -mix.pan,
          0.7 + 0.12 * this.shelter,
          0.13 - 0.094 * this.shelter,
          true,
        )
      if (close && (s.kind === 'sniper' || (s.kind === 'striker' && s.round === 3)))
        sound('bolt', 0.26, 0.33, 1.13, s.kind === 'sniper' ? cometEject : 0.034)
    }
    if (local && (s.hit >= 0 || s.chomp) && !incoming && (!s.extra || s.ko || s.crack)) {
      sound('hit', 0.38, 0, s.critical ? 1.42 : 1)
      if (s.ko) {
        tone(680, 0.24, 1040, 0.08)
        tone(1020, 0.38, 1560, 0.06)
      }
    }
    if (s.crack && (local || incoming)) {
      sound('crack', 0.56, 0, incoming ? 0.76 : 1.15)
      if (incoming) tone(226, 0.62, 64, 0.08, 'triangle')
    } else if (incoming && !s.extra) sound('shield', 0.44, mix.pan)
    if (burst && s.extra && !s.ko && !s.crack) return
    if (s.mount === 'mech' && !s.extra) {
      const angle = Math.atan2(from.x - to.x, from.z - to.z)
      if (s.kind === 'melee') return
      const radius = burst ? diveRadius : sweepRadius
      const life = burst ? 0.52 : 0.32
      for (let j = 0; j < 3; j++) {
        const wave = this.flash(
          this.ring,
          from,
          j === 1 ? '#feffdc' : color,
          life,
          radius * (0.41 - j * 0.045),
          0.92,
          1.8,
        )
        wave.rotation.set(
          -Math.PI / 2 + (burst ? 0 : 0.12 + j * 0.055),
          angle,
          Math.PI / 2 - 1.05,
          'YXZ',
        )
        wave.position.y += j * 0.24
        wave.scale.z = j === 1 ? 1.4 : 4
      }
      sound('pop', local ? 0.7 : mix.volume, mix.pan, burst ? 0.68 : 1)
      if (burst) {
        for (let i = 0; i < 24; i++) {
          const a = (i * Math.PI) / 12
          const at = from.clone().add(new T.Vector3(5 * Math.cos(a), 0, 5 * Math.sin(a)))
          const ray = this.flash(this.line, at, i % 2 ? color : '#62ffdc', 0.36, 0.28, 0.84, 0.35)
          ray.rotation.set(1.05, -a + Math.PI / 2, 0, 'YXZ')
          ray.scale.z = 3 + (i % 3) * 1.6
        }
      }
      return
    }
    const blossom = s.kind === 'bloom' && s.crystals === bloom.threshold
    if (detonation) {
      sound('meteorBurst', Math.min(0.64, mix.volume * 2.1), mix.pan)
      this.flash(this.plane, to, '#e3ffc7', 0.27, 4, 1, 1.6, this.star).quaternion.copy(
        camera.quaternion,
      )
      this.flash(this.ring, to, color, 0.31, 0.65, 1, 5.2).rotation.x = -Math.PI / 2
      this.field.puff(to, 0x9bd654, 3.6, 0.74)
    } else if (s.extra && (s.kind === 'aurora' || s.kind === 'dragon' || s.kind === 'meteor')) {
      if (!incoming && s.kind === 'aurora') {
        this.flash(this.plane, to, '#a7ebff', 0.15, 0.84, 0.94, 1, this.star).quaternion.copy(
          camera.quaternion,
        )
        this.field.puff(to, 0x72beff, 0.91, 0.27)
      } else if (!incoming && s.kind === 'dragon' && s.hit < 0) {
        this.field.puff(to, 0x403748, 1.19, 0.71)
        this.flash(this.plane, to, '#ff9836', 0.17, 1.07, 0.93, 1, this.glow).quaternion.copy(
          camera.quaternion,
        )
      }
    } else if (s.kind === 'flux' && s.extra) {
      const size = s.charged ? 2.36 : 0.72
      this.flash(this.plane, to, color, 0.19, size, 0.92, 1.6, this.star).quaternion.copy(
        camera.quaternion,
      )
      this.flash(this.ring, to, color, 0.24, size * 0.16, 0.89, 3.8).quaternion.copy(
        camera.quaternion,
      )
      sound('shield', local || incoming ? 0.31 : mix.volume, mix.pan, s.charged ? 0.62 : 1.6)
    } else if (s.kind === 'bloom' && s.extra) {
      if (blossom) {
        sound('blossom', local || incoming ? 0.83 : mix.volume, mix.pan)
        this.flash(this.plane, to, color, 0.32, 3.8, 1, 1.6, this.star).quaternion.copy(
          camera.quaternion,
        )
      } else {
        if (s.crystals && (local || incoming))
          sound('bloom', 0.23, mix.pan, 1.12 + s.crystals * 0.12)
        this.flash(this.plane, to, color, 0.14, 0.56, 0.9, 1.2, this.star).quaternion.copy(
          camera.quaternion,
        )
      }
    } else if (s.kind !== 'pop' && s.kind !== 'jelly' && s.kind !== 'melee' && s.kind !== 'sword') {
      const fp = local && hand.visible
      if (fp && !(s.extra && s.kind === 'arc')) hand.localToWorld(from.copy(emitters[s.kind]))
      const width = s.kind === 'sniper' ? 0.054 : s.kind === 'shotgun' ? 0.011 : 0.022
      if (!s.extra) {
        const muzzle = muzzleProfile(s.kind)
        if (s.kind === 'rocket' && fp) {
          const wave = this.flash(this.ring, from, '#ffe7a4', 0.145, 0.081, 0.44, 2.1)
          wave.quaternion.copy(camera.quaternion)
        }
        if (!fp || s.kind === 'dragon') {
          const size = fp ? 0.31 : 1.24 * muzzle.flare
          const flare = this.flash(
            this.plane,
            from,
            color,
            0.098 * muzzle.life,
            size,
            0.92,
            0.6,
            s.kind === 'dragon' ? this.glow : this.star,
          )
          flare.quaternion.copy(camera.quaternion)
          flare.rotateZ(Math.random() * 6)
          const core = this.flash(
            this.plane,
            from,
            s.kind === 'meteor' || s.kind === 'aurora' ? '#ccffff' : '#fffada',
            0.065,
            size * 0.54,
            1,
            0.6,
            this.glow,
          )
          core.quaternion.copy(camera.quaternion)
          if (!fp && muzzle.ring && this.decorated)
            this.flash(this.ring, from, '#fff3c9', 0.12, size * 0.11, 0.7, 3.4).quaternion.copy(
              camera.quaternion,
            )
        }
        // The view model draws its own flash. Only add drifting smoke at the port.
        if (muzzle.smoke && this.decorated)
          this.field.puff(from, 0xc9d1dc, muzzle.smoke * (fp ? viewSmoke : 1), fp ? 0.24 : 0.42)
        if (this.nightfall && this.decorated && this.light.intensity < 1) {
          // On dark maps every nearby shot throws its colour on walls and armour.
          // Keep it ahead of the muzzle, so the weapon itself never blows out.
          const heavy = s.kind === 'sniper' || s.kind === 'shotgun'
          this.light.distance = heavy ? 13 : 10
          this.light.position
            .copy(from)
            .addScaledVector(this.away.copy(to).sub(from).normalize(), 1.6)
          this.light.color.set(color)
          this.light.intensity = heavy ? 17 : 9
        } else if (fp && this.light.intensity < 0.2) {
          this.light.distance = 3
          this.light.position
            .copy(from)
            .addScaledVector(new T.Vector3(0, 0.16, 0.08).applyQuaternion(camera.quaternion), 1)
          this.light.color.set(color)
          this.light.intensity = s.kind === 'sniper' || s.kind === 'shotgun' ? 1.12 : 0.58
        }
      }
      if (
        s.kind === 'thorn' ||
        s.kind === 'rocket' ||
        s.kind === 'bloom' ||
        s.kind === 'flux' ||
        heatsUp(s.kind)
      )
        return
      const length = from.distanceTo(to)
      if (length > 0.1) {
        const mid = from.clone().lerp(to, 0.5)
        for (const outer of [true, false]) {
          const m = this.flash(
            this.line,
            mid,
            outer ? color : '#f4ffff',
            s.kind === 'sniper' ? (outer ? 0.57 : 0.21) : 0.085,
            width * (outer ? 1.9 : 0.42) * (fp ? 0.57 : 1),
            outer ? 0.27 : 0.84,
          )
          m.lookAt(to)
          m.scale.z = length
        }
      }
      if (s.hit === -1 && length > (s.kind === 'shotgun' ? 12.4 : 79)) return
    } else if (slash && s.mount !== 'mech') {
      if (!(local && hand.visible && s.kind === 'sword')) {
        const m = this.flash(this.arc, from, color, 0.21, 1.56, 0.84, 0.35)
        m.rotation.order = 'YXZ'
        m.rotation.set(-1.38, Math.atan2(from.x - to.x, from.z - to.z), 0.51)
        m.scale.z = 1.56
      }
      if (s.clash) {
        const point = from.clone().lerp(to, 0.5)
        point.y += 0.52
        this.flash(this.plane, point, '#daffff', 0.19, 0.73, 0.9, 1.6, this.star).quaternion.copy(
          camera.quaternion,
        )
        this.flash(this.ring, point, '#ae83ff', 0.27, 0.28, 0.83, 4.2).quaternion.copy(
          camera.quaternion,
        )
        sound('crack', local ? 0.57 : mix.volume, mix.pan, 1.29)
        return
      }
      if (s.hit < 0 && !s.chomp) return
      if (s.kind === 'melee') {
        sound('impact', local || incoming ? 0.51 : mix.volume, local ? 0 : mix.pan, 0.71)
        this.flash(this.ring, to, color, 0.14, 0.135, 0.86, 3.8).quaternion.copy(camera.quaternion)
      }
    }
    if (incoming) return
    if (s.ko && s.hit >= 0 && this.decorated) this.eliminate(to)
    const power = detonation
      ? 4.1
      : blossom
        ? 3.8
        : s.ko
          ? 2.15
          : s.crack
            ? 1.8
            : s.hit >= 0
              ? 1.1
              : 0.65
    const wet = to.y < 0.03 && this.waterMargin(to.x, to.z) > 0
    const blast = burst && !s.extra
    const explosion = blast || detonation || blossom
    const surface =
      this.decorated && !wet && s.hit < 0 && !s.chomp && !slash && (!s.extra || detonation)
        ? impactSurface(this.blocks, this.theme, to, explosion ? undefined : this.marks)
        : undefined
    const profile = surface && impactProfiles[surface.kind]
    const plasma = s.extra && (s.kind === 'flux' || s.kind === 'aurora' || s.kind === 'dragon')
    if (
      this.decorated &&
      (explosion || plasma) &&
      to.distanceToSquared(camera.position) < 38 ** 2
    ) {
      const intensity = blast && this.blasts.motion ? 44 : explosion ? 21 : s.charged ? 9 : 3.4
      if (intensity > this.light.intensity) {
        this.light.position.copy(to)
        this.light.position.y += 0.46
        this.light.distance = (explosion ? 7 : 3.5) * (this.nightfall ? 2 : 1)
        this.light.intensity = intensity
        this.light.color.set(color)
      }
    }
    if (blast) {
      const violet = s.kind === 'jelly'
      const detailed = this.decorated && this.blasts.motion
      this.blasts.emit(to, violet, detailed)
      if (surface?.ground) this.marks.burn(to)
      if (wet) this.ripple(to, 0.58)
      const glow = this.flash(this.plane, to, color, 0.19, 8, detailed ? 1 : 0.46, 1.3, this.glow)
      glow.quaternion.copy(camera.quaternion)
      this.shrapnel(to, violet, wet, !!surface?.ground, detailed)
      return
    }
    if (this.decorated && explosion) {
      const wave = this.flash(this.ring, to, wet ? '#ceffff' : color, 0.42, 0.53, 0.85, 7)
      wave.rotation.x = -Math.PI / 2
      wave.position.y += 0.13
      this.field.puff(to, wet ? 0xb5eaff : 0x493642, 3.8, 1.08)
      if (surface?.ground) this.marks.burn(to)
    } else if (profile?.dust) this.field.puff(to, profile.dust, profile.dustSize, 0.47)
    const tint: T.ColorRepresentation =
      s.kind === 'bloom' || s.kind === 'flux'
        ? color
        : wet
          ? 0xadfaff
          : s.ko
            ? 0xff9953
            : s.crack
              ? 0xffcf68
              : s.hit >= 0
                ? 0x62f4ff
                : (profile?.tint ?? color)
    if (s.hit < 0) to.lerp(from, Math.min(0.25, 0.12 / Math.max(0.01, from.distanceTo(to))))
    if (detonation || blossom || !s.extra || s.crack || s.ko) {
      if (local && !burst && !slash && s.hit < 0)
        sound(wet ? 'splash' : 'impact', wet ? 0.25 : 0.14, mix.pan, profile?.pitch ?? 0.88, 0.045)
      if (wet) this.ripple(to)
      const glow = this.flash(
        this.plane,
        to,
        tint,
        0.19,
        power * 1.6 * (profile?.glow ?? 1),
        0.88,
        1.3,
        this.glow,
      )
      glow.quaternion.copy(camera.quaternion)
      if (profile?.glint)
        this.flash(this.plane, to, 0xffffff, 0.09, power * 0.82, 0.95, 0.4, this.star)
      if (power >= 1.8) {
        const wave = this.flash(this.ring, to, tint, 0.32, power * 0.23, 0.89, 3.7)
        wave.quaternion.copy(camera.quaternion)
      }
      if (profile && surface?.ground && !explosion)
        this.scuffs.stamp(
          s.end,
          profile.mark,
          s.kind === 'sniper' ? 0.34 : s.kind === 'shotgun' ? 0.13 : 0.21,
        )
    }
    const count =
      !detonation && !blossom && s.extra && !s.crack && !s.ko
        ? 2
        : Math.ceil(10 * power * (profile?.count ?? 1))
    const deflect = s.hit >= 0 && !explosion ? this.away.copy(from).sub(to).normalize() : undefined
    for (let i = 0; i < count; i++) {
      // A low-discrepancy split keeps the spark share stable for small bursts.
      const fragment = !!profile && (i * golden) % 1 >= profile.sparks
      const p = this.particles.spawn(
        to,
        0.13 + Math.random() * 0.16 + power * 0.036,
        fragment ? 0.034 + Math.random() * 0.056 : 0.016 + Math.random() * 0.024,
        fragment,
      )
      if (!p) break
      const v = p.v.randomDirection().multiplyScalar(2 + Math.random() * 5 + power)
      if (profile) {
        v.multiplyScalar(profile.speed)
        v.x *= profile.spread
        v.z *= profile.spread
        v.y += profile.lift
      }
      if (deflect) {
        v.addScaledVector(deflect, 1.7 + power)
        v.y += 0.9
      }
      if (to.y < 0.3) v.y = Math.abs(v.y)
      if (wet) {
        v.x *= 0.46
        v.z *= 0.46
        v.y += 1
      }
      if (fragment && profile) {
        v.multiplyScalar(0.63)
        p.stretch = profile.stretch
        p.color.set(profile.chip)
      } else p.color.set(i % 3 ? tint : 0xffebbe)
    }
  }
  // Read the victim's spot from the delivered hit. Purely visual and never
  // fed back into scoring, so prediction cannot move an elimination.
  private eliminate(at: T.Vector3) {
    const motion = this.blasts.motion
    const floor = floorHeight(this.blocks, at.x, at.z)
    // Airborne and suspended-deck victims get a ring under the hit instead of on a distant floor.
    const grounded = at.y - floor > -0.3 && at.y - floor < 3
    const base = this.base.set(at.x, grounded ? floor : at.y - 0.9, at.z)
    const ring = this.flash(this.ring, base, 0xffb56b, 0.55, 0.42, 0.9, motion ? 5.5 : 0.6)
    ring.rotation.x = -Math.PI / 2
    ring.position.y += 0.06
    ring.scale.z = 3
    const pillar = this.flash(this.line, base, 0xffe0b0, 0.42, 0.12, 0.78, motion ? 0.8 : 0)
    pillar.position.y += 1.5
    pillar.lookAt(base.x, base.y + 10, base.z)
    pillar.scale.z = 3
    const count = motion ? 22 : 8
    for (let i = 0; i < count; i++) {
      const p = this.particles.spawn(
        at,
        0.42 + Math.random() * 0.3,
        0.026 + Math.random() * 0.02,
        false,
      )
      if (!p) return
      p.v.randomDirection().multiplyScalar(4 + Math.random() * 5)
      p.v.y = Math.abs(p.v.y) + 3
      p.drag = true
      p.color.setHex(i % 3 ? 0xff9953 : 0xfff0c8).multiplyScalar(3)
    }
  }
  private shrapnel(
    at: T.Vector3,
    violet: boolean,
    wet: boolean,
    ground: boolean,
    detailed: boolean,
  ) {
    const count = detailed ? 76 : 24
    const hot = violet ? 0xcfffff : 0xffe994
    const cool = violet ? 0xaa5aff : 0xff7127
    for (let i = 0; i < count; i++) {
      const fragment = !wet && i % 7 === 0
      const p = this.particles.spawn(
        at,
        0.33 + Math.random() * 0.37,
        fragment ? 0.05 + Math.random() * 0.07 : 0.028 + Math.random() * 0.026,
        fragment,
      )
      if (!p) return
      const v = p.v.randomDirection().multiplyScalar(9 + Math.random() * 14)
      if (at.y < 0.3 || ground || wet) v.y = Math.abs(v.y)
      v.y += i % 4 === 1 ? 10 : 3
      if (wet) {
        v.x *= 0.4
        v.z *= 0.4
      }
      if (fragment) v.multiplyScalar(0.48)
      if (fragment) p.color.setHex(0x604c4a)
      else p.color.setHex(wet ? 0xc1faff : i % 3 ? cool : hot).multiplyScalar(5.2)
      p.drag = !fragment
    }
  }
  ceilingLight(eye: T.Vector3) {
    if (this.nightfall || this.shelter < 0.05 || !this.decorated || this.light.intensity > 0.045)
      return
    // Reuse the flash light so there is no extra light pass in a corridor.
    this.light.color.set(0x9beaff)
    this.light.position.set(eye.x, eye.y + 1.65, eye.z)
    this.light.distance = 5
    this.light.intensity = this.shelter * 1.9
    this.ceiling = true
  }
  private readonly nightfall: boolean
  private ceiling = false
  // Reuse the flash light so cooling a weapon does not add a scene-wide light pass.
  illuminate(hand: T.Group, glow: { position: T.Vector3; color: T.Color; intensity: number }) {
    if (glow.intensity <= this.light.intensity) return
    this.light.position.copy(glow.position).applyMatrix4(hand.matrixWorld)
    this.light.intensity = glow.intensity
    this.light.color.copy(glow.color)
    this.light.distance = 0.68
  }
  update(dt: number, camera: T.PerspectiveCamera, hand: T.Group, yaw: number, left: T.Group) {
    this.marks.advance(dt)
    this.scuffs.advance(dt)
    if (this.ceiling) {
      this.light.intensity = 0
      this.ceiling = false
    }
    this.light.intensity *= Math.exp(-dt * (this.light.distance > 3 ? 15 : 38))
    for (const f of this.pool) {
      if (!f.mesh.visible) continue
      f.age += dt
      const age = Math.min(1, f.age / f.life)
      f.mesh.visible = age < 1
      f.mesh.material.opacity = f.alpha * (1 - age) ** 1.5
      f.mesh.scale.x = f.mesh.scale.y = f.size * (1 + age * f.expand)
      if (f.mesh.geometry === this.plane) f.mesh.lookAt(camera.position)
    }
    this.particles.advance(dt, 16, Math.exp(-dt * 4.5))
    for (const s of this.queue) this.emit(s, camera, s.offhand ? left : hand, yaw)
    this.queue.length = 0
    this.blasts.update(dt)
    this.sparks.count = this.fragments.count = 0
    const sparks = this.particles.items
    for (let i = 0; i < this.particles.count; i++) {
      const p = sparks[i]
      const a = 1 - p.age / p.life,
        m = this.pivot
      m.position.copy(p.p)
      m.lookAt(p.p.x + p.v.x, p.p.y + p.v.y, p.p.z + p.v.z)
      m.scale.set(p.size * a, p.size * a, p.size * (2 + p.v.length() * 0.54) * a)
      if (p.fragment) {
        m.rotation.set(p.age * 13, p.age * 18, p.v.x)
        m.scale.set(p.size, p.size * 0.63, p.size * 1.35 * p.stretch).multiplyScalar(Math.sqrt(a))
      }
      m.updateMatrix()
      const batch = p.fragment ? this.fragments : this.sparks
      batch.setMatrixAt(batch.count, m.matrix)
      batch.setColorAt(batch.count++, this.tmp.copy(p.color).multiplyScalar(p.fragment ? 0.62 : a))
    }
    for (const batch of [this.sparks, this.fragments])
      if (batch.count) {
        batch.instanceMatrix.needsUpdate = true
        if (batch.instanceColor) batch.instanceColor.needsUpdate = true
      }
  }
  dispose() {
    this.glow.dispose()
    this.star.dispose()
    this.marks.dispose()
    this.scuffs.dispose()
    this.particles.clear()
    for (const batch of [this.sparks, this.fragments]) {
      this.scene.remove(batch)
      batch.geometry.dispose()
      batch.material.dispose()
      batch.dispose()
    }
    this.blasts.dispose()
    for (const g of [this.plane, this.line, this.ring, this.arc]) g.dispose()
    for (const f of this.pool) {
      this.scene.remove(f.mesh)
      f.mesh.material.dispose()
    }
  }
}
