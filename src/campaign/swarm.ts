import * as T from 'three'
import type { Pilot } from '../arena'
import { bakedLevels, type ModelName } from '../detail'
import { assetMaterial } from '../finish'
import { bakeSurface } from '../materials'
import type { Alien } from './alien'
import { critter, hips, scuttle, type Critter } from './critter'

/** Beyond this the coarse model takes over. The same distance as every other alien part. */
const nearby = 15
const parts = [
  { name: 'NibblerBody', size: 0.4, copies: 1 },
  { name: 'NibblerJaw', size: 0.3, copies: 1 },
  { name: 'NibblerTail', size: 0.08, copies: 1 },
  { name: 'NibblerLeg', size: 0.1, copies: 2 },
  { name: 'NibblerLeg', size: 0.1, copies: 2, mirror: true },
] satisfies { name: ModelName; size: number; copies: number; mirror?: boolean }[]

/** Turns a leg into its opposite. Instances cannot do it with a negative scale. */
function flipped(source: T.BufferGeometry) {
  const geometry = source.index ? source.toNonIndexed() : source.clone()
  geometry.scale(-1, 1, 1)
  for (const attribute of Object.values(geometry.attributes)) {
    const { array, itemSize } = attribute
    for (let i = 0; i < attribute.count; i += 3)
      for (let k = 0; k < itemSize; k++) {
        const a = (i + 1) * itemSize + k,
          b = (i + 2) * itemSize + k
        const held = array[a]
        array[a] = array[b]
        array[b] = held
      }
  }
  return geometry
}
/** Holds the silhouette until the Blender model arrives. */
function stand(size: number) {
  const ball = new T.SphereGeometry(size, 10, 7).toNonIndexed()
  ball.translate(0, -size * 0.5, 0)
  ball.deleteAttribute('uv')
  const color = new T.Color('#e0507a')
  const { count } = ball.attributes['position']
  const paint = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) color.toArray(paint, i * 3)
  ball.setAttribute('color', new T.BufferAttribute(paint, 3))
  ball.setAttribute('glow', new T.BufferAttribute(new Float32Array(count * 3), 3))
  bakeSurface(ball, 0.5, 0)
  return ball
}

/**
 * Every Nibbler on the map in at most ten draws, however many there are. Each one keeps a set of
 * joints of its own, so nothing about the way they move is shared.
 */
export class Swarm {
  private rigs = new Map<number, Critter>()
  private batches
  private disposed = false
  constructor(scene: T.Scene, room: number) {
    const material = assetMaterial()
    this.batches = parts.map(({ name, size, copies, ...part }) => {
      const mirror = 'mirror' in part
      const level = (shadows: boolean) => {
        const mesh = new T.InstancedMesh(stand(size), material, room * copies)
        mesh.count = 0
        mesh.frustumCulled = false
        mesh.castShadow = shadows
        mesh.receiveShadow = true
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        scene.add(mesh)
        return mesh
      }
      const near = level(true),
        far = level(false)
      near.geometry.addEventListener('dispose', () => (this.disposed ||= !swapping))
      let swapping = false
      void bakedLevels(name)
        .then((levels) => {
          if (!levels || this.disposed) return
          swapping = true
          for (const [mesh, source] of [
            [near, levels.near],
            [far, levels.far],
          ] as const) {
            mesh.geometry.dispose()
            mesh.geometry = mirror ? flipped(source) : source.clone()
          }
        })
        .catch((error: unknown) => console.warn('Using procedural ' + name, error))
      return { near, far }
    })
  }

  add(p: Pilot, alien: Alien, dt: number, time: number, distance: number) {
    let rig = this.rigs.get(p.id)
    if (!rig) this.rigs.set(p.id, (rig = critter()))
    scuttle(rig, p, alien, dt, time)
    if (!rig.group.visible) return
    rig.group.updateMatrixWorld(true)
    const { body, jaw, tail, legs } = rig
    const joints = [
      [body],
      [jaw],
      [tail],
      legs.filter((_, index) => hips[index][0] > 0),
      legs.filter((_, index) => hips[index][0] < 0),
    ]
    for (const [index, group] of joints.entries()) {
      const { near, far } = this.batches[index]
      const mesh = distance < nearby ? near : far
      for (const joint of group)
        if (mesh.count < mesh.instanceMatrix.count)
          mesh.setMatrixAt(mesh.count++, joint.matrixWorld)
    }
  }

  /** Starts a new frame. Whoever is not added again is not drawn. */
  clear() {
    for (const { near, far } of this.batches) near.count = far.count = 0
  }
  finish() {
    for (const { near, far } of this.batches)
      for (const mesh of [near, far]) {
        mesh.visible = mesh.count > 0
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
      }
  }
}
