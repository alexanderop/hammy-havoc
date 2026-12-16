import * as T from 'three'

const down = new T.Vector3(0, -1, 0)
// Solvers run synchronously and copy their results onto the rig. Reuse the
// intermediates across all four limbs and all visible pilots each frame.
const axis = new T.Vector3()
const joint = new T.Vector3()

function align(node: T.Group, from: T.Vector3, to: T.Vector3, length: number) {
  axis.subVectors(to, from)
  node.position.copy(from)
  node.scale.y = axis.length() / length
  node.quaternion.setFromUnitVectors(down, axis.normalize())
}
// Two equal links fold toward a pole in the plane through the end points.
// Solve hands in torso space and legs in root space to keep planted boots still.
export function bendLimb(
  first: T.Group,
  second: T.Group,
  start: T.Vector3,
  end: T.Vector3,
  direction: T.Vector3,
  length: number,
  meshLength: number,
) {
  axis.subVectors(end, start)
  const half = axis.length() * 0.5
  axis.normalize()
  direction.addScaledVector(axis, -direction.dot(axis)).normalize()
  joint
    .copy(start)
    .lerp(end, 0.5)
    .addScaledVector(direction, Math.sqrt(Math.max(0.001, length * length - half * half)))
  align(first, start, joint, meshLength)
  align(second, joint, end, meshLength)
}
