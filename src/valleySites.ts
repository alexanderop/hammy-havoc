import type { Block, Point } from './arena.ts'
import { basinDepth, basinHeight } from './basinLayout.ts'
import { namedBlock } from './spatial.ts'

// Plot coordinates scale with the roads. Static scenery and room physics share this plan.
export function passport() {
  return { found: 0, toast: '', until: 0, color: '', spin: -100, log: -100 }
}
const cache = new Map<number, ReturnType<typeof plan>>()
export function valleySites(r: number) {
  let sites = cache.get(r)
  if (!sites) {
    sites = plan(r)
    cache.set(r, sites)
  }
  return sites
}
function plan(r: number) {
  const d = basinDepth(r)
  const plot = (u: number, v: number): Point => ({
    x: r * u,
    z: d * v,
    y: basinHeight(r * u, d * v, r),
  })
  const sky = [1, -1].map((k) => {
    const foot = plot(0.35 * k, 0.045 * k)
    return { foot, deck: { ...foot, y: 38 }, back: { ...foot, x: foot.x + 4 * k, y: 38 } }
  })
  const lab = plot(0.7, -0.31),
    mine = plot(-0.5, 0.75),
    wreck = plot(0.5, -0.75),
    gas = plot(0.76, 0.49),
    casino = plot(-0.46, 0.15),
    lake = plot(-0.65, 0.32),
    cave = plot(0.882, 0.61)
  const crabs = [
    { ...sky[0].deck, z: sky[0].deck.z + 4 },
    { ...lab, x: lab.x - 3 },
    { ...mine, y: mine.y + 8 },
  ]
  const signs = [1, -1].flatMap((k) => [0.07, 0.27, 0.54].map((a) => plot(0.9 * k, -k * a)))
  const meteors = [plot(0.9, -0.47), plot(-0.9, 0.47), plot(0.9, -0.25)]
  return { sky, lab, mine, wreck, gas, casino, lake, cave, crabs, signs, meteors }
}
export type Sites = ReturnType<typeof valleySites>

export function addSites(blocks: Block[], r: number) {
  const { sky, lab, mine, wreck, cave, gas } = valleySites(r)
  for (const { deck } of sky)
    blocks.push({ kind: 'island', ...deck, w: 14, d: 12, h: deck.y, bottom: deck.y - 3 })
  // Clear doorways on both ends. The eastern lab wall opens toward the tunnel.
  for (const site of [lab, wreck, cave, gas]) {
    const h = site.y + (site === cave ? 7 : 5)
    const kind = site === cave ? 'cave' : site === lab ? 'lab' : site === gas ? 'station' : 'wreck'
    for (const k of [-1, 1]) {
      if (site === gas) continue
      blocks.push({ kind, x: site.x, z: site.z + k * 4, w: 11, d: 1, h })
    }
    blocks.push({ kind, x: site.x, z: site.z, w: 11, d: 9, bottom: h - 0.8, h })
  }
  blocks.push({ id: 'mine-lift', kind: 'lift', x: mine.x, z: mine.z, w: 4, d: 4, h: mine.y + 0.1 })
}
export function liftHeight(base: number, t: number) {
  const cycle = t % 12
  const phase = Math.min(1, Math.max(0, Math.min(cycle - 2, 12 - cycle) / 4))
  return base + 0.1 + 7.9 * phase * phase * (3 - 2 * phase)
}
export function syncLift(blocks: Block[], t: number, base: number, id = 'mine-lift') {
  const block = namedBlock(blocks, id)
  if (block) block.h = liftHeight(base, t)
}
