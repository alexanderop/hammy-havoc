import { isMesh } from './mesh'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { assetMaterial } from './finish'
import { bakeSurface } from './materials'
import asset from './assets/ranger.glb?url'

const parts = ['Pulse', 'Support', 'Grip'] as const
type Part = (typeof parts)[number]
let source: T.Group | undefined
let pending: Promise<void> | undefined

const downloads = new Map<string, Promise<T.Group | undefined>>()
export function loadArt(url: string) {
  let download = downloads.get(url)
  if (!download) {
    download = new GLTFLoader()
      .loadAsync(url)
      .then(({ scene }) => scene)
      .catch((error: unknown) => {
        console.warn('Using procedural models for ' + url, error)
        return undefined
      })
    downloads.set(url, download)
  }
  return download
}

// The lobby starts the download. One immutable template survives match changes.
// Leave the procedural rigs available for offline and failed asset requests.
export function prepareRanger(refresh: () => void) {
  if (source) return
  pending ??= loadArt(asset)
    .then((scene) => {
      if (!scene) return
      for (const name of parts) {
        const part = scene.getObjectByName(name)
        if (!part?.getObjectByProperty('isMesh', true))
          throw new Error('Missing Ranger part ' + name)
      }
      source = scene
    })
    .catch((error: unknown) => {
      console.warn('Using procedural Ranger models', error)
    })
  void pending.then(() => {
    if (source) refresh()
  })
}

// Collapse the Blender material slots into one indexed draw per moving part.
// Preserve the artist's PBR values, contact shading and emissive accents.
export function rangerGeometry(part: T.Object3D, paint?: string) {
  const pieces: T.BufferGeometry[] = []
  part.updateWorldMatrix(true, true)
  part.traverse((node) => {
    if (!isMesh(node, T.MeshStandardMaterial)) return
    const mat = node.material
    const base = paint && mat.name === 'Suit paint' ? new T.Color(paint) : mat.color
    const light = mat.emissive.clone().multiplyScalar(mat.emissiveIntensity)
    const geo = node.geometry.clone().applyMatrix4(node.matrixWorld)
    const { color } = geo.attributes
    const luminous = light.r + light.g + light.b > 0
    const glow = new Float32Array(color.count * 3)
    for (let i = 0; i < color.count; i++) {
      const ao = luminous ? 1 : color.getX(i)
      color.setXYZ(i, base.r * ao, base.g * ao, base.b * ao)
      light.toArray(glow, i * 3)
    }
    geo.setAttribute('glow', new T.BufferAttribute(glow, 3))
    bakeSurface(geo, mat.roughness, mat.metalness)
    pieces.push(geo)
  })
  return mergeGeometries(pieces)
}

export function rangerPart(name: Part, paint?: string) {
  const part = source?.getObjectByName(name)
  if (part) return new T.Mesh(rangerGeometry(part, paint), assetMaterial(true))
  return undefined
}
