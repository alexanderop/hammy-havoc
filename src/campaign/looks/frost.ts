import { courtyard } from '../../courtyard'
import type { MapLook } from '../../mapLook'
import { look as frostline } from '../../maps/frostline/look'

const hsl = { h: 0, s: 0, l: 0 }
const { shafts, climate, grade, air } = frostline

/** An outpost in deep snow under the northern lights. */
export const look: MapLook = {
  scenery: courtyard({
    kit: 0,
    frost: true,
    // Leaves, grass and bark turn to snow and ice. White walls and warm trim stay.
    tone(color) {
      color.getHSL(hsl)
      const { h, s, l } = hsl
      if (h > 0.13 && h < 0.48 && s > 0.15) color.setHSL(0.58, 0.32, 0.55 + l * 0.4)
      else if (h < 0.13 && s < 0.6 && l < 0.5) color.setHSL(0.62, 0.18, l * 0.9)
    },
    wash(c, size) {
      c.globalCompositeOperation = 'saturation'
      c.globalAlpha = 0.86
      c.fillStyle = '#8fa3b8'
      c.fillRect(0, 0, size, size)
      c.globalCompositeOperation = 'soft-light'
      c.globalAlpha = 0.9
      c.fillStyle = '#f4f9ff'
      c.fillRect(0, 0, size, size)
      c.globalCompositeOperation = 'source-over'
      c.globalAlpha = 0.34
      c.fillStyle = '#dbe8f7'
      c.fillRect(0, 0, size, size)
    },
  }),
  grade,
  ...(climate && { climate }),
  air: { ...air, count: 900 },
  ...(shafts && { shafts }),
  footing: 'stone',
  debris: 'stone',
  center: 'Snowfield',
}
