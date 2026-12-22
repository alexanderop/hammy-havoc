import * as T from 'three'
import { aim, type Pilot } from '../arena'
import { halfView } from './alien'
import type { Rig } from './alienRig'

const limit = 12_000
const at = new T.Vector3()
const dot = new T.Color('#ffe261')
const line = new T.Color('#6ff7ff')
const planted = new T.Color('#7dff6b')
const lifted = new T.Color('#ff6d5a')

const world = (node: T.Object3D) => node.getWorldPosition(new T.Vector3())

/** Joints, bones and footprints drawn through the skin, straight from the live rig. */
export class DebugLines {
  private positions = new Float32Array(limit * 3)
  private colors = new Float32Array(limit * 3)
  private count = 0
  private prints: { at: T.Vector3; age: number }[] = []
  readonly lines: T.LineSegments<T.BufferGeometry, T.LineBasicMaterial>
  constructor(scene: T.Scene) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new T.BufferAttribute(this.colors, 3))
    this.lines = new T.LineSegments(
      geometry,
      new T.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true }),
    )
    this.lines.frustumCulled = false
    this.lines.renderOrder = 20
    scene.add(this.lines)
  }

  clear() {
    this.count = 0
  }

  private put(p: T.Vector3, color: T.Color) {
    if (this.count >= limit) return
    p.toArray(this.positions, this.count * 3)
    color.toArray(this.colors, this.count * 3)
    this.count++
  }

  segment(a: T.Vector3, b: T.Vector3, color = line) {
    this.put(a, color)
    this.put(b, color)
  }

  cross(p: T.Vector3, size: number, color = dot) {
    for (const axis of ['x', 'y', 'z'] as const)
      for (const side of [-1, 1]) {
        at.copy(p)
        at[axis] += side * size
        this.put(at, color)
      }
  }

  ring(p: T.Vector3, radius: number, color: T.Color, sides = 20) {
    for (let i = 0; i < sides; i++)
      for (const n of [i, i + 1]) {
        const a = (n / sides) * 2 * Math.PI
        this.put(at.set(p.x + Math.cos(a) * radius, p.y + 0.03, p.z + Math.sin(a) * radius), color)
      }
  }

  track(p: T.Vector3) {
    this.prints.push({ at: p.clone(), age: 0 })
    if (this.prints.length > 60) this.prints.shift()
  }

  /** Vision wedge, current destination and last known position of the player. */
  plan({ p, yaw, alien, dead }: Pilot) {
    if (!alien || dead) return
    const from = new T.Vector3(p.x, p.y + 0.12, p.z)
    const color = alien.gaze ? lifted : planted
    let last = from
    for (let i = -4; i <= 4; i++) {
      const way = aim(yaw + (i / 4) * halfView, 0)
      const to = from.clone().addScaledVector(new T.Vector3(way.x, 0, way.z), 5)
      this.segment(last, to, color)
      last = to
    }
    this.segment(last, from, color)
    if (alien.goal) {
      const goal = new T.Vector3(alien.goal.x, alien.goal.y + 0.12, alien.goal.z)
      this.segment(from, goal, line)
      this.ring(goal, 0.45, line)
    }
    if (alien.gaze)
      this.cross(new T.Vector3(alien.gaze.x, alien.gaze.y + 1, alien.gaze.z), 0.4, lifted)
  }

  rig(rig: Rig) {
    rig.group.updateWorldMatrix(true, true)
    const hips = world(rig.hips),
      head = world(rig.head)
    this.segment(hips, rig.neck ? world(rig.neck) : head)
    if (rig.neck) this.segment(world(rig.neck), head)
    this.cross(hips, 0.07)
    this.cross(head, 0.07)
    for (const { first, second } of rig.arms) {
      this.segment(world(first), world(second))
      this.cross(world(second), 0.04)
    }
    for (const { first, second, hock, foot } of rig.legs) {
      const chain = [first, second, ...(hock ? [hock] : []), foot].map((node) => world(node))
      for (let i = 1; i < chain.length; i++) {
        this.segment(chain[i - 1], chain[i])
        this.cross(chain[i], 0.045)
      }
    }
    for (const foot of rig.feet.feet) this.ring(foot.at, 0.2, foot.air ? lifted : planted)
  }

  finish(dt: number) {
    for (const print of this.prints) {
      print.age += dt
      this.ring(print.at, 0.1, dot, 8)
    }
    this.prints = this.prints.filter((print) => print.age < 5)
    const { position, color } = this.lines.geometry.attributes
    position.needsUpdate = color.needsUpdate = true
    this.lines.geometry.setDrawRange(0, this.count)
  }
}
