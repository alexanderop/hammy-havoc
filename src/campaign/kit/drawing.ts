import type { AlienKind } from '../alien.ts'
import { pieces, type PieceName } from './pieces.ts'

/** Metres along one side of a tile. */
export const tile = 2
export const looks = [
  'desert',
  'isles',
  'neon',
  'frost',
  'storm',
  'forest',
  'freight',
  'shore',
] as const
export type Look = (typeof looks)[number]

type Tile = {
  symbol: string
  name: string
  /** For the workshop palette. */
  group: 'Ground' | 'Cover' | 'Aliens' | 'Story'
  color: string
  /** `meek` never fights. `body` has been dead since before the player came. */
  alien?: { kind: AlienKind; asleep?: boolean; meek?: boolean; body?: boolean }
}
/** Every symbol a map can use. North is up, and the player starts at the bottom. */
export const tiles = [
  { symbol: '.', name: 'Floor', group: 'Ground', color: '#d98e5a' },
  { symbol: '#', name: 'Cliff · blocks everything', group: 'Ground', color: '#7a2f22' },
  { symbol: '+', name: 'Platform · 1.6 m up', group: 'Ground', color: '#e8b27a' },
  { symbol: '/', name: 'Stairs · next to a platform', group: 'Ground', color: '#f3cf9f' },
  { symbol: 'X', name: 'Gate · opens when this area is done', group: 'Ground', color: '#ffb43c' },
  {
    symbol: 'x',
    name: 'Rubble · lies there once the story shuts it',
    group: 'Ground',
    color: '#8a6a52',
  },
  { symbol: '~', name: 'Sea · nobody can cross it', group: 'Ground', color: '#2f9fc4' },
  { symbol: 'v', name: 'Vent · aliens crawl out of it', group: 'Ground', color: '#6d7f93' },
  { symbol: 'D', name: 'Alien door · aliens come through it', group: 'Ground', color: '#c2562f' },
  { symbol: '-', name: 'Low cover · aliens see over it', group: 'Cover', color: '#b5653a' },
  { symbol: 'o', name: 'Crate · hides you when you duck', group: 'Cover', color: '#9c4a2c' },
  { symbol: '=', name: 'Container · full height', group: 'Cover', color: '#5e3a3f' },
  { symbol: 'I', name: 'Pillar · something to circle', group: 'Cover', color: '#8f3a28' },
  {
    symbol: 's',
    name: 'Squeaker',
    group: 'Aliens',
    color: '#4fae8a',
    alien: { kind: 'squeaker' },
  },
  {
    symbol: 'z',
    name: 'Squeaker, asleep',
    group: 'Aliens',
    color: '#397a66',
    alien: { kind: 'squeaker', asleep: true },
  },
  { symbol: 'A', name: 'Alpha', group: 'Aliens', color: '#8b52d6', alien: { kind: 'alpha' } },
  { symbol: 'B', name: 'Bulwark', group: 'Aliens', color: '#5fc4d6', alien: { kind: 'bulwark' } },
  { symbol: 'C', name: 'Crusher', group: 'Aliens', color: '#5a6788', alien: { kind: 'crusher' } },
  {
    symbol: 'K',
    name: 'Stalker on a tower',
    group: 'Aliens',
    color: '#b0304c',
    alien: { kind: 'stalker' },
  },
  { symbol: 'k', name: 'Empty tower to jump to', group: 'Aliens', color: '#7c4a4f' },
  { symbol: 'n', name: 'Nibbler', group: 'Aliens', color: '#e8638f', alien: { kind: 'nibbler' } },
  {
    symbol: 'u',
    name: 'Nibbler, asleep',
    group: 'Aliens',
    color: '#a34866',
    alien: { kind: 'nibbler', asleep: true },
  },
  {
    symbol: 'i',
    name: 'Infected · gets up again if a Nibbler reaches it',
    group: 'Aliens',
    color: '#c06bb0',
    alien: { kind: 'infected' },
  },
  {
    symbol: 'f',
    name: 'Frightened Squeaker · never fights',
    group: 'Aliens',
    color: '#8fd8bd',
    alien: { kind: 'squeaker', meek: true },
  },
  {
    symbol: '%',
    name: 'Fallen Squeaker · a sign of a fight',
    group: 'Aliens',
    color: '#4a5a55',
    alien: { kind: 'squeaker', body: true },
  },
  { symbol: 'O', name: 'Sunseed core · 6 m of space', group: 'Story', color: '#ffb229' },
  { symbol: 'P', name: 'Player start', group: 'Story', color: '#57e0ff' },
  { symbol: '@', name: 'Checkpoint for this area', group: 'Story', color: '#3aa7d8' },
  { symbol: 'b', name: 'Parked buggy · 6 m of space', group: 'Story', color: '#ffcb66' },
  { symbol: 'r', name: 'Ammo and grenades', group: 'Story', color: '#8dff7a' },
  ...Array.from({ length: 9 }, (_, i) => ({
    symbol: String(i + 1),
    name: 'Mark ' + (i + 1) + ' · a place or a weapon',
    group: 'Story' as const,
    color: '#ffe261',
  })),
] satisfies Tile[]
const bySymbol = new Map<string, Tile>(tiles.map((entry) => [entry.symbol, entry]))
export const tileOf = (symbol: string) => bySymbol.get(symbol)

export const ways = ['north', 'east', 'south', 'west'] as const
export type Way = (typeof ways)[number]
export const turns = [0, 90, 180, 270] as const
export type Turn = (typeof turns)[number]

/** One fight's worth of map. Without `at`, areas stack from north to south. */
export type Area = {
  name: string
  rows: string[]
  /** Tiles from the west and north edges of the map. */
  at?: { col: number; row: number }
  /** The reusable room it started from. `rows` already holds the finished drawing. */
  piece?: PieceName
  turn?: Turn
  /** Metres from the floor to the ceiling. */
  roof?: number
  /** 1 is daylight and 0 is as dark as it gets. */
  light?: number
  /** Where its squad gives ground to. North when left out. */
  back?: Way
}
export type Drawing = {
  look: Look
  /** What fills the space between and around the areas. */
  outside: 'cliff' | 'sea'
  /** Wild Nibblers and Infected fight every other alien as well. */
  brood: 'loyal' | 'wild'
  /** What each digit stands for: a weapon to pick up, or a place for the story. */
  marks: Record<string, string>
  areas: Area[]
}
/** Room under the ceiling for a pilot to jump, and below the top of the walls. */
export const roofs = { min: 3.6, max: 7 }

const header = /^([a-z]+|[1-9]):\s*(\S.*)$/
const divider = /^==\s*(\S.*)$/
export const slug = /^[a-z][a-z0-9-]*$/
/** Floor drawn over a piece. A dot there keeps whatever the piece has. */
const erase = '_'

export const pieceNames = Object.keys(pieces).filter((name): name is PieceName =>
  Object.hasOwn(pieces, name),
)
/** Quarter turns clockwise. */
export function rotate(rows: readonly string[], turn: Turn) {
  let result = [...rows]
  for (let quarter = 0; quarter < turn / 90; quarter++)
    result = Array.from(result[0] ?? '', (_, col) =>
      result
        .map((row) => row[col])
        .reverse()
        .join(''),
    )
  return result
}
export const pieceRows = (name: PieceName, turn: Turn = 0) => rotate(pieces[name].rows, turn)
/** A new area with everything the piece brings along. */
export function pieceArea(name: string, piece: PieceName, turn: Turn = 0): Area {
  const { rows: _, ...settings } = pieces[piece]
  return { name, piece, turn, ...settings, rows: pieceRows(piece, turn) }
}

/** Reads one `key: value` line under an area's name. Returns what is wrong with it. */
function configure(area: Area, key: string, value: string) {
  const amount = Number(value)
  switch (key) {
    case 'at': {
      const [col, row, more] = value.split(/[\s,]+/).map(Number)
      if (!(col >= 0) || !(row >= 0) || !Number.isInteger(col + row) || more !== undefined)
        return 'write at: 12 30 for 12 tiles from the west and 30 from the north'
      area.at = { col, row }
      return
    }
    case 'piece': {
      const piece = pieceNames.find((name) => name === value)
      if (!piece)
        return 'there is no piece called ' + value + '. Pick from ' + pieceNames.join(', ')
      Object.assign(area, pieceArea(area.name, piece))
      return
    }
    case 'turn': {
      const turn = turns.find((option) => option === amount)
      if (turn === undefined) return 'turn a piece by 90, 180 or 270'
      if (!area.piece) return 'name the piece before turning it'
      area.turn = turn
      area.rows = pieceRows(area.piece, turn)
      return
    }
    case 'roof': {
      if (!(amount >= roofs.min && amount <= roofs.max))
        return 'a roof is between ' + roofs.min + ' and ' + roofs.max + ' m high'
      area.roof = amount
      return
    }
    case 'light': {
      if (!(amount >= 0 && amount <= 1)) return 'light goes from 0 to 1'
      area.light = amount
      return
    }
    case 'back': {
      const back = ways.find((way) => way === value)
      if (!back) return 'a squad falls back ' + ways.join(', ')
      area.back = back
      return
    }
    default: {
      return 'an area has no setting called ' + key
    }
  }
}

/** Reads a map file. Mistakes come back as sentences, so one typo never hides the next. */
export function readDrawing(text: string) {
  const problems: string[] = []
  const drawing: Drawing = {
    look: 'desert',
    outside: 'cliff',
    brood: 'loyal',
    marks: {},
    areas: [],
  }
  let drawn = 0
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trimEnd()
    const where = 'Line ' + (index + 1) + ': '
    if (!line) continue
    const area = divider.exec(line)
    if (area) {
      const [, name] = area
      if (!slug.test(name)) problems.push(where + 'name an area with small letters and dashes')
      if (drawing.areas.some((other) => other.name === name))
        problems.push(where + 'there are two areas called ' + name)
      drawing.areas.push({ name, rows: [] })
      drawn = 0
      continue
    }
    const current = drawing.areas.at(-1)
    const setting = header.exec(line)
    if (current && setting && drawn === 0) {
      const mistake = configure(current, setting[1], setting[2])
      if (mistake) problems.push(where + mistake)
      continue
    }
    if (current) {
      for (const symbol of new Set(line))
        if (!bySymbol.has(symbol) && !(current.piece && symbol === erase))
          problems.push(where + 'no tile is drawn with ' + symbol)
      const tidy = Array.from(line, (symbol) =>
        bySymbol.has(symbol) || symbol === erase ? symbol : '.',
      )
      if (!current.piece) current.rows.push(tidy.join('').replaceAll(erase, '.'))
      else if (current.rows[drawn] === undefined || tidy.length > current.rows[drawn].length)
        problems.push(where + 'this does not fit on the ' + current.piece)
      else
        current.rows[drawn] = Array.from(current.rows[drawn], (under, col) => {
          const over = tidy[col] ?? '.'
          return over === erase ? '.' : over === '.' ? under : over
        }).join('')
      drawn++
      continue
    }
    if (!setting) {
      problems.push(where + 'start the map with a line like == yard')
      continue
    }
    const [, key, value] = setting
    if (key === 'look') {
      const look = looks.find((name) => name === value)
      if (look) drawing.look = look
      else problems.push(where + 'pick a look: ' + looks.join(', '))
    } else if (key === 'outside') {
      if (value === 'sea' || value === 'cliff') drawing.outside = value
      else problems.push(where + 'outside is cliff or sea')
    } else if (key === 'brood') {
      if (value === 'wild' || value === 'loyal') drawing.brood = value
      else problems.push(where + 'the brood is loyal or wild')
    } else if (/[1-9]/.test(key)) drawing.marks[key] = value
    else problems.push(where + 'unknown setting ' + key)
  }
  if (drawing.areas.length === 0) problems.push('The map is empty')
  return { drawing: squared(drawing), problems }
}

/** A map without a single `at` is one column of areas, all as wide as the widest. */
export const isStacked = ({ areas }: Drawing) => areas.every(({ at }) => !at)
const filler = ({ outside }: Drawing): string => (outside === 'sea' ? '~' : '#')
const widest = (rows: readonly string[]) => Math.max(1, ...rows.map((row) => row.length))

/** Fills short rows, so a drawing never has to be padded by hand. */
function squared(drawing: Drawing): Drawing {
  const width = isStacked(drawing) ? widest(drawing.areas.flatMap(({ rows }) => rows)) : 0
  const areas = drawing.areas.map((area) => {
    const own = width || widest(area.rows)
    return { ...area, rows: area.rows.map((row) => row.padEnd(own, filler(drawing))) }
  })
  return { ...drawing, areas }
}

/** An area and the tiles it covers on the whole map. */
export type Plot = Area & { col: number; row: number; w: number; h: number }

/** Neighbours may share a wall. A wall gives way to floor, and floor to whatever stands on it. */
const weight = (symbol: string) => (symbol === '#' || symbol === '~' ? 0 : symbol === '.' ? 1 : 2)

/** Puts every area in its place. An area without `at` goes right below the one before it. */
export function arrange(drawing: Drawing) {
  const problems: string[] = []
  let below = { col: 0, row: 0 }
  const plots = drawing.areas.map((area): Plot => {
    const { col, row } = area.at ?? below
    const plot = { ...area, col, row, w: area.rows[0]?.length ?? 1, h: area.rows.length }
    below = { col, row: row + plot.h }
    return plot
  })
  const width = Math.max(1, ...plots.map(({ col, w }) => col + w))
  const height = Math.max(1, ...plots.map(({ row, h }) => row + h))
  const empty = filler(drawing)
  const cells = Array.from({ length: height }, () => Array.from({ length: width }, () => empty))
  const owner = new Map<string, Plot>()
  for (const plot of plots)
    for (const [y, line] of plot.rows.entries())
      for (const [x, symbol] of Array.from(line).entries()) {
        const col = plot.col + x,
          row = plot.row + y
        const key = col + ',' + row
        const other = owner.get(key)
        const under = cells[row][col]
        const rim = (area: Plot) =>
          col === area.col ||
          row === area.row ||
          col === area.col + area.w - 1 ||
          row === area.row + area.h - 1
        // Only outer walls and the doorways in them can belong to two areas.
        const shared = !other || (rim(plot) && rim(other))
        if (other && !shared && weight(symbol) > 0 && weight(under) > 0)
          problems.push(plot.name + ' lies on top of ' + other.name)
        if (!other || weight(symbol) > weight(under)) {
          cells[row][col] = symbol
          owner.set(key, plot)
        } else if (shared && weight(symbol) === 2 && symbol !== under)
          problems.push(plot.name + ' lies on top of ' + other.name)
      }
  return { plots, width, height, grid: cells.map((line) => line.join('')), problems, owner }
}

export function printDrawing({ look, outside, brood, marks, areas }: Drawing) {
  const lines = ['look: ' + look]
  if (outside !== 'cliff') lines.push('outside: ' + outside)
  if (brood !== 'loyal') lines.push('brood: ' + brood)
  for (const [digit, meaning] of Object.entries(marks)) lines.push(digit + ': ' + meaning)
  for (const { name, rows, at, piece, turn, roof, light, back } of areas) {
    lines.push('', '== ' + name)
    const base = piece && pieces[piece]
    if (at) lines.push('at: ' + at.col + ' ' + at.row)
    if (piece) lines.push('piece: ' + piece)
    if (turn) lines.push('turn: ' + turn)
    if (roof !== undefined && roof !== base?.roof) lines.push('roof: ' + roof)
    if (light !== undefined && light !== base?.light) lines.push('light: ' + light)
    if (back && back !== base?.back) lines.push('back: ' + back)
    const under = piece && pieceRows(piece, turn)
    if (!under) lines.push(...rows)
    else if (under.join('\n') !== rows.join('\n'))
      lines.push(
        ...rows.map((row, y) =>
          Array.from(row, (symbol, x) =>
            symbol === under[y][x] ? '.' : symbol === '.' ? erase : symbol,
          ).join(''),
        ),
      )
  }
  return lines.join('\n') + '\n'
}
