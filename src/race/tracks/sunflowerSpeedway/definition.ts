import { clearLandings, plan, row, type Definition } from '../definition.ts'
export const sunflower: Definition = {
  id: 'sunflower-speedway',
  name: 'Sunflower Speedway',
  theme: 'meadow',
  version: 2,
  difficulty: 1,
  tip: 'Hold a long drift around the fields. Trick off the jump by the wheel.',
  banking: 0.29,
  points: [
    [0, 0, 100],
    [0, 0, -38],
    [45, 3, -143],
    [160, 9, -191],
    [277, 13, -135],
    [302, 8, -30],
    [224, 3, 76],
    [243, 6, 171],
    [340, 15, 259],
    [301, 18, 376],
    [161, 8, 426],
    [38, 2, 372],
    [-12, 0, 251],
  ],
  layout(length) {
    const field = 0.25,
      tunnel = 0.47,
      wheel = 0.86
    const route = plan(
      length,
      { Grid: 0, Sunflowers: field, Hill: tunnel, Wheel: wheel },
      [0.15, 0.28, 0.415, 0.57, 0.7, 0.81, 0.92],
      [row(0.31 * length), row(0.7 * length, 8)],
    )
    route.widths.push([field * length - 110, field * length + 115, 16])
    route.fluxZones.push([tunnel * length, tunnel * length + 110])
    route.ramps.push(0.35 * length, wheel * length)
    route.pads.push({ d: wheel * length - 24, x: 0 })
    return clearLandings(route)
  },
}
