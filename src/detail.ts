import { isMesh } from './mesh'
import * as T from 'three'
import { assetMaterial } from './finish'
import { loadArt, rangerGeometry } from './rangerAssets'
import { dispose } from './sculpt'
import fleet from './assets/fleet.glb?url'
import suit from './assets/suit.glb?url'
import gear from './assets/gear.glb?url'
import ranger from './assets/ranger.glb?url'
import outposts from './assets/outposts.glb?url'
import creatures from './assets/creatures.glb?url'

// Only request the packs used by the current scene. Distances are in world
// units and Three's LOD divides them by the active camera zoom.
export const packs = {
  fleet: { url: fleet, distance: 36, parts: ['Riptide', 'Wheel', 'Pod', 'Manta'] },
  suit: {
    url: suit,
    distance: 18,
    parts: [
      'Helmet',
      'Sentinel',
      'Torso',
      'Backpack',
      'Shoulder',
      'Vambrace',
      'Thigh',
      'Shin',
      'Boot',
    ],
  },
  gear: {
    url: gear,
    distance: 12,
    parts: [
      'Pip',
      'PipCap',
      'PipCell',
      'Flux',
      'FluxFin',
      'Bloom',
      'Nova',
      'Firefly',
      'FireflyRotor',
      'FireflyPod',
      'Popcorn',
      'Comet',
    ],
  },
  ranger: { url: ranger, distance: 12, parts: ['Pulse'] },
  outposts: { url: outposts, distance: 26, parts: ['Supply', 'Cargo', 'Terminal', 'Turbine'] },
  creatures: {
    url: creatures,
    distance: 22,
    parts: [
      'SkitterHead',
      'SkitterBody',
      'SkitterUpper',
      'SkitterClaw',
      'SkitterThigh',
      'SkitterShin',
      'WraithHead',
      'WraithBody',
      'WraithUpper',
      'WraithClaw',
      'WraithWing',
      'TitanHead',
      'TitanBody',
      'TitanUpper',
      'TitanClaw',
      'TitanThigh',
      'TitanShin',
    ],
  },
} as const
type Pack = (typeof packs)[keyof typeof packs]
export type ModelName = Pack['parts'][number]
export type GearPart = (typeof packs.gear.parts)[number] | 'Pulse'
const lookup = new Map<ModelName, Pack>()
for (const pack of Object.values(packs)) for (const name of pack.parts) lookup.set(name, pack)

type Options = {
  paint?: string
  mirror?: boolean
  distance?: number
  // Creatures keep the material shared by their animated damage and pulse effects.
  material?: T.Material
  shadows?: boolean
}

// Bake each finish once, then give individual rigs independent GPU lifetimes.
const templates = new Map<string, T.BufferGeometry>()
function geometry(scene: T.Group, name: string, paint?: string) {
  const key = name + (paint ?? '')
  let template = templates.get(key)
  if (!template) {
    const part = scene.getObjectByName(name)
    if (!part) throw new Error('Missing Blender part ' + name)
    template = rangerGeometry(part, paint)
    templates.set(key, template)
  }
  return template.clone()
}

export function detail(
  parent: T.Object3D,
  name: ModelName,
  fallback: T.Object3D,
  options: Options = {},
) {
  const lod = new T.LOD()
  lod.name = name
  parent.add(lod)
  lod.add(fallback)
  const pack = lookup.get(name)!
  if (typeof document === 'undefined') return lod
  // Keep the original draw visible until both levels are ready. A locker
  // preview or a whole match may be disposed before its download finishes.
  const mesh = fallback.getObjectByProperty('isMesh', true)
  if (!isMesh(mesh)) throw new Error('Empty fallback for ' + name)
  let disposed = false
  const stop = () => {
    disposed = true
  }
  mesh.geometry.addEventListener('dispose', stop)
  void loadArt(pack.url)
    .then((scene) => {
      mesh.geometry.removeEventListener('dispose', stop)
      if (!scene || disposed) return
      const near = geometry(scene, name, options.paint)
      const far = geometry(scene, name + 'Far', options.paint)
      const material = options.material ?? assetMaterial()
      const level = (geo: T.BufferGeometry) => {
        const part = new T.Mesh(geo, material)
        part.castShadow = options.shadows ?? mesh.castShadow
        part.receiveShadow = options.shadows ?? mesh.receiveShadow
        if (options.mirror) part.scale.x = -1
        return part
      }
      lod.remove(fallback)
      if (options.material) mesh.geometry.dispose()
      else {
        dispose(fallback)
        fallback.clear()
      }
      lod.addLevel(level(near), 0)
      lod.addLevel(level(far), options.distance ?? pack.distance, 0.12)
    })
    .catch((error: unknown) => console.warn('Using procedural ' + name, error))
  return lod
}
