import { mapLook } from './mapLook'
import * as T from 'three'
import { sound } from './audio'
import { spatialMix } from './soundscape'
import { coverModel, finishes } from './coverModel'
import type { Effects } from './effects'
import type { Layout } from './maps/compiler'
import type { Cover } from './maps/cover'

// Fragments are cosmetic. Recycle the oldest slots even during a chain reaction.
const capacity = 96
class Fragments {
  private mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshPhongMaterial(), capacity)
  private pose = new T.Object3D()
  private active = false
  private next = 0
  private pieces = Array.from({ length: capacity }, () => ({
    p: new T.Vector3(),
    v: new T.Vector3(),
    size: new T.Vector3(),
    color: new T.Color(),
    floor: 0,
    life: 0,
  }))
  constructor(scene: T.Scene) {
    this.mesh.count = 0
    this.mesh.setColorAt(0, new T.Color())
    this.mesh.frustumCulled = false
    scene.add(this.mesh)
  }
  scatter({ block: b, material, rubble }: Cover, water: boolean) {
    this.active = true
    const splinter = material === 'wood' || material === 'glass'
    for (let i = 0; i < 24; i++) {
      const piece = this.pieces[this.next]
      this.next = (this.next + 1) % capacity
      const a = i * 2.4,
        speed = 1 + Math.random() * 4
      piece.floor = rubble?.h ?? 0
      piece.p.set(
        b.x + Math.cos(a) * b.w * 0.44,
        piece.floor + (b.h - piece.floor) * Math.random(),
        b.z + Math.sin(a) * b.d * 0.44,
      )
      piece.v.set(Math.cos(a) * speed, (water ? 9 : 5) * Math.random(), Math.sin(a) * speed)
      const size = 0.12 + Math.random() * (rubble ? 0.52 : 0.22)
      piece.size.set(size * (splinter ? 1.8 : 1), size * (splinter ? 0.23 : 0.8), size * 0.55)
      piece.color.set(water ? '#a0f8ff' : finishes[material][i % 3])
      piece.life = 1.1 + Math.random() * 0.42
    }
  }
  advance(dt: number) {
    if (!this.active) return
    const mesh = this.mesh
    mesh.count = 0
    for (const piece of this.pieces) {
      if (piece.life <= 0) continue
      piece.life = Math.max(0, piece.life - dt)
      const { p, v, life, size, color, floor } = piece
      v.y -= dt * 21
      p.addScaledVector(v, dt)
      if (p.y < floor) {
        p.y = floor
        v.y *= -0.28
        v.x *= 0.6
        v.z *= 0.6
      }
      this.pose.position.copy(p)
      this.pose.rotation.set(life * 7, v.x, life * v.z * 3)
      this.pose.scale.copy(size).multiplyScalar(Math.min(1, life * 3))
      this.pose.updateMatrix()
      mesh.setMatrixAt(mesh.count, this.pose.matrix)
      mesh.setColorAt(mesh.count++, color)
    }
    this.active = mesh.count > 0
    if (this.active) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  }
}

export function destructionView(scene: T.Scene, layout: Layout, effects: Effects) {
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const models = layout.cover.map((piece) => coverModel(scene, piece))
  const previous = layout.cover.map(() => -1)
  const at = new T.Vector3()
  let fragments: Fragments | undefined
  function sync(hp: readonly number[], camera?: T.Camera, yaw = 0) {
    for (let i = 0; i < hp.length; i++) {
      const old = previous[i]
      if (hp[i] === old) continue
      models[i](hp[i])
      previous[i] = hp[i]
      if (!camera || old <= 0 || hp[i] > old) continue
      const piece = layout.cover[i]
      const { block: b, material } = piece
      const wet = material === 'conduit' && !!mapLook(layout.definition).splashes
      const mix = spatialMix(b.x - camera.position.x, b.z - camera.position.z, yaw, false)
      if (hp[i] === 0) {
        sound(
          wet
            ? 'splash'
            : material === 'glass'
              ? 'crack'
              : material === 'conduit'
                ? 'vent'
                : 'impact',
          mix.volume * 1.65,
          mix.pan,
          material === 'glass' ? 1.54 : material === 'wood' ? 0.97 : 0.6,
        )
        sound(material === 'masonry' ? 'pop' : 'crack', mix.volume, mix.pan, 0.72, 0.08)
        if (motion && effects.decorated && mix.volume > 0.019) {
          fragments ??= new Fragments(scene)
          fragments.scatter(piece, wet)
          for (let j = -1; j < 2; j++) {
            at.set(b.x + j * b.w * 0.32, b.h * 0.24, b.z + j * b.d * 0.32)
            effects.dust(
              at,
              wet
                ? 0x9feafa
                : material === 'wood'
                  ? 0xc79150
                  : material === 'reactor'
                    ? 0x55212a
                    : 0x918583,
              Math.min(3.2, b.h),
            )
          }
        }
      } else if (hp[i] <= 35 && old > 35) {
        sound(material === 'reactor' ? 'vent' : 'crack', mix.volume, mix.pan, 1.22)
      }
    }
  }
  return {
    sync,
    advance(dt: number) {
      fragments?.advance(dt)
    },
  }
}
