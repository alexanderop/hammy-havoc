import type * as T from 'three'
import type { Cover } from '../cover'
import type { Block } from '../../arena'
import { Shapes } from '../../shapes'

const navy = '#18223d'
const steel = '#516689'
const brass = '#ffae25'
const amber = '#ffe468'
const mint = '#66fff1'
const paint = [
  { wall: '#cc4e15', rib: '#ff8230', light: amber },
  { wall: '#036b80', rib: '#11afb3', light: mint },
]

// Corner castings, frame and roof share the block's collision envelope.
// Leave the side walls slightly recessed so the ribs never extend into a lane.
function freight(s: Shapes, lights: Shapes, block: Block, tier: number, tiers: number) {
  const { x, z, w, d, h } = block
  const height = h / tiers
  const y = (tier + 0.5) * height
  const roof = y + height / 2
  const { wall, rib, light } = paint[(Number(x * z > 0) + tier) % 2]
  s.box(x, y, z, w - 0.13, height - 0.14, d - 0.13, wall)
  s.box(x, roof - height + 0.063, z, w, 0.126, d, navy)
  s.box(x, roof - 0.08, z, w, 0.16, d, steel)
  for (const side of [-1, 1]) {
    const edgeX = x + side * (w / 2 - 0.09)
    for (const end of [-1, 1]) {
      const edgeZ = z + end * (d / 2 - 0.09)
      s.box(edgeX, y - 0.08, edgeZ, 0.18, height - 0.42, 0.18, navy)
      lights.box(edgeX, roof - 0.225, edgeZ, 0.18, 0.13, 0.18, light)
    }
    // Sliding doors with a pair of steel locking rods on each end.
    const doorZ = z + side * (d / 2 - 0.048)
    s.box(x, y, doorZ, 0.065, height - 0.3, 0.07, navy)
    for (const k of [-1, 1]) {
      const rodX = x + k * w * 0.27
      s.box(rodX, y, doorZ, 0.068, height - 0.32, 0.074, steel)
      s.box(rodX, y - height * 0.19, doorZ, 0.31, 0.07, 0.094, '#d7e2e8')
    }
    const ribs = Math.ceil(d / 0.58)
    for (let j = 1; j < ribs; j++) {
      s.box(
        x + side * (w / 2 - 0.044),
        y,
        z - d / 2 + (j * d) / ribs,
        0.075,
        height - 0.42,
        0.155,
        rib,
      )
    }
    // Striped destination plates are legible from either direction.
    const plateX = x + side * (w / 2 - 0.018)
    const plateZ = z - side * (d / 2 - 1.03)
    s.box(plateX, y, plateZ, 0.024, height * 0.44, 1.52, navy)
    for (let j = -1; j <= 1; j++) {
      lights.box(
        plateX + side * 0.012,
        y,
        plateZ + j * 0.36,
        0.011,
        height * 0.31,
        0.17,
        light,
      ).rotation.x = 0.32
    }
  }
}

function platform(s: Shapes, lights: Shapes, block: Block) {
  const { x, z, w, d, h } = block
  const lip = Math.sign(z) * (d / 2 - 0.05)
  s.box(x, (h - 0.075) / 2, z, w, h - 0.075, d, navy)
  s.box(x, h - 0.0375, z - Math.sign(z) * 0.05, w, 0.075, d - 0.1, steel)
  s.box(x, h - 0.0375, z + lip, w - 0.96, 0.075, 0.1, navy)
  for (const side of [-1, 1]) {
    lights.box(x + side * (w / 2 - 0.24), h - 0.0375, z + lip, 0.48, 0.075, 0.1, amber)
  }
}

// Place the entire crane beyond the play boundary, including the suspended load.
function gantry(s: Shapes, lights: Shapes, x: number, z: number) {
  for (const sign of [-1, 1]) {
    const post = x + 12 * sign
    s.box(post, 5, z, 0.95, 22, 1.5, brass)
    s.box(post, 1, z, 1.38, 4, 1.85, navy)
    s.box(post - sign * 2.45, 10.6, z, 0.5, 7.3, 0.72, '#c96a21').rotation.z = (sign * Math.PI) / 4
    lights.box(post, 16.3, z, 0.45, 0.55, 0.45, '#ff5441')
    s.box(x, 14.6 + sign, z, 32, 0.54, 1.8, brass)
  }
  for (let j = 0; j < 20; j++) {
    s.box(x - 15.2 + j * 1.6, 14.6, z, 0.26, 2.4, 0.67, steel).rotation.z = (j % 2 ? 1 : -1) * 0.675
  }
  s.box(x, 13.4, z, 6, 0.54, 2.1, navy)
  lights.box(x, 13.1, z, 4.4, 0.15, 2, mint)
  const load = new Shapes()
  load.box(0, 0, 0, 6, 2.65, 2.4, paint[1].wall)
  for (let j = -5; j <= 5; j++) load.box(j * 0.52, 0, 0, 0.18, 2.35, 2.55, paint[1].rib)
  const cables = new Shapes()
  for (const sign of [-1, 1]) cables.box(sign * 2.3, -0.5, 0, 0.085, 1, 0.085, navy)
  return { load, cables, x, z }
}

/** Containers for any arrangement of blocks. The cranes need the open lanes of the yard itself. */
export function containers(scene: T.Scene, s: Shapes, blocks: Block[]) {
  const lights = new Shapes()
  dress(s, lights, blocks)
  lights.lights(scene)
}
function dress(s: Shapes, lights: Shapes, blocks: Block[]) {
  for (const block of blocks) {
    if (block.kind === 'step') {
      platform(s, lights, block)
      continue
    }
    const tiers = block.h >= 4 ? 2 : 1
    for (let tier = 0; tier < tiers; tier++) freight(s, lights, block, tier, tiers)
  }
}

export function switchyardScenery(
  scene: T.Scene,
  s: Shapes,
  blocks: Block[],
  radius: number,
  cover: Cover[],
) {
  const cranes: ((time: number, hp: number[]) => void)[] = []
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const lights = new Shapes()
  dress(s, lights, blocks)
  // Inlaid tracks stop at the edge of the central capture markings.
  for (const end of [-1, 1]) {
    const rig = gantry(s, lights, -end * radius * 0.28, end * (radius + 4.5))
    const cargo = rig.load.finish(scene),
      ropes = rig.cables.finish(scene)
    ropes.position.set(rig.x, 13.4, rig.z)
    const power = cover.findIndex(
      ({ block, material }) => material === 'reactor' && Math.sign(block.z) === end,
    )
    let down: boolean | undefined,
      released = -Infinity
    cranes.push((time, hp) => {
      const failed = hp[power] === 0
      if (failed && down === false && motion) released = time
      down = failed
      const t = failed ? Math.min(1, time - released) : 0
      const drop = 6.98 * Math.min(1, t * t * 1.6)
      const bounce = t > 0.8 ? Math.sin((t - 0.8) * Math.PI * 5) * 0.24 : 0
      cargo.position.set(rig.x, 8.35 - drop + bounce, rig.z)
      ropes.scale.y = 13.4 - cargo.position.y - 1.3
    })
    const length = radius - 7
    const center = end * (radius - length / 2)
    s.box(0, 0.002, center, 2.45, 0.004, length, navy)
    for (let i = 0.4; i < length; i += 0.84)
      s.box(0, 0.006, end * (7 + i), 2.18, 0.007, 0.205, steel)
    for (const side of [-1, 1]) {
      s.box(side * 0.79, 0.012, center, 0.115, 0.012, length, '#bfcbcf')
      for (let i = 1; i < length; i += 3.2)
        lights.box(side * 1.43, 0.005, end * (7 + i), 0.11, 0.01, 1.3, amber)
    }
  }
  lights.lights(scene)
  return (time: number, hp: number[]) => {
    for (const update of cranes) update(time, hp)
  }
}
