import { clearLandings, plan, row, type Definition } from '../definition.ts'
export const inferno: Definition = {
  id: 'inferno-foundry',
  name: 'Inferno Foundry',
  theme: 'forge',
  difficulty: 3,
  version: 2,
  tip: 'Dodge the striped presses and ride the orange conveyors into the furnace.',
  banking: 0.68,
  points: [
    [0, 0, 115],
    [0, 0, -25],
    [61, 12, -134],
    [34, 21, -232],
    [-75, 17, -267],
    [-162, 3, -202],
    [-245, 6, -222],
    [-287, 17, -315],
    [-206, 26, -395],
    [-34, 33, -405],
    [131, 30, -369],
    [224, 13, -258],
    [210, 1, -120],
    [295, 5, -11],
    [262, 18, 104],
    [147, 26, 138],
    [108, 19, 250],
    [18, 10, 306],
    [-48, 1, 232],
  ],
  layout(length) {
    const pistons = 0.21,
      furnace = 0.433,
      forge = 0.63,
      crater = 0.82
    const route = plan(
      length,
      { Grid: 0, Presses: pistons, Furnace: furnace, Smelter: forge, Crater: crater },
      [0.11, 0.18, 0.28, 0.36, 0.45, 0.54, 0.6, 0.72, 0.79, 0.87, 0.94],
      [row(0.18 * length), row(0.45 * length, -8), row(0.79 * length)],
    )
    for (const t of [pistons, forge]) {
      const d = t * length
      route.presses.push({ d, x: -5, phase: 0 }, { d: d + 55, x: 5, phase: 2.5 })
      route.strips.push({ start: d + 73, end: d + 144, x: -5, radius: 3.6, kind: 'belt' })
    }
    route.fluxZones.push([furnace * length, furnace * length + 184])
    route.ramps.push(0.33 * length, crater * length)
    route.gliders.push(crater * length)
    route.openEdges.push(
      [0.33 * length + 16, 0.39 * length],
      [crater * length, crater * length + 156],
    )
    return clearLandings(route)
  },
}
