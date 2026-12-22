import type * as T from 'three'
import { coreRadius, type Block, type State } from './arena'
import { buildings } from './buildings'
import { landscape } from './landscape'
import type { Environment, Scenery } from './mapLook'
import type { Cover } from './maps/cover'
import { panorama, type Kit } from './panorama'
import { repaint } from './rendering/repaint'
import { Shapes } from './shapes'
import { surface } from './surface'

type Updates = Omit<Environment, 'sky'>
type Backdrop = { kit?: Kit; spread?: number; frost?: boolean }

/** A panorama around scenery that the map builds itself. */
export function court(
  build: (
    scene: T.Scene,
    blocks: Block[],
    radius: number,
    depth: number,
    sky: T.Object3D,
  ) => Updates | ((time: number, state?: State) => void),
  { kit = 0, spread = 1, frost = false }: Backdrop = {},
): Scenery {
  return (scene, { radius, depth }, blocks) => {
    const sky = panorama(scene, kit, depth / coreRadius, frost)
    // Stands and towers can reach past the default 106 m panorama.
    sky.dome.scale.setScalar(spread)
    const built = build(scene, blocks, radius, depth, sky.dome)
    const { update, ...rest } =
      typeof built === 'function'
        ? { update: (...frame: Parameters<Updates['update']>) => built(frame[0], frame[4]) }
        : built
    return {
      ...rest,
      sky,
      update(time, camera, renderer, reflect, state) {
        sky.dome.position.copy(camera.position)
        return update(time, camera, renderer, reflect, state)
      },
    }
  }
}

type Yard = {
  kit: Kit
  /** Replaces the default buildings. */
  cover?: (
    scene: T.Scene,
    s: Shapes,
    blocks: Block[],
    radius: number,
    cover: Cover[],
  ) => ((time: number, integrity: number[]) => void) | void
  /** Replaces the default panorama, light and weather. */
  sky?: Scenery
  frost?: boolean
  /** Changes the colour of everything built here, so one kit can serve another climate. */
  tone?: (color: T.Color) => void
  /** Paints over the finished ground, before its grain. */
  wash?: (c: CanvasRenderingContext2D, size: number) => void
  /** Multiplies the painted roofs. */
  roof?: string
}
/** Works for any arrangement of blocks: painted ground, dressed cover and a skyline. */
export function courtyard({ kit, cover, sky, frost, tone, wash, roof }: Yard): Scenery {
  return (scene, layout, blocks, wind) => {
    const { radius } = layout
    const above = sky?.(scene, layout, blocks, wind)
    const backdrop = above?.sky ?? panorama(scene, kit, radius / coreRadius, frost)
    const first = scene.children.length
    const s = new Shapes()
    surface(scene, kit, blocks, radius, wash)
    const animate = cover?.(scene, s, blocks, radius, layout.cover)
    if (!cover) buildings(scene, s, kit, blocks, roof)
    const updateLandscape = landscape(scene, s, kit, blocks, radius, wind)
    s.finish(scene)
    if (tone) repaint(scene.children.slice(first), tone)
    return {
      ...above,
      sky: backdrop,
      update(time, camera, renderer, reflect, state) {
        animate?.(time, state.integrity)
        updateLandscape(time)
        if (above) return above.update(time, camera, renderer, reflect, state)
        backdrop.dome.position.copy(camera.position)
      },
    }
  }
}
