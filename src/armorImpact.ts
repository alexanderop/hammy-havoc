import * as T from 'three'
import type { Shot } from './arena'
import { rangerFit } from './rangerFit'

// Cache only per-rig materials, including both detail levels. A hit can arrive
// before the suit finishes loading, so recollect on the next impact.
export class ArmorImpact {
  private plates = new Map<T.Color, T.Color>()
  private time = 0
  private color = new T.Color()
  private strike = new T.Vector3()
  private height = 0
  private shield = false
  hit(body: T.Group, proxy: T.Object3D | undefined, origin: T.Vector3, shot: Shot) {
    this.strike.copy(shot.end).sub(shot.start).normalize()
    this.height = shot.end.y - origin.y
    this.shield = !!shot.crack
    this.color.set(shot.crack ? 0xffb136 : shot.critical ? 0xff8445 : 0x46d5ff)
    this.time = shot.crack ? 0.42 : 0.24
    const visit = (object: T.Object3D) => {
      if (!(object instanceof T.Mesh)) return
      const mat: unknown = object.material
      if (
        (mat instanceof T.MeshStandardMaterial || mat instanceof T.MeshPhongMaterial) &&
        !this.plates.has(mat.emissive)
      )
        this.plates.set(mat.emissive, mat.emissive.clone())
    }
    body.traverse(visit)
    proxy?.traverse(visit)
  }
  draw(body: T.Group, head: T.Group, yaw: number, dt: number) {
    if (this.time <= 0) return
    this.time = Math.max(0, this.time - dt)
    const phase = this.time / (this.shield ? 0.42 : 0.24)
    const power = phase * (this.shield ? 0.94 + 0.33 * Math.sin(phase * 28) : 0.53)
    for (const [emission, base] of this.plates)
      emission.copy(this.color).multiplyScalar(power).add(base)
    if (!this.time) this.plates.clear()
    const kick = Math.sin(Math.PI * phase) * phase
    const side = this.strike.x * Math.cos(yaw) + this.strike.z * Math.sin(yaw)
    const forward = this.strike.z * Math.cos(yaw) - this.strike.x * Math.sin(yaw)
    if (this.height > rangerFit.collar) {
      head.rotation.x += forward * kick * 0.46
      head.rotation.z -= side * kick * 0.53
    } else if (this.height > 1.8) {
      body.rotation.x += forward * kick * 0.26
      body.rotation.y += side * kick * 0.38
      body.rotation.z -= side * kick * 0.24
    } else body.rotation.x += forward * kick * 0.21
  }
}
