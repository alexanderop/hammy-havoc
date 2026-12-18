import type { Scene } from 'three'
import type { Course } from './compiler'
import { landscape } from '../trackKit/landscape'
import { orbit } from '../orbit'
import { skyline } from '../skyline'
import { crystals } from '../crystals'
import { auroraSky } from './auroraRun/scenery'
import { meadow } from './sunflowerSpeedway/scenery'
import { lake } from './willowCreek/scenery'
import { forge } from './infernoFoundry/scenery'

type SetUp = (scene: Scene, track: Course) => (time: number, clock: number, final: boolean) => void
const landmarks = new Map<string, SetUp>([
  ['aurora-run', auroraSky],
  ['sunflower-speedway', meadow],
  ['willow-creek', lake],
  ['inferno-foundry', forge],
])
export function scenery(scene: Scene, track: Course) {
  const space = track.theme === 'orbit'
  const sky = space ? orbit(scene) : landscape(scene, track)
  if (space) crystals(scene, track)
  const flyBy = space ? skyline(scene, track) : undefined
  const update = landmarks.get(track.id)?.(scene, track)
  return { sky, flyBy, update }
}
