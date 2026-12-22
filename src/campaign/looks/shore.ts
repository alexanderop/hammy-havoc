import { coreRadius } from '../../arena'
import { buildings } from '../../buildings'
import type { MapLook } from '../../mapLook'
import { look as tidebreak } from '../../maps/tidebreak/look'
import { Shapes } from '../../shapes'
import { shoreGround, shoreScenery, shoreSky } from '../shore'

/** A volcanic island with a wreck that will not stop burning. */
export const look: MapLook = {
  // The sea and the rooms are cut out of the solid blocks, so the ground needs all of them.
  scenery(scene, { blocks: terrain, radius }, blocks) {
    const sky = shoreSky(scene, radius / coreRadius)
    shoreGround(scene, terrain, radius)
    const animate = shoreScenery(scene, terrain, radius)
    // Rocks and cargo come from the kit. This is for platforms and stairs.
    const rest = blocks.filter(({ kind }) => kind !== 'rock')
    if (rest.length > 0) {
      const s = new Shapes()
      buildings(scene, s, 0, rest)
      s.finish(scene)
    }
    return {
      sky,
      update(time, camera, _renderer, _reflect, state) {
        sky.dome.position.copy(camera.position)
        animate(time, camera.position, 0.35 + 0.65 * Math.min(1, state.campaign?.scene.power ?? 1))
      },
    }
  },
  grade: tidebreak.grade,
  // Sea wind and ash.
  climate: {
    heading: 0.95,
    speed: 3,
    motes: [
      {
        kind: 'fluff',
        count: 70,
        colors: ['#6d6470', '#8f8790'],
        size: 0.045,
        band: [0.3, 7],
        lift: -0.12,
        carry: 1,
      },
      {
        kind: 'streak',
        count: 50,
        colors: ['#e9cfa6', '#c9a980'],
        size: 0.4,
        band: [0.04, 0.4],
        lift: 0,
        carry: 1.2,
      },
    ],
    shade: { tint: '#6f84b8', strength: 0.2, cell: 34, drift: 0.8 },
  },
  air: tidebreak.air,
  footing: 'grass',
  debris: 'stone',
  center: 'Island court',
}
