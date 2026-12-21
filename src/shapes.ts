import * as T from 'three'
import { bakeFinish, surfaceMaterial, type Finish, type Palette } from './materials'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Bake static parts into vertex-coloured geometry so each group takes one draw call.
export class Shapes {
  pieces: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[] = []
  piece(geometry: T.BufferGeometry, x: number, y: number, z: number, color: string) {
    const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ color }))
    mesh.position.set(x, y, z)
    this.pieces.push(mesh)
    return mesh
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: string, r = 0) {
    return this.piece(
      r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
      x,
      y,
      z,
      c,
    )
  }
  ball(x: number, y: number, z: number, w: number, h: number, d: number, c: string, s = 16) {
    const mesh = this.piece(new T.SphereGeometry(1, s, Math.floor(s * 0.7)), x, y, z, c)
    mesh.scale.set(w, h, d)
    return mesh
  }
  cylinder(x: number, y: number, z: number, r: number, h: number, c: string, bottom = r, n = 16) {
    return this.piece(new T.CylinderGeometry(r, bottom, h, n), x, y, z, c)
  }
  lights(parent: T.Object3D) {
    const geometry = this.mergePieces()
    const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true }))
    parent.add(mesh)
    return mesh
  }
  private mergePieces(palette?: Palette, fallback: Finish = 'paint') {
    const list = this.pieces.map((mesh) => {
      mesh.updateMatrix()
      const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry
      geo.applyMatrix4(mesh.matrix)
      const color = mesh.material.color
      if (palette) bakeFinish(geo, color, palette['#' + color.getHexString()] ?? fallback)
      const colors = new Float32Array(geo.attributes['position'].count * 3)
      for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
      geo.setAttribute('color', new T.BufferAttribute(colors, 3))
      geo.deleteAttribute('uv')
      mesh.material.dispose()
      return geo
    })
    this.pieces = []
    return mergeGeometries(list)
  }
  pbr(parent: T.Object3D, palette: Palette, fallback: Finish = 'paint') {
    const mesh = new T.Mesh(this.mergePieces(palette, fallback), surfaceMaterial())
    mesh.receiveShadow = mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }
  /** Merge into one draw with a material the caller owns. */
  textured(parent: T.Object3D, material: T.Material) {
    const mesh = new T.Mesh(this.mergePieces(), material)
    mesh.receiveShadow = mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }
  finish(parent: T.Object3D, shiny = false) {
    const mesh = new T.Mesh(
      this.mergePieces(),
      new T.MeshPhongMaterial({
        vertexColors: true,
        shininess: shiny ? 36 : 4,
        specular: shiny ? 0x464041 : 0x090909,
      }),
    )
    mesh.receiveShadow = true
    mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }
}
export function ring(parent: T.Object3D, r: number, width: number, y: number, color: string) {
  const mesh = new T.Mesh(
    new T.RingGeometry(r - width, r, 96),
    new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = y
  parent.add(mesh)
  return mesh
}
