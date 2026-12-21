import * as T from 'three'
import { around, terrainRevision } from './spatial'
import { floorHeight, type Terrain } from './basinLayout'
import type { Block, Point } from './arena'
import type { Theme } from './maps/definition'
import { paint, randomSequence, texture } from './surface'
import type { SurfaceKind } from './impactProfiles'

// Classify only the delivered endpoint. Never cast another hit ray from a displayed pose.
export function impactSurface(
  blocks: Terrain,
  theme: Theme,
  p: Point,
  marks?: ImpactMarks,
): { kind: SurfaceKind; ground: boolean } | undefined {
  for (const b of around(blocks, p, 0.2)) {
    const x = Math.abs(p.x - b.x) - b.w / 2,
      z = Math.abs(p.z - b.z) - b.d / 2
    if (x > 0.2 || z > 0.2 || p.y > b.h + 0.2 || p.y < (b.bottom ?? 0) - 0.2) continue
    marks?.strike(b, p)
    const kind =
      b.breakable === 'wood' || b.breakable === 'glass'
        ? b.breakable
        : b.breakable
          ? b.breakable === 'masonry'
            ? 'stone'
            : 'metal'
          : b.kind === 'rock' ||
              b.kind === 'arch' ||
              theme === 'pool' ||
              theme === 'canopy' ||
              (theme === 'stormhold' && b.kind !== 'cargo' && b.kind !== 'relay')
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

// One instanced draw for the most recent impacts. Slot ownership makes removing
// scars on a demolished panel independent of shot order and frame rate.
const scarLimit = 72
function scarBatch(scene: T.Scene) {
  const c = paint(64)
  c.translate(32, 32)
  for (const [radius, color] of [
    [26, '#c79872'],
    [20, '#503339'],
    [13, '#180f1b'],
  ] as const) {
    c.fillStyle = color
    c.beginPath()
    for (let i = 0; i < 18; i++) {
      const angle = (Math.PI * i) / 9,
        size = radius * (i % 2 ? 0.71 : 1)
      c.lineTo(Math.cos(angle) * size, Math.sin(angle) * size)
    }
    c.fill()
  }
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(0.17, 0.17),
    new T.MeshBasicMaterial({ map: texture(c), alphaTest: 0.5 }),
    scarLimit,
  )
  mesh.count = 0
  mesh.frustumCulled = false
  scene.add(mesh)
  return mesh
}

export class ImpactMarks {
  // Created before the first render so the optics warm-up links the scar
  // program instead of the first wall hit.
  private scars: ReturnType<typeof scarBatch>
  private pose = new T.Object3D()
  private owners: Block[] = []
  private slot = 0
  private revision = 0
  strike(b: Block, p: Point) {
    if (
      !b.breakable &&
      (b.id !== undefined ||
        (b.kind &&
          b.kind !== 'cargo' &&
          b.kind !== 'bulk' &&
          b.kind !== 'bridge' &&
          b.kind !== 'tower' &&
          b.kind !== 'station'))
    )
      return
    const dx = p.x - b.x,
      dz = p.z - b.z
    const side = Math.abs(Math.abs(dx) - b.w / 2) < 0.06 && Math.abs(dz) < b.d / 2 - 0.1
    const end = Math.abs(Math.abs(dz) - b.d / 2) < 0.06 && Math.abs(dx) < b.w / 2 - 0.1
    if ((!side && !end) || p.y < 0.1 || p.y > b.h - 0.1) return
    const pose = this.pose,
      offset = b.breakable === 'reactor' ? 0.053 : 0.024
    pose.position.set(
      side ? b.x + Math.sign(dx) * (b.w / 2 + offset) : p.x,
      p.y,
      end ? b.z + Math.sign(dz) * (b.d / 2 + offset) : p.z,
    )
    pose.rotation.set(
      0,
      side ? (Math.sign(dx) * Math.PI) / 2 : dz > 0 ? 0 : Math.PI,
      this.slot * 2.7,
      'YXZ',
    )
    pose.scale.setScalar(1)
    pose.updateMatrix()
    const batch = this.scars
    batch.setMatrixAt(this.slot, pose.matrix)
    this.owners[this.slot] = b
    this.slot = (this.slot + 1) % scarLimit
    batch.count = this.owners.length
    batch.instanceMatrix.needsUpdate = true
  }
  private marks: { mesh: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>; age: number }[] = []
  private next = 0
  private map = soot()
  private plane = new T.PlaneGeometry(1, 1)
  constructor(
    private scene: T.Scene,
    private blocks: Terrain,
  ) {
    this.scars = scarBatch(scene)
  }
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
    if (this.owners.length > 0 && this.revision !== terrainRevision(this.blocks)) {
      this.revision = terrainRevision(this.blocks)
      this.pose.scale.setScalar(0)
      this.pose.updateMatrix()
      for (const [i, block] of this.owners.entries()) {
        if (this.blocks.includes(block)) continue
        this.scars.setMatrixAt(i, this.pose.matrix)
        this.scars.instanceMatrix.needsUpdate = true
      }
    }
    for (const m of this.marks)
      if (m.mesh.visible) {
        m.age += dt
        m.mesh.material.opacity = 0.76 * (1 - T.MathUtils.smoothstep(m.age, 1.8, 4))
        m.mesh.visible = m.age < 4
      }
  }
  dispose() {
    this.scene.remove(this.scars)
    this.scars.material.map?.dispose()
    this.scars.material.dispose()
    this.scars.geometry.dispose()
    this.scars.dispose()
    this.map.dispose()
    this.plane.dispose()
    for (const { mesh } of this.marks) {
      this.scene.remove(mesh)
      mesh.material.dispose()
    }
  }
}
