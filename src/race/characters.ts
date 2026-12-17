export const characters = ['ranger', 'hamcrab', 'princess', 'crab', 'zombie'] as const
export type Character = (typeof characters)[number]

export const characterNames = {
  ranger: 'Ranger',
  hamcrab: 'Hamcrab',
  princess: 'Princess Hamcrab',
  crab: 'Crab',
  zombie: 'Zombie Hamcrab',
}

export function savedCharacter(value: string | null): Character {
  return characters.find((id) => id === value) ?? 'ranger'
}
