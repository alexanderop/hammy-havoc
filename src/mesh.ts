import { Mesh, type Material, type BufferGeometry } from 'three'

type MaterialClass<M extends Material> = abstract new (...args: never[]) => M

// A bare instanceof check loses Mesh's generic geometry and material types.
export function isMesh(node: unknown): node is Mesh
export function isMesh<M extends Material>(
  node: unknown,
  material: MaterialClass<M>,
): node is Mesh<BufferGeometry, M>
export function isMesh(node: unknown, material?: MaterialClass<Material>) {
  return node instanceof Mesh && (!material || node.material instanceof material)
}
