import { pt, type Block, type Point } from '../arena.ts'
import type { ArenaDefinition } from '../maps/definition.ts'
import {
  missionStarts,
  type Member,
  type Mission,
  type Squad,
  type Station,
  type Zone,
} from './mission.ts'

// Six bays off one central street. Each isolates a single behaviour, and the
// last one mixes them all.
const edge = 58
const street = 10
const start = pt(0, 0, 0)
const south = Math.PI
const north = 0

const zone = (x: number, z: number, w: number, d: number): Zone => ({ x, z, w, d })
const member = (
  kind: Member['kind'],
  x: number,
  z: number,
  yaw: number,
  asleep = false,
  y = 0,
): Member => ({ kind, at: pt(x, y, z), yaw, asleep })

const yard: Squad = {
  ground: {
    forward: [zone(-38.5, 27, 30, 11)],
    fallback: [zone(-38.5, 36, 32, 8)],
    laststand: [zone(-38.5, 47, 34, 9)],
  },
  members: [
    member('alpha', -38.5, 31, north),
    member('squeaker', -46, 27.5, north),
    member('squeaker', -31, 27.5, north),
    member('squeaker', -51, 32, 0.4),
    member('squeaker', -27, 32, -0.4),
  ],
}
const phalanx: Squad = {
  ground: {
    forward: [zone(0, 28, 28, 14)],
    fallback: [zone(0, 37, 28, 9)],
    laststand: [zone(0, 48, 30, 10)],
  },
  members: [
    member('bulwark', -4, 27, north),
    member('bulwark', 4.5, 28.5, north),
    member('squeaker', -5, 31, north),
    member('squeaker', 5, 32.5, north),
    member('squeaker', 0, 33, north),
  ],
}
const pair: Squad = {
  ground: {
    forward: [zone(38.5, 30, 30, 20)],
    fallback: [zone(38.5, 34, 30, 24)],
    laststand: [zone(38.5, 40, 30, 24)],
  },
  members: [member('crusher', 33, 38, north), member('crusher', 44, 41, north)],
}
const nest: Squad = {
  ground: {
    forward: [zone(-42.5, -34, 24, 30)],
    fallback: [zone(-42.5, -36, 24, 30)],
    laststand: [zone(-42.5, -40, 24, 26)],
  },
  members: Array.from({ length: 18 }, (_, index) => {
    const ring = index * 2.4
    const spread = 2 + (index % 5) * 1.9
    return member(
      'nibbler',
      -42.5 + Math.sin(ring) * spread,
      -36 + Math.cos(ring) * spread,
      ring,
      index % 3 !== 0,
    )
  }),
}
const nestPillars: Point[] = [pt(-50, 0, -24), pt(-35, 0, -25), pt(-51, 0, -45), pt(-34, 0, -46)]

const towers: Point[] = [
  pt(34, 3.2, -28),
  pt(51, 4.2, -31),
  pt(42.5, 3, -39),
  pt(33, 4.6, -47),
  pt(52, 3.6, -49),
  pt(43, 5, -53),
]
const range: Squad = {
  ground: { forward: [], fallback: [], laststand: [] },
  perches: towers,
  members: [
    member('stalker', towers[1].x, towers[1].z, south, false, towers[1].y),
    member('stalker', towers[3].x, towers[3].z, south, false, towers[3].y),
  ],
}
const balconies: Point[] = [pt(-21, 4, -50), pt(21, 4, -50), pt(-22, 3.4, -33), pt(22, 3.4, -33)]
const warband: Squad = {
  ground: {
    forward: [zone(0, -29, 44, 14)],
    fallback: [zone(0, -39, 44, 9)],
    laststand: [zone(0, -49, 36, 10)],
  },
  perches: balconies,
  members: [
    member('alpha', 0, -36, south),
    member('bulwark', -5, -29, south),
    member('squeaker', -6, -33, south),
    member('squeaker', 7, -31, south),
    member('squeaker', -14, -35, south),
    { ...member('crusher', 4, -46, south), reserve: true },
    member('stalker', balconies[1].x, balconies[1].z, south, false, balconies[1].y),
    ...Array.from({ length: 6 }, (_, index) => ({
      ...member('nibbler', -15 + (index % 3) * 1.6, -45 - Math.floor(index / 3) * 1.6, south),
      reserve: true,
    })),
  ],
}
const squads = [yard, phalanx, pair, nest, range, warband]

const southern = (x: number, w: number) => ({
  gate: pt(x, 0, 7),
  yaw: south,
  zone: zone(x, 34, w, 47),
})
const northern = (x: number, w: number) => ({
  gate: pt(x, 0, -7),
  yaw: north,
  zone: zone(x, -34, w, 47),
})
export const stations: Station[] = [
  {
    title: 'Squad',
    hint: 'Squeakers follow an Alpha. Drop the leader and watch the rest break.',
    squad: 0,
    ...southern(-38.5, 38),
  },
  {
    title: 'Bulwarks',
    hint: 'The shield only covers the front. Flank it, hit the gun hand or crack it with a charged Flux shot.',
    squad: 1,
    ...southern(0, 36),
  },
  {
    title: 'Crushers',
    hint: 'Bait the charge, step aside and shoot the glowing back. Kill one and the other goes wild.',
    squad: 2,
    ...southern(38.5, 38),
  },
  {
    title: 'Nibblers',
    hint: 'Most of them are asleep. Keep moving backwards once they are not.',
    squad: 3,
    ...northern(-42.5, 30),
  },
  {
    title: 'Stalkers',
    hint: 'The beam stops moving just before the shot. Break line of sight, then close in.',
    squad: 4,
    ...northern(42.5, 30),
  },
  {
    title: 'Warband',
    hint: 'Everything at once.',
    squad: 5,
    ...northern(0, 53),
  },
]

function terrain() {
  const blocks: Block[] = []
  const box = (x: number, z: number, w: number, d: number, h: number, kind?: Block['kind']) =>
    blocks.push(kind ? { x, z, w, d, h, kind } : { x, z, w, d, h })
  const wall = (x: number, z: number, w: number, d: number) => box(x, z, w, d, 8, 'rock')
  const pillar = (x: number, z: number, size = 2.2, h = 4.6) => box(x, z, size, size, h, 'rock')
  // A street-side wall with one gap per bay.
  const front = (z: number, gates: number[]) => {
    let from = -edge
    for (const gate of [...gates, edge + 3.5]) {
      const to = gate - 3.5
      if (to > from) wall((from + to) / 2, z, to - from, 2)
      from = gate + 3.5
    }
  }
  front(street, [-38.5, 0, 38.5])
  front(-street, [-42.5, 0, 42.5])
  for (const x of [-19, 19]) wall(x, 34.5, 2, 47)
  for (const x of [-27, 27]) wall(x, -34.5, 2, 47)

  // Squad. The proven yard: low cover on their side, pillars to circle.
  box(-38.5, 17.6, 5, 1.8, 1.4)
  box(-49, 19, 3.6, 2.2, 1.4)
  box(-28.5, 20, 3.6, 2.2, 1.4)
  pillar(-41, 24)
  pillar(-29, 25)
  pillar(-36, 35)
  for (const [x, z] of [
    [-46, 30],
    [-32, 30.5],
    [-51, 36],
    [-28, 38],
    [-42, 41],
    [-35, 46],
  ])
    box(x, z, 5, 1.4, 1)

  // Bulwarks. A wide middle and two side lanes, so there is always a way round.
  for (const x of [-10.5, 10.5]) box(x, 25, 1.4, 13, 3)
  box(0, 18, 6, 1.8, 1.4)
  for (const [x, z] of [
    [-6, 36],
    [6, 36.5],
    [0, 42],
    [-12, 44],
    [12, 44],
  ])
    box(x, z, 4.4, 1.4, 1)

  // Crushers. Open ground with a few things they cannot walk through.
  for (const [x, z] of [
    [30, 24],
    [47, 25],
    [38.5, 32],
    [29, 46],
    [49, 47],
  ])
    pillar(x, z, 3.2, 5)
  box(38.5, 17.5, 6, 1.8, 1.4)

  // Nibblers. Bare floor. The danger is how much of it they cover.
  for (const { x, z } of nestPillars) pillar(x, z, 2.6, 5)
  box(-42.5, -17.5, 5, 1.8, 1.2)

  // Stalkers. Towers to hop between, walls to hide behind on the way in.
  for (const { x, y, z } of towers) box(x, z, 3.2, 3.2, y, 'rock')
  for (const [x, z, w, d] of [
    [42.5, -18, 5, 1.6],
    [35, -21, 1.6, 5],
    [49, -23, 5, 1.6],
    [40, -31, 5, 1.6],
    [47, -40, 1.6, 6],
    [36, -39, 5, 1.6],
    [43, -46, 6, 1.6],
  ])
    box(x, z, w, d, 2.9)

  // Warband.
  for (const { x, y, z } of balconies) box(x, z, 4, 4, y, 'rock')
  box(0, -17.5, 6, 1.8, 1.4)
  for (const [x, z] of [
    [-13, -19],
    [13, -19],
  ])
    box(x, z, 4, 2, 1.4)
  pillar(-10, -26)
  pillar(10, -26)
  pillar(0, -31.5)
  pillar(-15, -41)
  pillar(15, -42)
  for (const [x, z] of [
    [-5.5, -31],
    [6, -34],
    [-10, -37],
    [12, -38.5],
    [0, -41],
    [-6, -49],
    [8, -51],
  ])
    box(x, z, 5, 1.4, 1)
  return blocks
}

const arena: ArenaDefinition = {
  id: 'proving-grounds',
  name: 'Proving Grounds',
  version: 1,
  preview: 'map1.webp',
  backdrop: 'map1.webp',
  look: 'ember',
  accent: '#ffc850',
  modes: [0],
  flagInset: 6,
  features: { onFoot: true },
  roster: 1 + squads.reduce((count, squad) => count + squad.members.length, 0),
  radius: () => edge,
  depth: (radius) => radius,
  terrain,
  pickups(place) {
    const rack = [
      'flux',
      'striker',
      'shotgun',
      'bloom',
      'sniper',
      'rocket',
      'dragon',
      'sword',
    ] as const
    for (const [index, kind] of rack.entries()) place(kind, -21 + index * 6, index % 2 ? 4.5 : -4.5)
    for (const x of [-30, 30]) place('refill', x, 0)
    // One crate inside every bay, close to the gate.
    for (const { gate, zone: bay } of stations) place('refill', bay.x + 7, gate.z > 0 ? 14 : -14)
  },
  starts: () => missionStarts(squads, start),
}

export const provingGrounds: Mission = {
  id: 'proving-grounds',
  title: 'Proving Grounds',
  arena,
  start,
  squads,
  objectives: [],
  stations,
}
