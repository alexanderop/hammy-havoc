import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from 'three'

// A low pass under the return straight, an uphill slalom, a high crossing
// and a diving left loop. All gameplay distances follow the ribbon, in metres.
const curve = new CatmullRomCurve3(
  [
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
  ].map(([x, y, z]) => new Vector3(x, y, z)),
  true,
)
curve.arcLengthDivisions = 4096
export const length = curve.getLength()
export const width = 13
const count = 2048
const points = curve.getSpacedPoints(count)
const up = new Vector3(0, 1, 0)
const at = (i: number) => points[(i + count) % count]
export function wrap(d: number) {
  return ((d % length) + length) % length
}
export function gap(from: number, to: number) {
  return wrap(to - from + length / 2) - length / 2
}

function heading(i: number) {
  const dir = at(i + 5)
    .clone()
    .sub(at(i - 5))
  return Math.atan2(dir.x, -dir.z)
}
const frames = Array.from({ length: count }, (_, i) => {
  const angle = heading(i + 16) - heading(i - 16)
  const bend = Math.atan2(Math.sin(angle), Math.cos(angle)) / ((32 * length) / count)
  const forward = at(i + 2)
    .clone()
    .sub(at(i - 2))
    .normalize()
  const right = forward.clone().cross(up).normalize()
  const bank = Math.tanh(bend * 45) * 0.82
  right.applyAxisAngle(forward, bank)
  const normal = right.clone().cross(forward)
  const rotation = new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(right, normal, forward.negate()),
  )
  return { bend, rotation }
})
export function bendAt(d: number) {
  return frames[Math.floor((wrap(d) * count) / length) % count].bend
}
export function pose(d: number, x = 0, h = 0) {
  const u = (wrap(d) * count) / length
  const i = Math.floor(u) % count
  const a = u - Math.floor(u)
  const rotation = frames[i].rotation.clone().slerp(frames[(i + 1) % count].rotation, a)
  const position = points[i].clone().lerp(points[i + 1], a)
  if (x || h) position.add(new Vector3(x, h, 0).applyQuaternion(rotation))
  return { position, rotation }
}
export const grid = Array.from({ length: 8 }, (_, slot) => ({
  d: -5 - 7 * Math.floor(slot / 2) - (slot % 2) * 2,
  x: slot % 2 ? 3.5 : -3.5,
}))
export const skyRamp = 1002
export const skyGate = skyRamp + 78
export const pads = [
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
export const gates = [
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
export const coins = [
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
export const ramps = [353, skyRamp, 1572]
export const openEdges = [
  [403, 545],
  [960, 1090],
  [1620, 1730],
]
export function exposed(d: number) {
  const s = wrap(d)
  return openEdges.some(([start, end]) => s >= start && s <= end)
}

// The two illuminated induction tunnels reward close racing.
export const fluxZones = [
  [563, 763],
  [1950, 2100],
] as const
export function inFlux(d: number) {
  const s = wrap(d)
  return fluxZones.some(([start, end]) => s >= start && s <= end)
}
