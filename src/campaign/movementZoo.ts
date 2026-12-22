import { pt, type Block, type Point } from '../arena.ts'
import type { ArenaDefinition } from '../maps/definition.ts'
import { reach } from '../maps/reach.ts'
import type { Mission, Sign, Station } from './mission.ts'

// Every size a map is built from, side by side. Exhibits line both sides of a street.
const edge = 58
const bay = { x: 39, w: 34, d: 46 }
const north = 0,
  south = Math.PI
const m = (n: number) => String(Math.round(n * 100) / 100) + ' m'

const blocks: Block[] = []
const signs: Sign[] = []
function box(x: number, z: number, w: number, d: number, h: number, extra: Partial<Block> = {}) {
  blocks.push({ x, z, w, d, h, ...extra })
}
/** Hangs over an exhibit and faces the street. */
function label(text: string, x: number, y: number, z: number) {
  signs.push({ text, at: pt(x, y, z), yaw: z < 0 ? north : south })
}
function station(title: string, hint: string, x: number, side: 1 | -1): Station {
  return {
    title,
    hint,
    gate: pt(x, 0, side * 10),
    yaw: side < 0 ? north : south,
    zone: { x, z: side * (9 + bay.d / 2), w: bay.w, d: bay.d },
  }
}

for (const side of [-1, 1]) for (const x of [-19.5, 19.5]) box(x, side * 34, 1.6, bay.d - 2, 3.4)

for (const [i, [h, how]] of (
  [
    [reach.step, 'Walk up'],
    [1, 'Jump'],
    [reach.jump, 'Highest jump'],
    [2.5, 'Too high · Fly'],
    [6, 'Fly'],
  ] as const
).entries()) {
  const x = -bay.x + (i - 2) * 6
  box(x, -26, 5, 8, h)
  label(how + ' · ' + m(h), x, h + 1.1, -22)
}

for (const [i, [gap, how]] of (
  [
    [reach.run, 'Run'],
    [reach.sprint, 'Sprint'],
    [reach.dash, 'Jump and dash'],
  ] as const
).entries()) {
  const x = (i - 1) * 10
  box(x, -20, 6, 10, 2)
  box(x, -25 - gap - 5, 6, 10, 2)
  label(how + ' · ' + m(gap), x, 6.4, -25 - gap)
}

/** Launch speeds the arenas use, and a deck each one reaches. */
export const launches = [
  { up: 10, deck: 1.5, far: 6 },
  { up: 14, deck: 3.2, far: 7 },
  { up: 18, deck: 5.4, far: 8 },
] as const
for (const [i, { up, deck, far }] of launches.entries()) {
  const x = bay.x + (i - 1) * 10
  box(x, -20, 3, 3, 0.16, { kind: 'board', launch: { x: 0, y: up, z: -12 } })
  box(x, -20 - far - 3, 6, 6, deck)
  label('Launch ' + up + ' · deck ' + m(deck), x, deck + 1.4, -20 - far)
}

for (const [i, [h, what]] of (
  [
    [1, 'Shoot over it ducked'],
    [1.6, 'Shoot over it standing'],
    [2, 'Hides you ducked'],
    [2.8, 'Hides you standing'],
  ] as const
).entries()) {
  const x = -bay.x + (i - 1.5) * 8
  box(x, 26, 5, 1.6, h)
  label(what + ' · ' + m(h), x, h + 1.1, 25)
}

for (const [i, width] of [reach.door, 2, 3, 4].entries()) {
  const x = -15 + i * 6.4
  box(x, 20, 0.8, 1.2, 4)
  box(x + 0.8 + width, 20, 0.8, 1.2, 4)
  label((i ? 'Door · ' : 'Tightest door · ') + m(width), x + 0.4 + width / 2, 4.8, 19.3)
}
for (const [i, [bottom, how]] of (
  [
    [2.8, 'Walk under'],
    [2, 'Duck under'],
    [1.8, 'Too low'],
  ] as const
).entries()) {
  const x = (i - 1) * 9
  box(x, 38, 6, 6, bottom + 0.8, { bottom })
  label(how + ' · ' + m(bottom), x, bottom + 1.7, 35)
}

for (const [i, distance] of [7, 13, 20, 30, 40].entries()) {
  const x = bay.x + (i - 2) * 5.6
  box(x, 11 + distance, 1.6, 1.6, 2.8)
  label(distance + ' m', x, 3.8, 10 + distance)
}

const start = pt(0, 0, 4)
export const zooStations: Station[] = [
  station('Ledges', 'How high can you step, jump and fly?', -bay.x, -1),
  station('Gaps', 'Land on the far deck. Start from the near edge.', 0, -1),
  station('Launch pads', 'Run onto a pad and steer to the deck.', bay.x, -1),
  station('Cover', 'What each height hides, standing and ducked.', -bay.x, 1),
  station('Doors and ceilings', 'The tightest fit, and what feels good in a fight.', 0, 1),
  station('Distances', 'Aliens fight best between 7 and 13 m.', bay.x, 1),
]

const arena: ArenaDefinition = {
  id: 'movement-zoo',
  name: 'Movement Zoo',
  version: 1,
  preview: 'map0.webp',
  backdrop: 'isles.webp',
  look: 'zoo',
  accent: '#ffa331',
  modes: [0],
  flagInset: 6,
  features: { onFoot: true },
  roster: 1,
  radius: () => edge,
  depth: (radius) => radius,
  terrain: () => structuredClone(blocks),
  pickups() {
    /* Nothing to collect. */
  },
  starts: (): Point[] => [{ ...start }],
}

export const movementZoo: Mission = {
  id: 'movement-zoo',
  title: 'Movement Zoo',
  brief: 'Every size a map is built from. Walk up to an exhibit, or pause to jump between them.',
  arena,
  start,
  squads: [],
  objectives: [],
  stations: zooStations,
  signs,
}
