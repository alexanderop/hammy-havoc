import * as T from 'three'
import { around } from './spatial'
import { floorHeight, type Terrain } from './basinLayout'
import type { Point } from './arena'
import type { Theme } from './maps/definition'
import { paint, randomSequence, texture } from './surface'

// Classify only the delivered endpoint. Never cast another hit ray from a displayed pose.
export function impactSurface(blocks: Terrain, theme: Theme, p: Point) {
  for (const b of around(blocks, p, 0.2)) {
    const x = Math.abs(p.x - b.x) - b.w / 2,
      z = Math.abs(p.z - b.z) - b.d / 2
    if (x > 0.2 || z > 0.2 || p.y > b.h + 0.2 || p.y < (b.bottom ?? 0) - 0.2) continue
    const kind =
      b.kind === 'rock' || b.kind === 'arch' || theme === 'pool' || theme === 'canopy'
        ? 'stone'
        : 'metal'
    return { kind, ground: false }
  }
  if (Math.abs(p.y - floorHeight(blocks, p.x, p.z)) > 0.25) return
  const kind =
    theme === 'cove' || theme === 1 || theme === 'basin'
      ? 'sand'
      : theme === 2 || theme === 'overdrive'
        ? 'metal'
        : 'stone'
  return { kind, ground: true }
}

function soot() {
  const c = paint(128),
    rand = randomSequence(371)
  c.translate(64, 64)
  for (let i = 0; i < 80; i++) {
    c.rotate(2.4)
    c.fillStyle = i % 3 ? '#1a11253a' : '#36202451'
    c.beginPath()
    c.ellipse(17, 0, 15 + rand() * 29, 1.3 + rand() * 9, 0, 0, 2 * Math.PI)
    c.fill()
  }
  return texture(c)
}

export class ImpactMarks {
  private marks: { mesh: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>; age: number }[] = []
  private next = 0
  private map = soot()
  private plane = new T.PlaneGeometry(1, 1)
  constructor(
    private scene: T.Scene,
    private blocks: Terrain,
  ) {}
  burn(p: Point) {
    let mark = this.marks[this.next]
    if (!mark) {
      const mesh = new T.Mesh(
        this.plane,
        new T.MeshBasicMaterial({ map: this.map, transparent: true, depthWrite: false }),
      )
      mesh.rotation.x = -Math.PI / 2
      this.scene.add(mesh)
      mark = { mesh, age: 0 }
      this.marks.push(mark)
    }
    this.next = (this.next + 1) % 10
    const y = floorHeight(this.blocks, p.x, p.z)
    // Tilt the decal onto the local tangent so a hillside does not cut it in half.
    if (this.blocks.basinRadius) {
      const dx = floorHeight(this.blocks, p.x - 0.5, p.z) - floorHeight(this.blocks, p.x + 0.5, p.z)
      const dz = floorHeight(this.blocks, p.x, p.z - 0.5) - floorHeight(this.blocks, p.x, p.z + 0.5)
      mark.mesh.quaternion.setFromUnitVectors(
        new T.Vector3(0, 0, 1),
        new T.Vector3(dx, 1, dz).normalize(),
      )
    }
    mark.mesh.position.set(p.x, y + 0.028, p.z)
    mark.mesh.scale.setScalar(2.65)
    mark.mesh.visible = true
    mark.age = 0
  }
  advance(dt: number) {
    for (const m of this.marks)
      if (m.mesh.visible) {
        m.age += dt
        m.mesh.material.opacity = 0.76 * (1 - T.MathUtils.smoothstep(m.age, 1.8, 4))
        m.mesh.visible = m.age < 4
      }
  }
  dispose() {
    this.map.dispose()
    this.plane.dispose()
    for (const { mesh } of this.marks) {
      this.scene.remove(mesh)
      mesh.material.dispose()
    }
  }
}
