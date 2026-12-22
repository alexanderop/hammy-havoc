import { courtyard } from '../../courtyard'
import type { MapLook } from '../../mapLook'
import { look as canopy } from '../../maps/canopy/look'

const hsl = { h: 0, s: 0, l: 0 }
const { climate, grade, air } = canopy

/** A clearing in the old forest: tall grass, falling leaves and mossy walls. */
export const look: MapLook = {
  scenery: courtyard({
    kit: 0,
    // Painted walls weather to timber, and their steel turns to moss.
    tone(color) {
      color.getHSL(hsl)
      const { h, s, l } = hsl
      if (l > 0.72) color.setHSL(0.085, 0.42, l * 0.36)
      else if (h > 0.45 && h < 0.7) color.setHSL(0.28, 0.34, l * 0.62)
      else if (h > 0.16 && h < 0.45) color.setHSL(h + 0.03, s * 0.8, l * 0.8)
    },
    roof: '#8fae62',
    wash(c, size) {
      c.globalCompositeOperation = 'multiply'
      c.globalAlpha = 0.75
      c.fillStyle = '#6f9148'
      c.fillRect(0, 0, size, size)
    },
  }),
  grade,
  ...(climate && { climate }),
  air,
  footing: 'grass',
  debris: 'stone',
  walls: 'stone',
  center: 'Clearing',
}
