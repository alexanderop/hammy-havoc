import * as T from 'three'
import type { Shapes } from '../../shapes'
import type { Course } from '../tracks/compiler'

export function mount(scene: T.Scene, track: Course, d: number, x: number, h = 0) {
  const node = new T.Group()
  const frame = track.pose(d, x, h)
  node.position.copy(frame.position)
  node.quaternion.copy(frame.rotation)
  scene.add(node)
  return node
}

// Bake one prop and instance it along the verge. Distances are measured along the spline.
export function scatter(scene: T.Scene, track: Course, model: Shapes, placements: number[][]) {
  const mesh = model.finish(new T.Group())
  // Local batches let the frustum drop entire fields behind the camera.
  for (let offset = 0; offset < placements.length; offset += 96) {
    const chunk = placements.slice(offset, offset + 96)
    const batch = new T.InstancedMesh(mesh.geometry, mesh.material, chunk.length)
    const tmp = new T.Object3D()
    for (const [i, [d, x, y, size, turn]] of chunk.entries()) {
      const frame = track.pose(d, x, y)
      tmp.position.copy(frame.position)
      tmp.quaternion.copy(frame.rotation)
      tmp.rotateY(turn)
      tmp.scale.setScalar(size)
      tmp.updateMatrix()
      batch.setMatrixAt(i, tmp.matrix)
    }
    scene.add(batch)
  }
}
export function section(track: Course, name: string) {
  const marker = track.sections.find((s) => s.name === name)
  if (!marker) throw new Error('Missing track section ' + name)
  return marker.d
}
