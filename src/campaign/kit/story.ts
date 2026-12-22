import type { CastId, Line } from '../cast.ts'
import type { SetPiece } from '../../detail.ts'
import type { Noise, Scene } from '../mission.ts'

/** Words for the HUD. Leave them out and the kit writes something sensible. */
type Words = {
  title?: string
  hint?: string
  /** Open the gate of these areas instead of the one the step happens in. */
  opens?: readonly string[]
  /** Close the gates of these areas and let their rubble come down. */
  shuts?: readonly string[]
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
    | { do: 'listen'; seconds?: number }
    | { do: 'clear' | 'leader'; area: string }
    | { do: 'reach' | 'collect'; place: string }
    | { do: 'act'; name: string }
    | { do: 'noise'; noise: Noise }
    | { do: 'refill'; area: string; aliens: string }
    | { do: 'any'; branches: readonly Branch[] }
    | { do: 'escape'; place: string; seconds: number }
    | { do: 'hold'; place: string; seconds: number; waves: readonly string[] }
    | { do: 'drop'; place: string; aliens: string }
    | ({ do: 'boss'; place: string; alien: string } & BossTraits)
  )
/** One of several goals the player can take in any order. Its own steps still run in order. */
export type Branch = { name: string; steps: readonly Step[] }
export type Story = {
  title: string
  /** Position on the mission board. */
  chapter: number
  /** One or two sentences on the mission board. */
  brief: string
  /** Title card: where and when. */
  place?: string
  /** Picture on the mission board, from `public/art`. Without it the look picks one. */
  preview?: string
  script: readonly Step[]
  /** Models that make a place special. None of them are drawn on the map. */
  props?: readonly PropPlan[]
}
type Pose = {
  /** Metres above the floor. */
  y?: number
  /** Degrees around the vertical axis. At zero the front looks south. */
  turn?: number
  /** Degrees. Positive tips the front down. */
  tilt?: number
  scale?: number
  /** East to west, north to south and up, in metres. Without it everybody walks through. */
  solid?: readonly [width: number, depth: number, height: number]
  /** Leaves this much room to walk below something solid. */
  above?: number
  /** Shows up when this act begins. Only for things that are not solid. */
  act?: number
}
export type PropPlan = Pose & { model: SetPiece; area: string; col: number; row: number }
/** Puts a model on a tile, counted from the north-west corner of an area. Halves are fine. */
export const prop = (
  model: SetPiece,
  area: string,
  col: number,
  row: number,
  pose: Pose = {},
): PropPlan => ({ model, area, col, row, ...pose })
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

/** Nothing happens for a while. Fear needs room. */
export const quiet = (seconds: number, title: string, words: Words = {}): Step => ({
  do: 'listen',
  seconds,
  title,
  ...words,
})
/** A chapter inside the mission. It gets a title card and `&act=2` starts there. */
export const act = (name: string): Step => ({ do: 'act', name })
/** Walk up to a mark and pick up what glows there. */
export const collect = (place: string, words: Words = {}): Step => ({
  do: 'collect',
  place,
  ...words,
})
/** Several goals in any order. Finished ones stay finished after a fall. */
export const anyOrder = (branches: readonly Branch[], words: Words = {}): Step => ({
  do: 'any',
  branches,
  ...words,
})
export const branch = (name: string, steps: readonly Step[]): Branch => ({ name, steps })
/**
 * Puts new aliens into an area the player has been to before, or close to a mark. After refilling an
 * area, `clear` means the new squad.
 */
export const refill = (area: string, aliens: string): Step => ({ do: 'refill', area, aliens })
/** Something the player hears but does not see, when the next step begins. */
export const hear = (noise: Noise): Step => ({ do: 'noise', noise })
/** Get to a mark before the clock runs out. Too slow counts as a fall. */
export const escape = (place: string, seconds: number, words: Words = {}): Step => ({
  do: 'escape',
  place,
  seconds,
  ...words,
})
