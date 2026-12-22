import { buildings } from '../../buildings'
import { courtyard } from '../../courtyard'
import type { MapLook } from '../../mapLook'
import { look as skyfall } from '../../maps/skyfall/look'
import { Shapes } from '../../shapes'

/** Skyfall, plus arrows on the launch pads and slabs to walk under. */
export const look: MapLook = {
  ...skyfall,
  scenery: courtyard({
    kit: 0,
    cover(scene, s, blocks) {
      buildings(
        scene,
        s,
        0,
        blocks.filter(({ kind, bottom }) => kind !== 'board' && !bottom),
      )
      const arrows = new Shapes()
      for (const { x, z, w, d, h, bottom, launch } of blocks) {
        if (bottom) {
          s.box(x, (h + bottom) / 2, z, w, h - bottom, d, '#6388a2')
          arrows.box(x, bottom + 0.04, z, w + 0.03, 0.08, d + 0.03, '#ffd23c')
        }
        if (!launch) continue
        s.box(x, h / 2, z, w, h, d, '#274563')
        const heading = Math.atan2(-launch.x, -launch.z)
        for (const wing of [-1, 1])
          for (const row of [-0.6, 0.2]) {
            const bar = arrows.box(
              x + wing * 0.42 * Math.cos(heading),
              h + 0.02,
              z + row - wing * 0.42 * Math.sin(heading),
              1.2,
              0.03,
              0.26,
              '#ffd23c',
            )
            bar.rotation.y = heading - wing * 0.7
          }
      }
      arrows.lights(scene)
    },
  }),
  center: 'Main street',
}
