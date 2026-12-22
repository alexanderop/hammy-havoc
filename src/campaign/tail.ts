import * as T from 'three'
import type { Build } from './anatomy'

const substep = 1 / 120
const aimed = new T.Vector3()
const last = new T.Vector3()
const bent = new T.Vector3()
const back = new T.Vector3(0, 0, 1)
const sideways = new T.Vector3(1, 0, 0)

// A chain of weights dragged behind the hips. Each link leans toward its rest
// direction but keeps its own momentum, so the tail trails turns and whips after a dive.
export class Tail {
  private points: T.Vector3[]
  private previous: T.Vector3[]
  private lengths: number[]
  constructor(
    private links: T.Group[],
    plan: NonNullable<Build['tail']>,
  ) {
    this.lengths = links.map((_, i) => plan.length * plan.taper ** i)
    this.points = Array.from({ length: links.length + 1 }, () => new T.Vector3())
    this.previous = this.points.map((p) => p.clone())
  }

  private rest(i: number, yaw: number, droop: number, sway: number) {
    // The curl builds along the chain, first down, then back up at the tip.
    const pitch = droop * Math.cos(i * 0.72) - i * 0.03
    return bent
      .copy(back)
      .applyAxisAngle(sideways, pitch)
      .applyAxisAngle(T.Object3D.DEFAULT_UP, -yaw + sway * (0.35 + i * 0.3))
  }

  reset(root: T.Vector3, yaw: number, droop: number) {
    this.points[0].copy(root)
    for (const [i, length] of this.lengths.entries())
      this.points[i + 1].copy(this.points[i]).addScaledVector(this.rest(i, yaw, droop, 0), length)
    for (const [i, p] of this.points.entries()) this.previous[i].copy(p)
  }

  /** `root` and `floor` are in world space. */
  update(root: T.Vector3, yaw: number, droop: number, sway: number, floor: number, dt: number) {
    if (this.points[0].distanceTo(root) > 2) this.reset(root, yaw, droop)
    const travel = aimed.subVectors(root, this.points[0]).clone()
    const steps = Math.max(1, Math.ceil(dt / substep))
    const step = dt / steps
    for (let n = 0; n < steps && dt > 0; n++) {
      this.points[0].addScaledVector(travel, 1 / steps)
      for (const [i, length] of this.lengths.entries()) {
        const p = this.points[i + 1]
        aimed.copy(this.points[i]).addScaledVector(this.rest(i, yaw, droop, sway), length)
        last.copy(p)
        const keep = Math.exp(-step * 14)
        p.x += (p.x - this.previous[i + 1].x) * keep
        p.y += (p.y - this.previous[i + 1].y) * keep
        p.z += (p.z - this.previous[i + 1].z) * keep
        // Stiff at the root and loose at the tip.
        p.lerp(aimed, 1 - Math.exp(-step * (18 - i * 1.7)))
        p.y = Math.max(floor + 0.09, p.y)
        p.sub(this.points[i]).setLength(length).add(this.points[i])
        this.previous[i + 1].copy(last)
      }
    }
    if (!dt) this.points[0].copy(root)
  }

  /** Lay the meshes along the chain, in the space of their shared parent. */
  pose(parent: T.Object3D) {
    parent.updateWorldMatrix(true, false)
    for (const [i, link] of this.links.entries()) {
      link.position.copy(parent.worldToLocal(last.copy(this.points[i])))
      parent
        .worldToLocal(aimed.copy(this.points[i + 1]))
        .sub(link.position)
        .normalize()
      link.quaternion.setFromUnitVectors(back, aimed)
    }
  }
}
