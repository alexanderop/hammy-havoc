import { clearLandings, plan, row, type Definition } from '../definition.ts'
export const willow: Definition = {
  id: 'willow-creek',
  name: 'Willow Creek',
  theme: 'lake',
  difficulty: 2,
  version: 2,
  tip: 'Boost through the muddy left lane. Jump the bridge or take the green plank on the right.',
  banking: 0.36,
  points: [
    [0, 0, 105],
    [0, 0, -15],
    [-81, 4, -125],
    [-65, 8, -227],
    [36, 11, -271],
    [146, 9, -219],
    [232, 4, -235],
    [340, 3, -188],
    [355, 2, -79],
    [258, 1, -9],
    [146, 3, 40],
    [164, 11, 136],
    [303, 22, 195],
    [319, 13, 306],
    [208, 6, 375],
    [97, 2, 299],
    [-5, 1, 245],
  ],
  layout(length) {
    const orchard = 0.17,
      bridge = 0.455,
      falls = 0.715
    const route = plan(
      length,
      { Wharf: 0, Orchard: orchard, Bridge: bridge, Falls: falls },
      [0.13, 0.226, 0.33, 0.415, 0.55, 0.65, 0.77, 0.86, 0.935],
      [row(0.226 * length), row(0.415 * length, 8), row(0.77 * length)],
    )
    const b = bridge * length,
      f = falls * length
    route.widths.push([b - 28, b + 132, 10])
    route.openEdges.push([b, b + 113, 1], [f + 45, f + 115, -1])
    route.strips.push(
      { start: orchard * length, end: orchard * length + 83, x: -7, radius: 5, kind: 'mud' },
      { start: b, end: b + 110, x: 7, radius: 2.8, kind: 'shortcut' },
    )
    route.ramps.push(b + 30, f)
    route.breaks.push([b + 37, b + 56])
    route.gliders.push(f)
    route.pads.push({ d: f - 26, x: 1 })
    return clearLandings(route)
  },
}
