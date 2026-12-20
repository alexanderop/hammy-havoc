import { coverSync } from '../sim/destruction.ts'
import { escortMode } from '../matchRules.ts'
import { rail } from './bloomworks/definition.ts'
import { pt, trace, add, sub, len, type Point } from '../arena.ts'
import { GroundNavigation } from '../navigation.ts'
import { rides } from '../vehicles.ts'
import { rangerFit } from '../rangerFit.ts'
import type { Layout } from './compiler.ts'

// These are the more expensive authoring checks, kept out of the match loop.
export function inspectLayout(layout: Layout) {
  const intact = inspectGeometry(layout)
  let breached = { blocks: layout.blocks, routes: intact.routes }
  if (layout.cover.length > 0) {
    const blocks: Layout['blocks'] = layout.blocks.slice()
    if (layout.blocks.basin) blocks.basin = layout.blocks.basin
    if (layout.blocks.basinRadius) blocks.basinRadius = layout.blocks.basinRadius
    if (layout.blocks.suspended) blocks.suspended = true
    coverSync(blocks, layout.cover)(layout.cover.map(() => 0))
    const after = inspectGeometry({ ...layout, blocks }, intact.exposed)
    breached = { blocks, routes: after.routes }
    for (const issue of after.issues)
      if (!intact.issues.includes(issue)) intact.issues.push('After destruction · ' + issue)
  }
  return { issues: intact.issues, routes: intact.routes, breached }
}

function inspectGeometry(layout: Layout, baseline?: Set<string>) {
  const { blocks, identity, vehicles, flags, starts, pads } = layout
  const nav = new GroundNavigation(layout, blocks)
  const issues = new Set<string>(),
    exposed = new Set<string>()
  const routes = []
  for (const [i, start] of starts.entries()) {
    const goal = identity.mode === escortMode ? rail(0) : (flags?.flags[1 - (i % 2)].home ?? pt())
    const path = nav.route(start, goal)
    if (!path) issues.add('No ground route from start ' + (i + 1))
    else if (i < identity.players) routes.push([start, ...path])
    if (i < identity.players) {
      for (let j = i + 1; j < identity.players; j++) {
        if ((flags || identity.mode === escortMode) && j % 2 === i % 2) continue
        const delta = sub(starts[j], start),
          distance = len(delta)
        if (
          !distance ||
          trace(
            add(start, pt(0, rangerFit.camera)),
            add(pt(), delta, 1 / distance),
            blocks,
            distance,
          ) >= distance
        )
          exposed.add('Exposed starts ' + (i + 1) + ' and ' + (j + 1))
      }
    }
  }
  for (const v of vehicles) {
    const r = rides[v.kind].radius
    for (const z of [v.home.z, v.home.z - 2 * Math.cos(v.face)]) {
      if (
        blocks.some(
          (b) =>
            Math.abs(v.home.x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r && !b.bottom,
        )
      )
        issues.add('Blocked ' + rides[v.kind].name + ' bay')
    }
  }
  function supported(p: Point, r: number) {
    const top = add(p, pt(0, 0.65))
    return (
      Math.abs(
        trace(top, pt(0, -1), blocks, 1, r) -
          (0.65 - (p.y === 0 && !blocks.basin && !blocks.basinRadius && !blocks.suspended ? 0 : r)),
      ) < 0.055
    )
  }
  for (const [i, pad] of pads.entries()) {
    if (!supported(pad.p, 0.42)) issues.add('Obstructed pickup ' + (i + 1))
    if (
      layout.definition.architecture === 'freight' &&
      [pt(0.9), pt(-0.9), pt(0, 0, 0.9), pt(0, 0, -0.9)].some((d) => !supported(add(pad.p, d), 0))
    )
      issues.add('Unstable pickup ' + (i + 1))
  }
  for (const [i, p] of starts.entries())
    if (!supported(p, 0.42)) issues.add('Unsupported start ' + (i + 1))
  for (const b of blocks) {
    // Perimeter walls sit outside the court with the inner face flush to its edge.
    if (b.kind === 'rim') {
      const gap =
        b.w > b.d ? Math.abs(b.z) - b.d / 2 - layout.depth : Math.abs(b.x) - b.w / 2 - layout.radius
      if (Math.abs(gap) > 0.001) issues.add('Perimeter wall misses the court edge')
      continue
    }
    // Boundary arches anchor into the outer cliffs. Their deck may extend past the play area.
    if (
      b.kind !== 'arch' &&
      (Math.abs(b.x) + b.w / 2 > layout.radius + 0.001 ||
        Math.abs(b.z) + b.d / 2 > layout.depth + 0.001)
    )
      issues.add('Structure crosses the boundary')
  }
  // Some flag and valley starts have intentional long sightlines. Keep those
  // layouts playable while still rejecting any new exposure after a breach.
  for (const line of exposed)
    if (baseline ? !baseline.has(line) : !flags && layout.definition.theme !== 'basin')
      issues.add(line)
  return { issues: [...issues], routes, exposed }
}
