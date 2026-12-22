// Everyone who can speak in a mission. Add a character here, then use its key in a story.
type Character = {
  name: string
  color: string
  /** A hamster shows its helmet. Anyone else gets an initial. */
  skin?: number
  /** Pitch of the voice in Hz, and how gravelly it is from 0 to 1. */
  pitch: number
  growl: number
}
export const cast = {
  mochi: { name: 'Mochi', color: '#ffd45c', skin: 4, pitch: 360, growl: 0.05 },
  pip: { name: 'Pip', color: '#7fe0ff', skin: 2, pitch: 470, growl: 0.05 },
  alpha: { name: 'Alpha', color: '#c58bff', pitch: 118, growl: 0.75 },
  krag: { name: 'Krag', color: '#ff7ac0', pitch: 82, growl: 0.95 },
  squeaker: { name: 'Squeaker', color: '#ff8f7a', pitch: 620, growl: 0.05 },
} satisfies Record<string, Character>
export type CastId = keyof typeof cast
export const character = (id: CastId): Character => cast[id]

export type Line = { who: CastId; text: string }
/** Seconds a line stays up. Slow enough to read in the middle of a fight. */
export const spoken = ({ text }: Line) => Math.max(2.2, 1.1 + text.split(/\s+/).length * 0.34)
