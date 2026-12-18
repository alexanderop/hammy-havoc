import { row, type Definition, type Point, type Span } from '../definition.ts'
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
export const finalJump = 2304
const skyRamp = 1002
const skyGate = skyRamp + 78
const pads = [
  [83, 0],
  [234, 7],
  [458, -7],
  [568, 5],
  [754, -6],
  [975, 0],
  [1106, 6],
  [1356, -6],
  [1540, 4],
  [1744, -12],
  [1820, -13],
  [1965, 7],
  [2140, -7],
  [2285, 0],
].map(([d, x]) => ({ d, x }))
const gates = [
  row(52, 0, true),
  row(565),
  { ...row(skyGate, -8), lanes: [-8, 0], aerial: true },
  { ...row(1810), lanes: [11, 15] },
]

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
  [610, 4, 6],
  [720, 5, 1],
  [810, 6, 8],
  [852, -5, -2],
  [939, 6, 4],
  [1130, 6, 7],
  [1210, 2, 0],
  [1320, -3, -6],
  [1400, 8, 5],
  [1451, -6, -8],
  [1510, 7, 4],
  [1715, -9, -12],
  [1780, 11, 15],
  [1860, -10, -7],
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
  version: 3,
  tip: 'Glide left for two items or dive right for speed. At the fork take left for boosts, right for boxes.',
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
    widths: [[880, 1160, 16]],
    split: [1660, 1910],
    current: [434, 805],
    rides: [
      { start: 608, end: 740, x: -7, kind: 'rail' },
      { start: 1204, end: 1342, x: 10, kind: 'wall' },
    ],
    kickers: [
      { d: 488, x: 5 },
      { d: 592, x: -7 },
      { d: 790, x: 5 },
      { d: 1180, x: 9 },
      { d: finalJump, x: 0, final: true },
    ],
    strips: [],
    presses: [
      { d: 1986, x: -6, phase: 0 },
      { d: 2076, x: 6, phase: 2.2 },
    ],
    sections: [
      { name: 'Launch', d: 0 },
      { name: 'Tidal rush', d: 420 },
      { name: 'High crossing', d: skyRamp },
      { name: 'Crystal bend', d: 1430 },
      { name: 'Twin tails', d: 1660 },
      { name: 'Reactor', d: 1930 },
      { name: 'Home stretch', d: 2100 },
    ],
  }),
}
