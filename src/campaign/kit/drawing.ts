import type { AlienKind } from '../alien.ts'

/** Metres along one side of a tile. */
export const tile = 2
export const looks = ['desert', 'isles', 'neon'] as const
export type Look = (typeof looks)[number]

type Tile = {
  symbol: string
  name: string
  /** For the workshop palette. */
  group: 'Ground' | 'Cover' | 'Aliens' | 'Story'
  color: string
  alien?: { kind: AlienKind; asleep?: boolean }
}
/** Every symbol a map can use. North is up, and the player starts at the bottom. */
export const tiles = [
  { symbol: '.', name: 'Floor', group: 'Ground', color: '#d98e5a' },
  { symbol: '#', name: 'Cliff · blocks everything', group: 'Ground', color: '#7a2f22' },
  { symbol: '+', name: 'Platform · 1.6 m up', group: 'Ground', color: '#e8b27a' },
  { symbol: '/', name: 'Stairs · next to a platform', group: 'Ground', color: '#f3cf9f' },
  { symbol: 'X', name: 'Gate · opens when this area is done', group: 'Ground', color: '#ffb43c' },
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
  { symbol: 'O', name: 'Sunseed core · 6 m of space', group: 'Story', color: '#ffb229' },
  { symbol: 'P', name: 'Player start', group: 'Story', color: '#57e0ff' },
  { symbol: '@', name: 'Checkpoint for this area', group: 'Story', color: '#3aa7d8' },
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

/** One fight's worth of map. Areas stack from north to south. */
export type Area = { name: string; rows: string[] }
export type Drawing = {
  look: Look
  /** What each digit stands for: a weapon to pick up, or a place for the story. */
  marks: Record<string, string>
  areas: Area[]
}

const header = /^([a-z]+|[1-9]):\s*(\S.*)$/
const divider = /^==\s*(\S.*)$/
export const slug = /^[a-z][a-z0-9-]*$/

/** Reads a map file. Mistakes come back as sentences, so one typo never hides the next. */
export function readDrawing(text: string) {
  const problems: string[] = []
  const drawing: Drawing = { look: 'desert', marks: {}, areas: [] }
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
      continue
    }
    const current = drawing.areas.at(-1)
    if (current) {
      for (const symbol of new Set(line))
        if (!bySymbol.has(symbol)) problems.push(where + 'no tile is drawn with ' + symbol)
      current.rows.push(
        Array.from(line, (symbol) => (bySymbol.has(symbol) ? symbol : '.')).join(''),
      )
      continue
    }
    const setting = header.exec(line)
    if (!setting) {
      problems.push(where + 'start the map with a line like == yard')
      continue
    }
    const [, key, value] = setting
    if (key === 'look') {
      const look = looks.find((name) => name === value)
      if (look) drawing.look = look
      else problems.push(where + 'pick a look: ' + looks.join(', '))
    } else if (/[1-9]/.test(key)) drawing.marks[key] = value
    else problems.push(where + 'unknown setting ' + key)
  }
  if (drawing.areas.length === 0) problems.push('The map is empty')
  return { drawing: squared(drawing), problems }
}

/** Fills short rows with cliff, so a drawing never has to be padded by hand. */
function squared(drawing: Drawing): Drawing {
  const width = Math.max(1, ...drawing.areas.flatMap(({ rows }) => rows.map((row) => row.length)))
  const areas = drawing.areas.map(({ name, rows }) => ({
    name,
    rows: rows.map((row) => row.padEnd(width, '#')),
  }))
  return { ...drawing, areas }
}

export function printDrawing({ look, marks, areas }: Drawing) {
  const lines = ['look: ' + look]
  for (const [digit, meaning] of Object.entries(marks)) lines.push(digit + ': ' + meaning)
  for (const { name, rows } of areas) lines.push('', '== ' + name, ...rows)
  return lines.join('\n') + '\n'
}
