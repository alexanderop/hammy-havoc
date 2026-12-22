import { pt, type Block } from '../arena.ts'
import type { ArenaDefinition } from '../maps/definition.ts'
import { missionStarts, type Mission, type Squad } from './mission.ts'

const south = Math.PI
const landing: Squad = {
  ground: {
    forward: [{ x: 1, z: 18.5, w: 40, d: 7 }],
    fallback: [{ x: 0, z: 16.8, w: 50, d: 4 }],
    laststand: [{ x: 0, z: 16, w: 54, d: 2 }],
  },
  members: [
    // One looks away and one naps, so the first meeting is on the player's terms.
    { kind: 'squeaker', at: pt(-6, 0, 18), yaw: -0.5 },
    { kind: 'squeaker', at: pt(9, 0, 18.4), yaw: 0.4, asleep: true },
  ],
}
// Forward, fallback and last stand. Each loss buys the player some ground.
const yard: Squad = {
  ground: {
    forward: [{ x: 0, z: -1.5, w: 30, d: 11 }],
    fallback: [{ x: 0, z: -9, w: 34, d: 8 }],
    laststand: [{ x: 0, z: -14.8, w: 48, d: 5 }],
  },
  members: [
    { kind: 'alpha', at: pt(-2, 0, -4.5), yaw: south },
    { kind: 'squeaker', at: pt(-8, 0, -1.4), yaw: south },
    { kind: 'squeaker', at: pt(4.5, 0, -1), yaw: south },
    { kind: 'squeaker', at: pt(-13.5, 0, -4), yaw: 2.3 },
    { kind: 'squeaker', at: pt(11, 0, -4), yaw: -2.3 },
  ],
}
// Lighting the beacon calls help for both sides. The first drop teaches the
// shield, the second one the charge, in a strip with room to step aside.
const strip = [{ x: 8, z: -25, w: 40, d: 7 }]
const drop: Omit<Squad, 'members'> = {
  summoned: true,
  ground: { forward: strip, fallback: strip, laststand: [{ x: 18, z: -25, w: 18, d: 7 }] },
}
const wall: Squad = {
  ...drop,
  members: [
    { kind: 'bulwark', at: pt(11, 0, -26), yaw: -Math.PI / 2 },
    { kind: 'squeaker', at: pt(15, 0, -23.4), yaw: -Math.PI / 2 },
    { kind: 'squeaker', at: pt(16.5, 0, -27), yaw: -Math.PI / 2 },
  ],
}
const brute: Squad = {
  ...drop,
  members: [
    { kind: 'crusher', at: pt(9, 0, -22.5), yaw: -Math.PI / 2 },
    { kind: 'squeaker', at: pt(16, 0, -26), yaw: -Math.PI / 2 },
  ],
}
const squads = [landing, yard, wall, brute]
// Off the gate's axis, so the yard cannot see the landing and the player can plan.
const start = pt(15, 0, 26.5)
const beacon = pt(-13, 0, -25)

function terrain() {
  const blocks: Block[] = []
  const box = (x: number, z: number, w: number, d: number, h: number, kind?: Block['kind']) =>
    blocks.push(kind ? { x, z, w, d, h, kind } : { x, z, w, d, h })
  // Two ridges split the arena into landing, yard and exit. Each has one gate.
  box(-18, 13, 24, 2, 8, 'rock')
  box(15, 13, 30, 2, 8, 'rock')
  box(-11, -19, 38, 2, 8, 'rock')
  box(21.5, -19, 17, 2, 8, 'rock')
  // Landing cover.
  box(-12, 20, 4, 3, 1.6)
  box(8, 21, 5, 2.4, 1.6)
  // The player's side of the killing zone.
  box(-3, 7.6, 5, 1.8, 1.4)
  box(-14, 5, 3, 3, 2.4)
  box(8, 5.5, 4, 2.4, 1.4)
  // The squad's side stays low. Cover that hides a short alien also hides the fight.
  box(-9, -3.4, 5, 1.4, 1)
  box(3.5, -3.2, 5, 1.4, 1)
  box(-15.5, -8.5, 4, 3, 1.1)
  box(9.5, -9, 4, 1.6, 1)
  box(-4, -11.6, 6, 1.4, 1)
  // Tall pillars break lines of sight and give both sides something to circle.
  box(-3.2, 0.6, 1.8, 1.8, 4.5, 'rock')
  box(9.4, 0.4, 1.8, 1.8, 4.5, 'rock')
  box(1.6, -8.2, 2, 2, 4.5, 'rock')
  // The flanking lane, with a reward for finding it.
  box(17, -0.5, 1.6, 17, 3.6)
  box(24, -7.5, 4, 3, 2)
  // A ledge overlooking the yard.
  box(-25, -1, 8, 9, 1.65)
  for (let step = 1; step < 7; step++)
    box(-25, 3.5 + (6.5 - step) * 0.52, 4, 0.52, (1.65 * step) / 7, 'step')
  // Past the last gate.
  box(4, -25, 4, 3, 1.6)
  return blocks
}

const arena: ArenaDefinition = {
  id: 'first-contact',
  name: 'First Contact',
  version: 1,
  preview: 'map1.webp',
  backdrop: 'map1.webp',
  look: 'ember',
  accent: '#ffc850',
  modes: [0],
  flagInset: 6,
  roster: 1 + squads.reduce((count, squad) => count + squad.members.length, 0),
  features: { onFoot: true },
  radius: () => 30,
  depth: (radius) => radius,
  terrain,
  pickups(place) {
    place('refill', -2, 10.5)
    place('shotgun', 23, 2)
    place('striker', -25, -1)
    // Supplies for the last stand.
    place('refill', -19, -23)
    place('shotgun', -20, -27)
  },
  starts: () => missionStarts(squads, start),
}

export const firstContact: Mission = {
  id: 'first-contact',
  title: 'First Contact',
  chapter: 2,
  brief:
    'Squeakers have landed in the canyon, and something bigger gives the orders. Light the beacon.',
  arena,
  start,
  squads,
  objectives: [
    {
      kind: 'clear',
      squad: 0,
      title: 'Clear the landing',
      hint: 'Two Squeakers are on watch. One is asleep.',
      checkpoint: start,
    },
    {
      kind: 'leader',
      squad: 1,
      title: 'Drop the Alpha',
      hint: 'Squeakers are brave while their boss stands. Break its shield, then finish it.',
      checkpoint: pt(-3, 0, 16),
    },
    {
      kind: 'reach',
      at: beacon,
      label: 'Beacon',
      title: 'Light the beacon',
      hint: 'Go through the north gate. Squeakers without a boss scatter.',
      checkpoint: pt(-3, 0, 10.4),
    },
    {
      kind: 'clear',
      squad: 2,
      title: 'Hold the beacon',
      hint: 'A Bulwark dropped in. Get behind its shield, or shoot after it bashes.',
      checkpoint: pt(-16, 0, -25),
    },
    {
      kind: 'clear',
      squad: 3,
      title: 'Bring down the Crusher',
      hint: 'Jump its ground pound, sidestep the charge, then shoot its glowing back.',
      checkpoint: pt(-16, 0, -25),
    },
  ],
}
