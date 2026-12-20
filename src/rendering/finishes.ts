import * as T from 'three'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import js from 'three/addons/libs/basis/basis_transcoder.js?url'
import wasm from 'three/addons/libs/basis/basis_transcoder.wasm?url'
import type { Shapes } from '../shapes'

const finishes = {
  enamel: { clearcoat: 0.74, clearcoatRoughness: 0.16, roughness: 0.32 },
  steel: { metalness: 0.82, roughness: 0.23, anisotropy: 0.38 },
  canvas: { sheen: 0.54, sheenColor: 0xffe6bd, sheenRoughness: 0.74, roughness: 0.88 },
  glass: { transparent: true, opacity: 0.38, roughness: 0.12, clearcoat: 1, depthWrite: false },
}
export function coated(batch: Shapes, scene: T.Scene, finish: keyof typeof finishes) {
  const merged = batch.finish(scene)
  scene.remove(merged)
  merged.material.dispose()
  const mesh = new T.Mesh(
    merged.geometry,
    new T.MeshPhysicalMaterial({ vertexColors: true, ...finishes[finish] }),
  )
  mesh.receiveShadow = true
  mesh.castShadow = finish !== 'glass'
  scene.add(mesh)
  return mesh
}

// Vite fingerprints both transcoder files. Resolve their URLs independently.
export function compressedNormal(
  material: T.MeshPhysicalMaterial,
  renderer: T.WebGLRenderer,
  path: string,
  repeat: T.Vector2,
) {
  const manager = new T.LoadingManager()
  manager.setURLModifier((url) =>
    url.endsWith('basis_transcoder.js') ? js : url.endsWith('basis_transcoder.wasm') ? wasm : url,
  )
  const loader = new KTX2Loader(manager).detectSupport(renderer).setWorkerLimit(1)
  let active = true
  material.addEventListener('dispose', () => {
    active = false
    material.normalMap?.dispose()
  })
  void loader
    .loadAsync(path)
    .then((map) => {
      if (!active) {
        map.dispose()
        return
      }
      map.wrapS = map.wrapT = T.RepeatWrapping
      map.repeat.copy(repeat)
      material.normalMap = map
      material.normalScale.setScalar(0.36)
      material.needsUpdate = true
    })
    .catch(() => {
      /* The painted surface remains usable without the optional relief. */
    })
    .finally(() => loader.dispose())
}
