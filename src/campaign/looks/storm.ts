import { courtyard } from '../../courtyard'
import type { MapLook, Scenery } from '../../mapLook'
import { stormAudio } from '../../maps/stormhold/audio'
import { coverMap } from '../../maps/stormhold/cover'
import { look as stormhold } from '../../maps/stormhold/look'
import { stormLight, thunderstorm } from '../../maps/stormhold/storm'
import { rainfall } from '../../maps/stormhold/weather'

const hsl = { h: 0, s: 0, l: 0 }
const { climate, grade, air } = stormhold

const front: Scenery = (scene, { radius, depth }, blocks) => {
  const clock = { value: 0 }
  const { sky, ambient, lightning } = stormLight(scene, clock, radius / 40)
  const cover = coverMap(blocks, radius, depth)
  const rain = rainfall(scene, cover, clock)
  const thunder = thunderstorm(scene, ambient, lightning)
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  return {
    sky,
    configure({ ultra, decoration }) {
      rain.set(motion ? (ultra ? 1 : decoration ? 0.7 : 0.3) : 0)
    },
    update(time, camera) {
      sky.dome.position.set(camera.position.x, 0, camera.position.z)
      clock.value = motion ? time : 0
      return thunder(time)
    },
    dispose() {
      cover.map.dispose()
      sky.texture.dispose()
    },
  }
}

/** Black cliffs above the sea, with rain and lightning. */
export const look: MapLook = {
  scenery: courtyard({
    kit: 1,
    sky: front,
    // Red sandstone becomes wet basalt. Only bright yellow trim keeps its warmth.
    tone(color) {
      color.getHSL(hsl)
      const { h, s, l } = hsl
      if (h > 0.1 && h < 0.16 && s > 0.8) return
      color.setHSL(0.6, s * 0.22, l * 0.62)
    },
    roof: '#4a6f94',
    wash(c, size) {
      c.globalCompositeOperation = 'saturation'
      c.globalAlpha = 0.82
      c.fillStyle = '#7f8894'
      c.fillRect(0, 0, size, size)
      c.globalCompositeOperation = 'multiply'
      c.globalAlpha = 0.85
      c.fillStyle = '#6b7787'
      c.fillRect(0, 0, size, size)
    },
  }),
  grade,
  ...(climate && { climate }),
  air,
  audio: (ctx, output) => stormAudio(ctx, output, () => 0),
  footing: 'stone',
  deck: 'stone',
  debris: 'stone',
  walls: 'stone',
  center: 'Black court',
  far: 360,
  nightfall: true,
}
