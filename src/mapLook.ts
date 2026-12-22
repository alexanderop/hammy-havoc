import type * as T from 'three'
import type { Biome } from './ambient'
import type { Breeze } from './ambientView'
import type { Block, Point, State } from './arena'
import type { graphics } from './graphics'
import type { ArenaDefinition } from './maps/definition'
import type { Layout } from './maps/compiler'
import type { stormAudio } from './maps/stormhold/audio'
import type { frostlineAudio } from './maps/frostline/audio'
import type { Look } from './rendering/grade'

export type Settings = ReturnType<typeof graphics>
/** What a map puts around its collision blocks. */
export interface Environment {
  sky: { dome: T.Object3D; texture: T.Texture; ground: string }
  /** May return points of interest, such as passing creatures, for the map's own audio. */
  update: (
    time: number,
    camera: T.PerspectiveCamera,
    renderer: T.WebGLRenderer,
    reflect: boolean,
    state: State,
  ) => readonly Point[] | void
  configure?: (settings: Settings) => void
  reflectionSize?: (width: number) => void
  disturb?: (x: number, z: number, strength: number) => void
  dispose?: () => void
}
/** Blocks leave out anything that breaks or opens, because scenery is baked once. */
export type Scenery = (scene: T.Scene, layout: Layout, blocks: Block[], wind: Breeze) => Environment
export type Shafts = (
  scene: T.Scene,
  blocks: Block[],
) =>
  ((time: number, decorated: boolean, motion: boolean) => readonly Point[] | undefined) | undefined

/**
 * Everything the client shows or plays differently on one map. Shared code reads these
 * fields and never asks which map it is on. Export it as `look` from a look.ts.
 */
export interface MapLook {
  scenery: Scenery
  grade: Look
  /** Drifting motes, cloud shade, grass and flags. Leave it out if the scenery has its own. */
  climate?: Biome
  /** Fine dust around the camera. */
  air: {
    tint: string
    wind: number
    count: number
    height: number
    size: number
    falling?: boolean
  }
  shafts?: Shafts
  audio?: (
    ctx: BaseAudioContext,
    output: AudioNode,
  ) => ReturnType<typeof frostlineAudio> | ReturnType<typeof stormAudio>
  /** Footsteps on the ground, then on top of a block. */
  footing: 'stone' | 'metal' | 'sand' | 'grass'
  deck?: 'stone' | 'metal'
  /** What a shot throws up from the ground, then from a block. */
  debris: 'stone' | 'metal' | 'sand'
  walls?: 'stone' | 'metal'
  /** Kinds of block that stay metal between stone walls. */
  metal?: readonly Block['kind'][]
  /** Callout for the middle of the map, and for any other spot with a name of its own. */
  center: string
  place?: (at: Point) => string | undefined
  /** Shown at the start of a round. `{pilot}` becomes the key or button to board. */
  hint?: string
  /** Draws the ring around the centre and starts in third person. */
  openCourt?: boolean
  /** Sand, surf and a low sun: longer sight lines, a flatter camera and the sound of waves. */
  coastal?: boolean
  /** Muzzle flashes light up the surroundings. */
  nightfall?: boolean
  /** A burst pipe splashes instead of venting steam. */
  splashes?: boolean
  /** Scenery moves blocks itself, so it needs the live collision array. */
  liveTerrain?: boolean
  /** Draw distance in metres. 190 by default. */
  far?: number
  /** Strength of reflected sky light. 0.8 by default. */
  glare?: number
  /** Reach of the cascaded sun shadows on the highest profile. */
  cascades?: number
}

// A folder with a look.ts is a look. Nothing has to be registered.
const files = import.meta.glob<MapLook>(['./maps/*/look.ts', './campaign/looks/*.ts'], {
  import: 'look',
  eager: true,
})
export const mapLooks: ReadonlyMap<string, MapLook> = new Map(
  Object.entries(files).map(([path, look]) => {
    const name = /([^/]+)(?:\/look)?\.ts$/.exec(path)?.[1]
    if (!name) throw new Error('Unnamed look: ' + path)
    return [name, look]
  }),
)
export function mapLook({ look }: Pick<ArenaDefinition, 'look'>) {
  const found = mapLooks.get(look)
  if (!found) throw new Error('No look.ts for ' + look)
  return found
}
