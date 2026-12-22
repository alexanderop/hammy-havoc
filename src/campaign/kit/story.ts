import type { CastId, Line } from '../cast.ts'
import type { Scene } from '../mission.ts'

/** Words for the HUD. Leave them out and the kit writes something sensible. */
type Words = {
  title?: string
  hint?: string
  /** Open the gate of these areas instead of the one the step happens in. */
  opens?: readonly string[]
}
type BossTraits = {
  name: string
  /** Squads it calls as it loses life, in map symbols. */
  calls?: readonly string[]
  /** Multiplies life and shield. 2 by default. */
  tough?: number
  /** Multiplies its size. 1.35 by default. */
  scale?: number
}
export type Step = Words &
  (
    | { do: 'say'; line: Line }
    | { do: 'cue'; change: Partial<Scene> }
    | { do: 'listen' }
    | { do: 'clear' | 'leader'; area: string }
    | { do: 'reach'; place: string }
    | { do: 'hold'; place: string; seconds: number; waves: readonly string[] }
    | { do: 'drop'; place: string; aliens: string }
    | ({ do: 'boss'; place: string; alien: string } & BossTraits)
  )
export type Story = {
  title: string
  /** Position on the mission board. */
  chapter: number
  /** One or two sentences on the mission board. */
  brief: string
  /** Title card: where and when. */
  place?: string
  script: readonly Step[]
}
export const story = (told: Story) => told

/** Over the radio. The step after it starts at once, so nobody waits for a line to end. */
export const say = (who: CastId, text: string): Step => ({ do: 'say', line: { who, text } })
/** Holds the story until the radio is quiet. Use it to let a big moment land. */
export const listen = (title: string, words: Words = {}): Step => ({
  do: 'listen',
  title,
  ...words,
})
/** Beat every alien drawn in an area. */
export const clear = (area: string, words: Words = {}): Step => ({ do: 'clear', area, ...words })
/** Only the Alpha has to fall. The rest lose heart. */
export const beatLeader = (area: string, words: Words = {}): Step => ({
  do: 'leader',
  area,
  ...words,
})
/** Walk to a mark. */
export const reach = (place: string, words: Words = {}): Step => ({ do: 'reach', place, ...words })
/** Aliens fall from the sky near a mark. Draw them with map symbols: 'B s s'. */
export const drop = (place: string, aliens: string, words: Words = {}): Step => ({
  do: 'drop',
  place,
  aliens,
  ...words,
})
/** Changes the scene when the next step begins: the lights, the mothership or the Sunseed. */
export const cue = (change: Partial<Scene>): Step => ({ do: 'cue', change })
/** One big enemy falls near a mark, with a name and a health bar. */
export const boss = (
  place: string,
  alien: string,
  traits: BossTraits,
  words: Words = {},
): Step => ({ do: 'boss', place, alien, ...traits, ...words })
/** Survive at a mark while waves drop in. */
export const hold = (
  place: string,
  seconds: number,
  waves: readonly string[],
  words: Words = {},
): Step => ({ do: 'hold', place, seconds, waves, ...words })
