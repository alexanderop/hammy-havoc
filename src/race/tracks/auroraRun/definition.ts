import type { Definition, Point, Span } from '../definition.ts'
// A low pass under the return straight, an uphill slalom, a high crossing
// and a diving left loop. All gameplay distances follow the ribbon, in metres.
const points: Point[] = [
  [0, 0, 112],
  [0, 0, 0],
  [12, 14, -93],
  [104, 42, -164],
  [224, 51, -159],
  [310, 25, -95],
  [320, -11, 11],
  [243, -22, 65],
  [163, 6, 36],
  [95, 60, -4],
  [0, 79, 0],
  [-104, 54, 30],
  [-197, 0, 12],
  [-287, -12, -12],
  [-351, 11, 45],
  [-330, 38, 127],
  [-223, 39, 165],
  [-159, 15, 244],
  [-180, 3, 342],
  [-122, 24, 408],
  [-24, 32, 390],
  [12, 8, 309],
  [0, 0, 211],
]
const skyRamp = 1002
const skyGate = skyRamp + 78
const pads = [
  [83, 0],
  [234, 7],
  [385, -7],
  [568, 5],
  [754, -6],
  [975, 0],
  [1150, 7],
  [1356, -6],
  [1540, 4],
  [1780, -5],
  [1965, 7],
  [2140, -7],
  [2285, 0],
].map(([d, x]) => ({ d, x }))
// Each row has one stacked pair. The opening row also covers both grid columns.
const gates = [
  [52, 0],
  [315, 8],
  [495, -8],
  [697, 0],
  [910, 8],
  [skyGate, -8],
  [1290, 0],
  [1490, -8],
  [1680, 8],
  [1900, -8],
  [2090, 0],
  [2220, 8],
].map(([d, double], i) => ({
  d,
  double,
  lanes: i === 0 ? [-9, -4.5, 0, 4.5, 9] : [-8, 0, 8],
}))

// Follow short racing lines, with a choice of routes on the wider straights.
// The order is also the index of the respawn timer in room snapshots.
const coins = [
  [10, -3.5, -3.5],
  [10, 3.5, 3.5],
  [15, 0, 0],
  [110, 0, 3],
  [110, -8, -6],
  [189, 4, 7],
  [260, -5, -1],
  [461, 6, 3],
  [527, -6, -8],
  [610, 3, 0],
  [720, -8, -6],
  [810, 6, 8],
  [852, -5, -2],
  [939, 6, 4],
  [1130, -5, -7],
  [1210, 2, 0],
  [1320, -3, -6],
  [1400, 8, 5],
  [1451, -6, -8],
  [1510, 7, 4],
  [1715, -2, -5],
  [1810, 4, 7],
  [1860, -6, -3],
  [1990, 0, 3],
  [2045, -7, -5],
  [2170, 3, 6],
  [2250, 0, 0],
  [2320, -7, -4],
].flatMap(([start, from, to]) =>
  [0, 1, 2].map((i) => ({ d: start + 11 * i, x: from + ((to - from) * i) / 2 })),
)
const ramps = [353, skyRamp, 1572]
const openEdges: Span[] = [
  [403, 545],
  [960, 1090],
  [1620, 1730],
]
// The two illuminated induction tunnels reward close racing.
const fluxZones: Span[] = [
  [563, 763],
  [1950, 2100],
]

export const aurora: Definition = {
  id: 'aurora-run',
  name: 'Aurora Run',
  theme: 'orbit',
  difficulty: 4,
  version: 1,
  tip: 'Glide over the crossing and steer left for the floating double box.',
  points,
  banking: 0.82,
  layout: () => ({
    pads,
    coins,
    gates,
    ramps,
    gliders: [skyRamp],
    openEdges,
    fluxZones,
    breaks: [],
    widths: [],
    strips: [],
    presses: [],
    sections: [
      { name: 'Launch', d: 0 },
      { name: 'High crossing', d: skyRamp },
      { name: 'Crystal bend', d: 1430 },
      { name: 'Home stretch', d: 2100 },
    ],
  }),
}
