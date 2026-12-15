import { alienStats } from './campaign'
import * as T from 'three'
import { inlet } from './cove'
import { paint, texture } from './surface'
import { bloom, gear, type Weapon } from './equipment'
import { sound, tone } from './audio'
import { spatialMix } from './soundscape'
import type { Shot, Point } from './arena'

const vec = (p: Point) => new T.Vector3(p.x, p.y, p.z)
const tip: Record<Weapon, number> = {
  rocket: 1.76,
  flux: 0.74,
  bloom: 1.25,
  pulse: 1.42,
  pistol: 0.72,
  shotgun: 1.47,
  sniper: 2.04,
  sword: 0,
}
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

type Particle = {
  p: T.Vector3
  v: T.Vector3
  age: number
  life: number
  size: number
  color: T.Color
}
const limit = 320
export class Effects {
  private glow = flare(false)
  private star = flare(true)
  private plane = new T.PlaneGeometry()
  private line = new T.CylinderGeometry(0.13, 1, 1, 6).rotateX(Math.PI / 2)
  private ring = new T.TorusGeometry(1, 0.018, 5, 48)
  private arc = new T.TorusGeometry(1, 0.052, 6, 36, 2.1)
  private particles: Particle[] = []
  private sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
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
  private next = 0
  private tmp = new T.Color()
  constructor(
    private scene: T.Scene,
    private id: number,
    private coveRadius: number,
  ) {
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
    color: string,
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
  // The carrier projects each new squad down onto the active lane.
  // Use the shared flash pool so a full wave doesn't create new lights.
  arrival(feet: Point, color: string, heavy: boolean) {
    const scale = heavy ? 1.7 : 1
    const base = vec(feet)
    const line = this.flash(
      this.line,
      base.clone().add(new T.Vector3(0, 8, 0)),
      color,
      0.48,
      0.35 * scale,
      0.52,
      1.3,
    )
    line.rotation.x = -Math.PI * 0.5
    line.scale.z = 16
    for (const y of [0.14, 1.25]) {
      const ring = this.flash(
        this.ring,
        base.clone().add(new T.Vector3(0, y * scale, 0)),
        color,
        0.64,
        0.44 * scale,
        0.95,
        3,
      )
      ring.rotation.x = Math.PI * 0.5
      ring.scale.z = 0.75
    }
    this.flash(
      this.plane,
      base.clone().add(new T.Vector3(0, 1.1 * scale, 0)),
      color,
      0.48,
      4.7 * scale,
      0.9,
      1,
      this.glow,
    )
  }
  push(s: Shot) {
    this.queue.push(s)
  }
  private emit(s: Shot, camera: T.PerspectiveCamera, hand: T.Group, yaw: number) {
    const local = s.id === this.id,
      incoming = s.hit === this.id
    const burst = s.kind === 'pop' || s.kind === 'jelly',
      slash = s.kind === 'melee' || s.kind === 'sword'
    const from = vec(s.start),
      to = vec(s.end)
    if (s.arc || s.strike) {
      const hue = s.arc ? '#9cfbff' : '#ff6238'
      const segments = s.arc ? 8 : 1
      let a = from
      for (let j = 1; j <= segments; j++) {
        const b = from.clone().lerp(to, j / segments)
        if (j < segments) b.addScaledVector(new T.Vector3().randomDirection(), 0.24)
        for (const outer of [true, false]) {
          const beam = this.flash(
            this.line,
            a.clone().lerp(b, 0.5),
            outer ? hue : '#fffee5',
            outer ? 0.28 : 0.17,
            (outer ? 0.14 : 0.046) * (s.arc ? 1 : 12),
            outer ? 0.46 : 1,
          )
          beam.lookAt(b)
          beam.scale.z = a.distanceTo(b)
        }
        a = b
      }
      this.flash(this.plane, to, hue, 0.34, s.arc ? 2.3 : 9, 0.95, 1.65, this.star).quaternion.copy(
        camera.quaternion,
      )
      this.flash(this.ring, to, hue, 0.37, s.arc ? 0.54 : 1.75, 1, 2.4).rotation.x = Math.PI / 2
      if (s.arc) sound('crack', 0.28, 0, 1.47)
    }
    if (s.plasma) {
      const hue = alienStats[s.plasma].color
      const mix = spatialMix(to.x - camera.position.x, to.z - camera.position.z, yaw, incoming)
      if (incoming) {
        sound(s.crack ? 'crack' : 'shield', 0.44, mix.pan)
        if (s.crack) tone(224, 0.6, 67, 0.08, 'triangle')
      } else {
        sound('impact', mix.volume * 0.72, mix.pan, 1.22)
        this.flash(this.plane, to, hue, 0.21, 1.36, 0.98, 2.2, this.star).quaternion.copy(
          camera.quaternion,
        )
        this.flash(this.ring, to, hue, 0.22, 0.19, 0.85, 4).quaternion.copy(camera.quaternion)
      }
      return
    }
    const color =
      s.mount === 'skimmer'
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
    if (!s.extra) {
      const close = local && !burst
      const volume = close ? 0.6 : burst ? Math.min(0.86, mix.volume * 2.7) : mix.volume
      sound(
        s.charged ? 'discharge' : (s.mount ?? s.kind),
        volume,
        close ? 0 : mix.pan,
        close ? 1 : 0.92,
      )
      if (close && !slash) sound('latch', 0.105, -0.18, 1.3, 0.04)
      if (!slash && volume > 0.13)
        sound(s.mount ?? s.kind, volume * 0.11, close ? -0.48 : -mix.pan, 0.69, 0.095)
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
    const blossom = s.kind === 'bloom' && s.crystals === bloom.threshold
    if (s.kind === 'flux' && s.extra) {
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
      if (fp) hand.localToWorld(from.set(0, s.kind === 'rocket' ? 0.276 : 0.086, -tip[s.kind]))
      const width = s.kind === 'sniper' ? 0.054 : s.kind === 'shotgun' ? 0.011 : 0.022
      if (!s.extra) {
        const size = fp ? (s.kind === 'shotgun' ? 0.48 : s.kind === 'rocket' ? 0.425 : 0.31) : 1.24
        if (s.kind === 'rocket' && fp) {
          const wave = this.flash(this.ring, from, '#ffe7a4', 0.145, 0.081, 0.44, 2.1)
          wave.quaternion.copy(camera.quaternion)
        }
        const flare = this.flash(this.plane, from, color, 0.098, size, 0.92, 0.6, this.star)
        flare.quaternion.copy(camera.quaternion)
        flare.rotateZ(Math.random() * 6)
        const core = this.flash(this.plane, from, '#fffada', 0.065, size * 0.54, 1, 0.6, this.glow)
        core.quaternion.copy(camera.quaternion)
        if (fp) {
          this.light.position
            .copy(from)
            .addScaledVector(new T.Vector3(0, 0.16, 0.08).applyQuaternion(camera.quaternion), 1)
          this.light.color.set(color)
          this.light.intensity = 0.145
        }
      }
      if (s.kind === 'rocket' || s.kind === 'bloom' || s.kind === 'flux') return
      const length = from.distanceTo(to)
      if (length > 0.1) {
        const mid = from.clone().lerp(to, 0.5)
        for (const outer of [true, false]) {
          const m = this.flash(
            this.line,
            mid,
            outer ? color : '#f4ffff',
            s.kind === 'sniper' ? 0.16 : 0.085,
            width * (outer ? 1.9 : 0.42) * (fp ? 0.57 : 1),
            outer ? 0.27 : 0.84,
          )
          m.lookAt(to)
          m.scale.z = length
        }
      }
      if (s.hit === -1 && length > (s.kind === 'shotgun' ? 12.4 : 79)) return
    } else if (slash) {
      const m = this.flash(this.arc, from, color, 0.21, 1.56, 0.84, 0.35)
      m.rotation.order = 'YXZ'
      m.rotation.set(-1.38, Math.atan2(from.x - to.x, from.z - to.z), 0.51)
      m.scale.z = 1.56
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
    const power = blossom
      ? 3.8
      : burst && !s.extra
        ? 5
        : s.ko
          ? 2.15
          : s.crack
            ? 1.8
            : s.hit >= 0
              ? 1.1
              : 0.65
    const wet = this.coveRadius > 0 && to.y < 0.03 && inlet(to.x, to.z, this.coveRadius) > 0
    const tint =
      s.kind === 'bloom' || s.kind === 'flux'
        ? color
        : wet
          ? '#adfaff'
          : s.ko
            ? '#ff9953'
            : s.crack
              ? '#ffcf68'
              : s.hit >= 0
                ? '#62f4ff'
                : color
    to.lerp(from, Math.min(0.25, 0.12 / Math.max(0.01, from.distanceTo(to))))
    if (blossom || !s.extra || s.crack || s.ko) {
      if (local && !burst && !slash && s.hit < 0)
        sound(wet ? 'splash' : 'impact', wet ? 0.25 : 0.14, mix.pan, 0.88, 0.045)
      if (wet) {
        const ripple = this.flash(this.ring, to, '#bfffff', 0.49, 0.18, 0.79, 4.7)
        ripple.position.y = 0.045
        ripple.rotation.x = -Math.PI / 2
        ripple.scale.z = 0.1
      }
      const glow = this.flash(this.plane, to, tint, 0.19, power * 1.6, 0.88, 1.3, this.glow)
      glow.quaternion.copy(camera.quaternion)
      if (power >= 1.8) {
        const wave = this.flash(this.ring, to, tint, 0.32, power * 0.23, 0.89, 3.7)
        wave.quaternion.copy(camera.quaternion)
      }
    }
    const count = !blossom && s.extra && !s.crack && !s.ko ? 2 : Math.ceil(10 * power)
    for (let i = 0; i < count && this.particles.length < limit; i++) {
      const v = new T.Vector3().randomDirection().multiplyScalar(2 + Math.random() * 5 + power)
      if (to.y < 0.3) v.y = Math.abs(v.y)
      if (wet) {
        v.x *= 0.46
        v.z *= 0.46
        v.y += 1
      }
      this.particles.push({
        p: to.clone(),
        v,
        life: 0.13 + Math.random() * 0.16 + power * 0.036,
        age: 0,
        size: 0.016 + Math.random() * 0.024,
        color: new T.Color(i % 3 ? tint : '#ffebbe'),
      })
    }
  }
  update(dt: number, camera: T.PerspectiveCamera, hand: T.Group, yaw: number) {
    this.light.intensity *= Math.exp(-dt * 38)
    for (const f of this.pool) {
      if (!f.mesh.visible) continue
      f.age += dt
      const age = Math.min(1, f.age / f.life)
      f.mesh.visible = age < 1
      f.mesh.material.opacity = f.alpha * (1 - age) ** 1.5
      f.mesh.scale.x = f.mesh.scale.y = f.size * (1 + age * f.expand)
      if (f.mesh.geometry === this.plane) f.mesh.lookAt(camera.position)
    }
    for (const p of this.particles) {
      p.age += dt
      p.v.y -= dt * 16
      p.p.addScaledVector(p.v, dt)
    }
    this.particles = this.particles.filter((p) => p.age < p.life && p.p.y > -0.08)
    for (const s of this.queue) this.emit(s, camera, hand, yaw)
    this.queue.length = 0
    this.sparks.count = this.particles.length
    this.particles.forEach((p, i) => {
      const a = 1 - p.age / p.life,
        m = this.pivot
      m.position.copy(p.p)
      m.lookAt(p.p.x + p.v.x, p.p.y + p.v.y, p.p.z + p.v.z)
      m.scale.set(p.size * a, p.size * a, p.size * (2 + p.v.length() * 0.54) * a)
      m.updateMatrix()
      this.sparks.setMatrixAt(i, m.matrix)
      this.sparks.setColorAt(i, this.tmp.copy(p.color).multiplyScalar(a))
    })
    this.sparks.instanceMatrix.needsUpdate = true
    if (this.sparks.instanceColor) this.sparks.instanceColor.needsUpdate = true
  }
  dispose() {
    this.glow.dispose()
    this.star.dispose()
    this.sparks.dispose()
    for (const g of [this.plane, this.line, this.ring, this.arc]) g.dispose()
    for (const f of this.pool) {
      this.scene.remove(f.mesh)
      f.mesh.material.dispose()
    }
  }
}
