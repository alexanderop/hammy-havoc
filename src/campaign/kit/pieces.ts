type Piece = {
  rows: readonly string[]
  roof?: number
  light?: number
  back?: 'north' | 'east' | 'south' | 'west'
}

// Rooms worth building twice. A map places one with `piece: hangar`, turns it with
// `turn: 90` and draws its own aliens on top. Doorways are plain floor in the outer wall,
// so two pieces that share a wall connect by themselves.
const all = {
  /** A tall bay with a wide door to the south and a way on to the north. */
  hangar: {
    roof: 6.8,
    light: 0.8,
    rows: [
      '#########..#########',
      '#v................v#',
      '#..................#',
      '#...==........==...#',
      '#...==........==...#',
      '#..................#',
      'D........--........D',
      '#...-..........-...#',
      '#..................#',
      '#..oo..........oo..#',
      '#..oo..........oo..#',
      '#..................#',
      '#v................v#',
      '########....########',
    ],
  },
  /** Tight, with two bends to hide behind. Runs from south to north. */
  corridor: {
    roof: 4.2,
    light: 0.6,
    rows: [
      '####..####',
      '#v......v#',
      '#........#',
      '#..#######',
      '#........#',
      '#v.....o.#',
      '#######..#',
      '#........#',
      '#.o.....v#',
      '#...#..###',
      '####..####',
    ],
  },
  /** The round command room at the end of a ship. The only way in is from the south. */
  bridge: {
    roof: 5.6,
    light: 0.75,
    rows: [
      '######################',
      '###v..............v###',
      '#....................#',
      '#....--........--....#',
      '#....................#',
      '#......I......I......#',
      '#....................#',
      '#..oo............oo..#',
      '#....................#',
      '##..................##',
      '###v..............v###',
      '##########..##########',
    ],
  },
  /** Open to the sky, with a gate wide enough for a buggy to the west, the east and the south. */
  camp: {
    rows: [
      '######################',
      '#....................#',
      '#..==............==..#',
      '#..=......--......=..#',
      '#......I......I......#',
      '......................',
      '......................',
      '......................',
      '......................',
      '#....--......--......#',
      '#..oo............oo..#',
      '#....................#',
      '#########....#########',
    ],
  },
} as const satisfies Record<string, Piece>
export type PieceName = keyof typeof all
export const pieces: Record<PieceName, Piece> = all
