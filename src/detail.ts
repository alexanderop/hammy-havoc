import { bakeSurface } from './materials'
import { isMesh } from './mesh'
import * as T from 'three'
import { assetMaterial } from './finish'
import { loadArt, rangerGeometry } from './rangerAssets'
import { dispose } from './sculpt'
import fleet from './assets/fleet.glb?url'
import suit from './assets/suit.glb?url'
import gear from './assets/gear.glb?url'
import prism from './assets/prism.glb?url'
import ranger from './assets/ranger.glb?url'
import outposts from './assets/outposts.glb?url'
import aliens from './assets/aliens.glb?url'
import setpieces from './assets/setpieces.glb?url'
import wreck from './assets/wreck.glb?url'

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
  prism: {
    url: prism,
    distance: 12,
    parts: ['Aurora', 'AuroraJaw', 'Meteor', 'MeteorWheel', 'Dragon', 'DragonDrum'],
  },
  ranger: { url: ranger, distance: 12, parts: ['Pulse'] },
  aliens: {
    url: aliens,
    distance: 15,
    parts: [
      'SqueakerBody',
      'SqueakerTanks',
      'SqueakerSac',
      'SqueakerHead',
      'SqueakerLids',
      'SqueakerJaw',
      'SqueakerArm',
      'SqueakerForearm',
      'SqueakerThigh',
      'SqueakerShin',
      'SqueakerFoot',
      'SqueakerPistol',
      'AlphaBody',
      'AlphaHips',
      'AlphaNeck',
      'AlphaSac',
      'AlphaFrill',
      'AlphaTail',
      'AlphaTailTip',
      'AlphaHead',
      'AlphaJaw',
      'AlphaArm',
      'AlphaForearm',
      'AlphaThigh',
      'AlphaShin',
      'AlphaHock',
      'AlphaFoot',
      'AlphaRifle',
      'BulwarkBody',
      'BulwarkHead',
      'BulwarkJaw',
      'BulwarkArm',
      'BulwarkForearm',
      'BulwarkThigh',
      'BulwarkShin',
      'BulwarkFoot',
      'BulwarkShield',
      'CrusherBody',
      'CrusherHead',
      'CrusherJaw',
      'CrusherArm',
      'CrusherCannon',
      'CrusherClaw',
      'CrusherThigh',
      'CrusherShin',
      'CrusherFoot',
      'StalkerBody',
      'StalkerHead',
      'StalkerJaw',
      'StalkerArm',
      'StalkerForearm',
      'StalkerThigh',
      'StalkerShin',
      'StalkerFoot',
      'StalkerCape',
      'StalkerRifle',
      'NibblerBody',
      'NibblerJaw',
      'NibblerLeg',
      'NibblerTail',
    ],
  },
  wreck: {
    url: wreck,
    distance: 40,
    parts: [
      'WreckWall',
      'WreckLamp',
      'WreckFill',
      'WreckCove',
      'WreckRib',
      'WreckBeam',
      'WreckPillar',
      'WreckCrate',
      'WreckPod',
      'WreckBarrier',
      'WreckVent',
      'WreckDoorway',
      'WreckShutter',
      'WreckGate',
      'WreckHull',
      'WreckFin',
      'CliffA',
      'CliffB',
      'CliffC',
      'BoulderA',
      'BoulderB',
      'Palm',
    ],
  },
  setpieces: {
    url: setpieces,
    distance: 40,
    parts: [
      'Boat',
      'Skiff',
      'SkiffClamp',
      'Nacelle',
      'HullShardA',
      'HullShardB',
      'Scrap',
      'Shelter',
      'Beacon',
      'HoloTable',
      'HoloMap',
      'Console',
      'CommandChair',
      'BridgeScreen',
      'CoreCradle',
      'StasisTube',
      'StasisBroken',
      'StasisFluid',
      'Cables',
      'GrowthWall',
      'GrowthNest',
      'GrowthHang',
      'Cell',
      'Core',
      'CellDock',
      'SeaArch',
      'OldShip',
      'LeviathanRibs',
      'LeviathanSkull',
      'Lighthouse',
      'Jetty',
      'Buoy',
      'Driftwood',
      'Crystals',
      'Fern',
      'TidePool',
      'Gulls',
      'Turret',
      'SkyGun',
      'Loader',
      'EnergyTank',
      'WeaponRack',
      'PipeRun',
      'Banner',
      'Spit',
      'Sled',
      'Cage',
      'Cocoon',
      'GrowthHeart',
      'GrowthArch',
    ],
  },
  outposts: { url: outposts, distance: 26, parts: ['Supply', 'Cargo', 'Terminal', 'Turbine'] },
} as const
type Pack = (typeof packs)[keyof typeof packs]
export type ModelName = Pack['parts'][number]
/** Large models a story can place anywhere on its map. */
export type SetPiece = (typeof packs)['setpieces']['parts'][number]
export type GearPart = (typeof packs)['gear' | 'prism' | 'ranger']['parts'][number]
const lookup = new Map<ModelName, Pack>()
for (const pack of Object.values(packs)) for (const name of pack.parts) lookup.set(name, pack)

type Options = {
  paint?: string
  /** Shifts all colours of the part towards this one. */
  tint?: string | undefined
  mirror?: boolean
  distance?: number
  shadows?: boolean
  firstPerson?: boolean
}

// Bake each finish once, then give individual rigs independent GPU lifetimes.
type Levels = { near: T.BufferGeometry; far: T.BufferGeometry }
const templates = new Map<string, Levels>()

function geometry(scene: T.Group, name: string, { paint, tint }: Options) {
  const part = scene.getObjectByName(name)
  if (!part) throw new Error('Missing Blender part ' + name)
  const built = rangerGeometry(part, paint)
  if (!tint) return built
  // Pull every colour most of the way over, so light and dark parts stay apart.
  const over = new T.Color(tint)
  const { color } = built.attributes
  const old = new T.Color()
  for (let i = 0; i < color.count; i++) {
    old.fromBufferAttribute(color, i)
    const shade = 0.25 + 0.9 * Math.max(old.r, old.g, old.b)
    old.lerp(over.clone().multiplyScalar(shade), 0.72)
    color.setXYZ(i, old.r, old.g, old.b)
  }
  return built
}

function install(
  lod: T.LOD,
  levels: Levels,
  distance: number,
  cast: boolean,
  receive: boolean,
  mirror = false,
  firstPerson = false,
) {
  const material = assetMaterial(firstPerson)
  const level = (geometry: T.BufferGeometry) => {
    const part = new T.Mesh(geometry.clone(), material)
    part.castShadow = cast
    part.receiveShadow = receive
    if (mirror) part.scale.x = -1
    return part
  }
  lod.addLevel(level(levels.near), 0)
  lod.addLevel(level(levels.far), distance, 0.12)
}

/** Both levels of a part once its pack has arrived, for batches that draw many copies at once. */
export async function bakedLevels(name: ModelName): Promise<Levels | undefined> {
  const scene = await loadArt(lookup.get(name)!.url)
  if (!scene) return undefined
  let levels = templates.get(name)
  if (!levels) {
    levels = { near: geometry(scene, name, {}), far: geometry(scene, name + 'Far', {}) }
    templates.set(name, levels)
  }
  return levels
}

// A pickup can happen inside the draw loop. Reuse both levels baked for
// the pad before building or uploading a temporary procedural casing.
export function cachedGear(name: GearPart) {
  const levels = templates.get(name)
  if (!levels) return
  const lod = new T.LOD()
  lod.name = name
  install(lod, levels, lookup.get(name)!.distance, true, true)
  return lod
}

// Only touch this pilot's geometry. The cached Blender templates are shared.
export const finishes = new WeakMap<T.Object3D, number>()
function finishArmor(root: T.Object3D, style: number) {
  if (!style) return
  const [rough, metal] = [
    [0, 0],
    [0.95, 0],
    [0.34, 0.62],
    [0.13, 0.91],
    [0.38, 0.46],
    [0.21, 0.69],
    [0.2, 0.79],
  ][style]
  root.traverse((child) => {
    if (!isMesh(child)) return
    const geo = child.geometry
    bakeSurface(geo, rough, metal)
    if (style !== 4) return
    const { color, position } = geo.attributes
    if (!color) return
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i) + position.getZ(i),
        v = position.getY(i)
      const shade = (Math.floor((u + v) * 45) + Math.floor((u - v) * 45)) & 1 ? 0.64 : 0.32
      color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade)
    }
  })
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
  let finish = 0
  if (pack === packs.suit) {
    for (let ancestor: T.Object3D | null = parent; ancestor; ancestor = ancestor.parent) {
      finish = finishes.get(ancestor) ?? 0
      if (finish) break
    }
    finishArmor(fallback, finish)
  }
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
      const key = name + (options.paint ?? '') + (options.tint ?? '')
      let levels = templates.get(key)
      if (!levels) {
        levels = {
          near: geometry(scene, name, options),
          far: geometry(scene, name + 'Far', options),
        }
        templates.set(key, levels)
      }
      install(
        lod,
        levels,
        options.distance ?? pack.distance,
        options.shadows ?? mesh.castShadow,
        options.shadows ?? mesh.receiveShadow,
        options.mirror,
        options.firstPerson,
      )
      lod.remove(fallback)
      finishArmor(lod, finish)
      dispose(fallback)
      fallback.clear()
    })
    .catch((error: unknown) => console.warn('Using procedural ' + name, error))
  return lod
}
