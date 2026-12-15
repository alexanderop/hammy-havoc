import { compartments, ship, locks, hatchZ, podZ } from './shipLayout.ts'
import { pt, type Point } from './arena.ts'
import { basinHeight } from './basinLayout.ts'
import { basin, coast } from './catalog.ts'
import { arenaDepth, arenaRadius } from './roster.ts'

export const species = ['skitter', 'wraith', 'titan'] as const
export type Species = (typeof species)[number]
type Stage = {
  name: string
  target: Point
  enemies: { kind: Species; p: Point }[]
}
type Mission = { name: string; map: number; start: Point; stages: Stage[] }

// Coordinates are feet on the terrain, even for wraiths. Flight is applied
// when the wave spawns. The campaign always uses the four-player layout.
function locations(map: number) {
  const radius = arenaRadius(4, map)
  const ground = (x: number, z: number) => pt(x, map === basin ? basinHeight(x, z, radius) : 0, z)
  const stage = (
    name: string,
    x: number,
    z: number,
    enemies: [Species, number, number][],
  ): Stage => ({
    name,
    target: ground(x, z),
    enemies: enemies.map(([kind, ex, ez]) => ({ kind, p: ground(ex, ez) })),
  })
  return { ground, stage }
}

const cove = locations(coast)
const valley = locations(basin)
const end = arenaDepth(arenaRadius(4, basin), basin)
const neon = locations(2)

export const missions: Mission[] = [
  {
    name: 'Low Tide',
    map: coast,
    start: cove.ground(0, 26),
    stages: [
      // The first patrol leaves the beach gap open to the water.
      cove.stage('The Narrows', 1, 9, [
        ['skitter', -1.6, 15.2],
        ['skitter', 2.4, 13.4],
        ['skitter', -4.5, 9.5],
      ]),
      cove.stage('Mirror Pool', -1, -6, [
        ['skitter', 3, 0],
        ['skitter', -3.2, -1.5],
        ['wraith', 8, 1],
        ['skitter', 1.5, -4],
      ]),
      cove.stage('Relay Point', -1, -19.2, [
        ['skitter', -1.6, -15.7],
        ['wraith', 2.1, -12.7],
        ['skitter', -5.7, -18.2],
        ['skitter', 1.7, -18.6],
        ['wraith', -7.6, -20.8],
      ]),
    ],
  },
  {
    name: 'Dust Run',
    map: basin,
    start: valley.ground(0, end - 4),
    stages: [
      // One scout between the parked vehicles, a flier above the right bay.
      valley.stage('Sunrise Hill', 1, 38, [
        ['skitter', -0.5, end - 15],
        ['wraith', 1.6, end - 17.2],
        ['skitter', -6, 0.615 * end],
        ['skitter', 1, 0.52 * end],
      ]),
      valley.stage('Split Rock', 2, -12, [
        ['skitter', 0, 27.5],
        ['wraith', -10, 20],
        ['skitter', -6, 9],
        ['skitter', 3, 5],
        ['wraith', 13, -5],
      ]),
      valley.stage('North Outpost', 0, -end + 19, [
        ['skitter', 3, -22],
        ['skitter', -2.5, -20],
        ['wraith', -10, -25],
        ['wraith', 5, -0.59 * end],
        ['skitter', -4, -0.52 * end],
        ['titan', 0, -28],
      ]),
    ],
  },
  {
    name: 'Blackout',
    map: 2,
    start: neon.ground(26.5, 37.5),
    stages: [
      // Cross the eastern service lane. Its bottleneck near the sniper pad
      // gives way to a wide court with room to circle the last titan.
      neon.stage('Skyline Plaza', 30.3, 14.5, [
        ['skitter', 24.7, 27.1],
        ['wraith', 29, 25.2],
        ['skitter', 19.2, 22.8],
        ['skitter', 35, 20],
      ]),
      neon.stage('Junction Nine', 30.3, -15.5, [
        ['skitter', 30.3, 3.6],
        ['wraith', 34, 1.5],
        ['skitter', 23.8, 1.2],
        ['skitter', 27.1, -1.6],
        ['wraith', 37, -2.4],
        ['skitter', 30.1, -9],
      ]),
      neon.stage('Last Light', 26, -36, [
        ['skitter', 25.7, -23.2],
        ['skitter', 34.6, -24.3],
        ['wraith', 20, -25.6],
        ['wraith', 37.5, -29],
        ['skitter', 22, -32],
        ['skitter', 32, -34],
        ['titan', 29, -28.6],
      ]),
    ],
  },
]

export const rescueId = missions.length
const shipSquads: [Species, number, number][][] = [
  [
    ['skitter', -1.1, 79],
    ['skitter', 3.3, 75],
    ['wraith', -4.8, 70],
    ['skitter', -1, 65],
  ],
  [
    ['skitter', -5, 50],
    ['wraith', 5, 43],
    ['skitter', -5, 43],
    ['skitter', 7, 37],
  ],
  [
    ['wraith', -2, 18],
    ['skitter', 1, 21],
    ['skitter', 5, 14],
    ['skitter', -6, 9],
    ['wraith', 2, 6],
  ],
  [
    ['wraith', 6, -12],
    ['wraith', -8, -20],
    ['wraith', 9, -17],
  ],
  [
    ['skitter', 3, -41],
    ['skitter', -9, -44],
    ['wraith', -6, -46],
    ['titan', 1, -50],
    ['skitter', 4, -51],
  ],
  [
    ['skitter', -3, -71],
    ['wraith', 5, -75],
    ['skitter', 2, -69],
    ['wraith', -4, -79],
    ['skitter', 3, -78],
    ['titan', 0, -74],
  ],
]
missions.push({
  name: 'Starfall Rescue',
  map: ship,
  start: pt(0, 0, 87),
  stages: shipSquads.map((squad, n) => ({
    name: compartments[n],
    target: n < locks.length ? pt(locks[n], 0, hatchZ(n)) : pt(0, 0, podZ + 2.7),
    enemies: squad.map(([kind, x, z]) => ({ kind, p: pt(x, n === 4 && x === -9 ? 3.6 : 0, z) })),
  })),
})
