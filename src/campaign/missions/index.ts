import { firstContact } from '../firstContact.ts'
import { buildMission } from '../kit/build.ts'
import type { Story } from '../kit/story.ts'
import type { Mission } from '../mission.ts'

// A folder with a map.txt is a mission. Nothing else has to be registered.
const maps = import.meta.glob<string>('./*/map.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const stories = import.meta.glob<Story>('./*/story.ts', { import: 'default', eager: true })

export type Drawn = { id: string; map: string; story: Story | undefined }
export const drawn: readonly Drawn[] = Object.entries(maps).map(([path, map]) => {
  const [, id] = path.split('/')
  return { id, map, story: stories['./' + id + '/story.ts'] }
})

export const missions: readonly Mission[] = [
  firstContact,
  ...drawn.map(({ id, map, story }) => buildMission(id, map, story).mission),
].sort((a, b) => (a.chapter ?? 99) - (b.chapter ?? 99))

export const missionAfter = ({ id }: Mission): Mission | undefined =>
  missions[missions.findIndex((other) => other.id === id) + 1]
