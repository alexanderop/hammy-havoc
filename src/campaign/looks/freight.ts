import { courtyard } from '../../courtyard'
import type { MapLook } from '../../mapLook'
import { look as switchyard } from '../../maps/switchyard/look'
import { containers } from '../../maps/switchyard/scenery'

/** A container port at night. */
export const look: MapLook = {
  ...switchyard,
  scenery: courtyard({ kit: 2, cover: containers }),
  center: 'Loading bay',
}
