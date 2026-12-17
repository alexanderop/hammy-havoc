import { compile, type Course } from './compiler.ts'
import { aurora } from './auroraRun/definition.ts'
import { sunflower } from './sunflowerSpeedway/definition.ts'
import { willow } from './willowCreek/definition.ts'
import { inferno } from './infernoFoundry/definition.ts'

export const tracks = [sunflower, willow, inferno, aurora].map((def) => compile(def))
const byId = new Map<string, Course>()
for (const track of tracks) {
  if (
    byId.has(track.id) ||
    !/^[a-z][a-z-]+$/.test(track.id) ||
    !Number.isSafeInteger(track.version) ||
    track.version < 1
  )
    throw new Error('Invalid circuit ' + track.id)
  byId.set(track.id, track)
}
export function course(id: string) {
  const track = byId.get(id)
  if (!track) throw new RangeError('Unknown circuit ' + id)
  return track
}
export const defaultCourse = course(aurora.id)
export const knownTrack = (id: string) => byId.has(id)
