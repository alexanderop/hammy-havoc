export const ctfMode = 2
export const invasionMode = 3
export const deathmatchMode = 4
export const fiestaMode = 5
export const escortMode = 6
export const oddballMode = 7
export const isTeamMode = (mode: number) =>
  mode === oddballMode || mode === ctfMode || mode === deathmatchMode || mode === escortMode
export const modes = [
  'Free for All',
  'Zone Control',
  'Capture the Flag',
  'Invasion',
  'Team Deathmatch',
  'Fiesta',
  'Escort',
  'Oddball',
]
// The host fixes the roster for the entire round. Humans replace bots in those
// slots, so a connection change never moves cover or changes the play area.
export const minPlayers = 2
export const maxPlayers = 8
export const defaultPlayers = 4

export function rostersFor(mode: number) {
  const sizes: number[] = []
  const teams = isTeamMode(mode)
  for (let n = teams ? 4 : minPlayers; n <= maxPlayers; n += teams ? 2 : 1) sizes.push(n)
  return sizes
}
