import * as T from 'three'
import { floorHeight, type Terrain } from './basinLayout'
import { paint, randomSequence, texture } from './surface'
import type { Point } from './arena'

export const groundMarkLimit = 48
export const groundMarkLife = 12
const fade = 1.5

function divot() {
  const c = paint(64),
    rand = randomSequence(83)
  c.translate(32, 32)
  // Light rim, darker pit. The instance colour supplies the material.
  for (const [radius, shade] of [
    [27, '#ffffff'],
    [19, '#a4a4a4'],
    [10, '#4c4c4c'],
  ] as const) {
    c.fillStyle = shade
    c.beginPath()
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * i) / 8,
        size = radius * (0.66 + rand() * 0.34)
      c.lineTo(Math.cos(angle) * size, Math.sin(angle) * size)
    }
    c.fill()
  }
  return texture(c)
}

// Bullet scuffs on the floor. One instanced draw, a ring of slots and a fixed
// lifetime keep sustained fire from growing memory or draw calls. The batch
// exists before the first render so the arena's shader warm-up links its
// program instead of the first ground hit.
export class GroundMarks {
  private mesh: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial> | undefined
  private readonly ages = new Float32Array(groundMarkLimit).fill(Infinity)
  private readonly scales = new Float32Array(groundMarkLimit)
  private readonly pose = new T.Object3D()
  private readonly up = new T.Vector3(0, 0, 1)
  private readonly normal = new T.Vector3()
  private readonly tint = new T.Color()
  private slot = 0
  constructor(
    private readonly scene: T.Scene,
    private readonly blocks: Terrain,
    private readonly map: () => T.Texture = divot,
  ) {
    this.mesh = this.create()
  }
  get active() {
    let n = 0
    for (const age of this.ages) if (age < groundMarkLife) n++
    return n
  }
  stamp(p: Point, color: number, size: number) {
    const mesh = this.mesh
    if (!mesh) return
    const i = this.slot
    this.slot = (this.slot + 1) % groundMarkLimit
    const y = floorHeight(this.blocks, p.x, p.z)
    const pose = this.pose
    pose.position.set(p.x, y + 0.016, p.z)
    // Follow the local tangent so a slope does not clip the decal.
    if (this.blocks.basinRadius) {
      const dx = floorHeight(this.blocks, p.x - 0.3, p.z) - floorHeight(this.blocks, p.x + 0.3, p.z)
      const dz = floorHeight(this.blocks, p.x, p.z - 0.3) - floorHeight(this.blocks, p.x, p.z + 0.3)
      pose.quaternion.setFromUnitVectors(
        this.up,
        this.normal.set(dx * 1.67, 1, dz * 1.67).normalize(),
      )
    } else pose.quaternion.setFromUnitVectors(this.up, this.normal.set(0, 1, 0))
    pose.rotateZ(i * 2.4)
    this.scales[i] = size
    this.ages[i] = 0
    this.place(i, size)
    mesh.setColorAt(i, this.tint.setHex(color))
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.count = Math.max(mesh.count, i + 1)
  }
  advance(dt: number) {
    const mesh = this.mesh
    if (!mesh) return
    // Ground classification uses the static floor, which demolition never moves.
    for (let i = 0; i < mesh.count; i++) {
      if (this.ages[i] >= groundMarkLife) continue
      const age = (this.ages[i] += dt)
      if (age < groundMarkLife - fade) continue
      this.pose.matrix.fromArray(mesh.instanceMatrix.array, i * 16)
      this.pose.matrix.decompose(this.pose.position, this.pose.quaternion, this.pose.scale)
      this.place(i, age >= groundMarkLife ? 0 : this.scales[i] * ((groundMarkLife - age) / fade))
    }
  }
  private place(i: number, size: number) {
    const mesh = this.mesh
    if (!mesh) return
    this.pose.scale.setScalar(size)
    this.pose.updateMatrix()
    mesh.setMatrixAt(i, this.pose.matrix)
    mesh.instanceMatrix.needsUpdate = true
  }
  private create() {
    const mesh = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: this.map(),
        alphaTest: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      groundMarkLimit,
    )
    // Per-instance colour changes the shader variant, so allocate it now.
    mesh.setColorAt(0, this.tint.set(0xffffff))
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.renderOrder = 1
    this.scene.add(mesh)
    return mesh
  }
  dispose() {
    if (!this.mesh) return
    this.scene.remove(this.mesh)
    this.mesh.material.map?.dispose()
    this.mesh.material.dispose()
    this.mesh.geometry.dispose()
    this.mesh.dispose()
    this.mesh = undefined
  }
}
