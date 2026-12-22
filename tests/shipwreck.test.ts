import { describe, expect, it } from 'vitest'
import { Game, input, pt, type Pilot, type Point } from '../src/game'
import { buildMission, inspectMission } from '../src/campaign/kit/build'
import { arrange, pieceArea, printDrawing, readDrawing } from '../src/campaign/kit/drawing'
import {
  anyOrder,
  branch,
  clear,
  collect,
  hold,
  prop,
  reach,
  story,
} from '../src/campaign/kit/story'
import {
  currentObjective,
  inside,
  missionPlayers,
  openTasks,
  type Mission,
} from '../src/campaign/mission'
import { drawn, missions } from '../src/campaign/missions'
import { GroundNavigation } from '../src/navigation'
import { angle, gap, toward } from '../src/sim/bots/routes'
import { rides } from '../src/vehicles'
import { playMission } from './missionBot'

const tick = 1 / 60
const shipwreck = missions.find(({ id }) => id === 'shipwreck')!

function play(mission: Mission, act = 1, seed = 7) {
  const options = { map: 1, mode: 0, level: 1, skin: 0, name: 'Ranger', room: '', online: false }
  const players = missionPlayers(mission)
  const game = new Game({ ...options, players }, mission.arena, seed, () => 0.5, mission)
  game.startAct(act)
  const { state } = game
  const { campaign } = state
  if (!campaign) throw new Error('Not a mission')
  const [player] = state.players
  const run = (seconds: number, each?: () => void) => {
    for (let n = 0; n < Math.round(seconds / tick); n++) {
      each?.()
      game.step(tick)
    }
  }
  const kill = (q: Pilot, kind: 'pulse' | 'melee' = 'pulse') => {
    const shot = { kind, start: { ...player.p }, end: { ...q.p }, id: 0, hit: -1, ko: false }
    game.shots.push(shot)
    q.shield = 0
    game.combat.damage(player, q, 9999, shot)
  }
  const kinds = (kind: string) => state.players.filter((p) => p.alien?.kind === kind)
  const fall = () => {
    player.immune = 0
    player.dead = 0.05
    run(0.2)
  }
  return { game, state, campaign, player, run, kill, kinds, fall }
}
/** A mission with one walled yard. `P` stays in the south. */
const yard = (rows: string, settings = '') =>
  buildMission('x', `look: shore\nbrood: wild\n${settings}\n== yard\nat: 0 0\n${rows}`).mission

describe('Shipwreck', () => {
  it.each([
    ['the cliff camp', 0, 2],
    ['the dune camp', 1, 2],
  ])('can be won with %s first', { timeout: 60_000 }, (_, first, seed) => {
    const { won, falls, report } = playMission(shipwreck, seed, { first })
    expect(won, report.join('\n')).toBe(true)
    expect(falls).toBeLessThan(6)
  })

  it.each([1, 2, 3, 4])('starts at act %i and comes back to its checkpoint after a fall', (act) => {
    const { campaign, player, run, fall } = play(shipwreck, act)
    run(0.1)
    expect(campaign.act?.number).toBe(act)
    const goal = campaign.objective
    const { checkpoint } = currentObjective(campaign)!
    expect(gap(player.p, checkpoint)).toBeLessThan(2)
    player.p = pt(player.p.x, 0, player.p.z + 1)
    fall()
    expect(campaign.objective).toBe(goal)
    expect(gap(player.p, checkpoint)).toBeLessThan(2)
    expect(player.dead).toBe(0)
  })

  it('keeps a finished camp and its cell after a fall', () => {
    const { campaign, player, state, run, fall } = play(shipwreck)
    player.immune = 999
    campaign.orders.skip = true
    run(0.1)
    campaign.orders.skip = true
    run(0.1)
    const [cliff, dunes] = openTasks(campaign)
    expect([cliff.done, dunes.done]).toEqual([2, 0])
    expect(campaign.taken).toEqual(['cliff cell'])
    const alive = state.players.filter((p) => p.alien && !p.dead).length
    fall()
    expect(openTasks(campaign).map(({ done }) => done)).toEqual([2, 0])
    expect(state.players.filter((p) => p.alien && !p.dead)).toHaveLength(alive)
    // Back at the camp it just took, not at the start of the island.
    const camp = campaign.mission.areas!.find(({ id }) => id === 'cliff')!
    expect(inside(player.p, camp.zone)).toBe(true)
  })

  it('shuts the ship in the dark and fills the rooms again', () => {
    const { campaign, game, state, player, run } = play(shipwreck, 3)
    player.immune = 999
    const door = () =>
      game.blocks.some((b) => b.kind === 'gate' && b.id?.startsWith('gate:hangar:'))
    run(0.1)
    expect(door()).toBe(true)
    expect(campaign.scene.lights?.['hangar']).toBeLessThan(0.1)
    const hangar = campaign.mission.areas!.find(({ id }) => id === 'hangar')!
    const crowd = () =>
      state.players.filter((p) => p.alien && !p.dead && inside(p.p, hangar.zone)).length
    expect(crowd()).toBe(0)
    while (currentObjective(campaign)?.title !== 'Cross the hangar') {
      campaign.orders.skip = true
      run(0.1)
    }
    run(0.1)
    expect(crowd()).toBeGreaterThan(10)
  })

  it('brings reinforcements through the walls and never puts anyone on the roof', () => {
    const { campaign, state, player, run } = play(shipwreck, 3)
    player.immune = 999
    while (currentObjective(campaign)?.kind !== 'hold') {
      campaign.orders.skip = true
      run(0.1)
    }
    const ways = new Set<string>()
    let highest = 0
    run(30, () => {
      for (const { alien, dead, p } of state.players) {
        if (!alien || dead || alien.since > 40) continue
        ways.add(alien.way)
        highest = Math.max(highest, p.y)
      }
    })
    expect([...ways].sort()).toEqual(['door', 'vent'])
    expect(highest).toBeLessThan(6)
  })

  it('lets the pack and the brood fight each other', () => {
    const { campaign, state, player, run } = play(shipwreck, 3)
    while (currentObjective(campaign)?.title !== 'Cross the hangar') {
      player.immune = 999
      campaign.orders.skip = true
      run(0.1)
    }
    run(0.1)
    const hangar = campaign.mission.areas!.find(({ id }) => id === 'hangar')!
    player.p = pt(hangar.zone.x, 0, hangar.zone.z - 11)
    const crew = state.players.filter((p) => p.alien && !p.dead && inside(p.p, hangar.zone))
    expect(new Set(crew.map(({ team }) => team))).toEqual(new Set([1, 2]))
    // The player only watches.
    run(14, () => (player.immune = 999))
    for (const team of [1, 2])
      expect(crew.filter((p) => p.team === team && p.dead).length).toBeGreaterThan(0)
    expect(player.kos).toBe(0)
  })

  it('gives a slow player another try instead of a dead end', () => {
    const { campaign, player, run } = play(shipwreck, 4)
    player.immune = 999
    run(39)
    expect(player.dead).toBe(0)
    run(1.5, () => (player.immune = 999))
    expect(player.dead).toBeGreaterThan(0)
    run(3)
    expect(player.dead).toBe(0)
    expect(campaign.age).toBeLessThan(2)
    expect(currentObjective(campaign)?.kind).toBe('escape')
  })

  it('can be escaped at the wheel, through whatever stands in the way', () => {
    const { game, campaign, state, player, run } = play(shipwreck, 4)
    const goal = currentObjective(campaign)
    if (goal?.kind !== 'escape') throw new Error('Act 4 starts with the escape')
    const [buggy] = [...state.vehicles].sort((a, b) => gap(a.p, player.p) - gap(b.p, player.p))
    player.p = pt(buggy.p.x + 2.6, 0, buggy.p.z)
    game.inputs[0].take = true
    run(0.1)
    expect(player.ride).toBeGreaterThanOrEqual(0)
    // One plan for the whole trip, taken wide enough that a slide never touches a wall.
    const way = new GroundNavigation(state, game.blocks).route(player.p, goal.at, 2.6)
    if (!way) throw new Error('No way through for a buggy')
    run(30, () => {
      if (currentObjective(campaign) !== goal) return
      while (way.length > 1 && gap(player.p, way[0]) < 5) way.shift()
      const yaw = toward(player.p, way[0])
      const turn = Math.abs(angle(yaw - buggy.yaw))
      Object.assign(game.inputs[0], { ...input(), yaw, forward: turn > 0.7 ? 0.45 : 1 })
    })
    expect(currentObjective(campaign)).not.toBe(goal)
    expect(campaign.falls).toBe(0)
    expect(state.players.filter((p) => p.alien?.wound.count && p.dead).length).toBeGreaterThan(0)
  })
})

const open = `
####################
#..................#
#..................#
#......n...........#
#..................#
#..................#
#..................#
#......i...........#
#..................#
#..................#
#..................#
#..................#
#........P.........#
####################`

describe('the infected', () => {
  it('gets up when a Nibbler reaches the body', () => {
    const { kinds, player, run, kill } = play(yard(open))
    player.immune = 999
    const [infected] = kinds('infected')
    const [nibbler] = kinds('nibbler')
    run(0.1)
    kill(infected)
    run(0.1)
    expect(infected.alien?.husk).toBeGreaterThan(0)
    // Out of reach, so nothing distracts it from the body.
    run(8, () => {
      player.immune = 999
      player.p = pt(16, 0, 10)
    })
    expect(nibbler.dead).toBeGreaterThan(0)
    expect(infected.dead).toBe(0)
    expect(infected.life).toBeGreaterThan(0)
  })

  it.each([
    ['the body is shot again', 'fire', 4],
    ['the body is beaten at arm’s length', 'melee', 1.6],
  ] as const)('stays down once %s', (_, button, distance) => {
    const { game, kinds, player, run, kill } = play(yard(open))
    const [infected] = kinds('infected')
    run(0.1)
    kill(infected)
    run(0.05)
    expect(infected.alien?.husk).toBeGreaterThan(0)
    const { x, z } = infected.p
    run(0.8, () => {
      player.immune = 999
      player.p = pt(x, 0, z + distance)
      const pitch = Math.atan2(-1.7, distance)
      Object.assign(game.inputs[0], { ...input(), yaw: 0, pitch, [button]: true })
    })
    expect(infected.alien?.buried).toBe(true)
    run(8, () => (player.immune = 999))
    expect(infected.dead).toBeGreaterThan(0)
  })
})

describe('a buggy in a mission', () => {
  const garage = open.replace(/#\.+#\n#\.+#\n#\.+P/, (rows) => rows.replace('#.......', '#......b'))
  it('runs aliens over and drives on', () => {
    const { game, state, kinds, player, run } = play(yard(garage))
    player.immune = 999
    const [buggy] = state.vehicles
    const [infected] = kinds('infected')
    player.p = pt(buggy.p.x - 2.6, 0, buggy.p.z)
    game.inputs[0].take = true
    run(0.1)
    expect(player.seat).toBe('driver')
    // Pointed straight at it, so the test is about the bump and not about the steering.
    buggy.yaw = 0
    infected.p = pt(buggy.p.x, 0, buggy.p.z - 10)
    run(4, () => {
      const yaw = toward(player.p, infected.p)
      if (!infected.dead) Object.assign(game.inputs[0], { ...input(), yaw, forward: 1 })
    })
    expect(infected.dead).toBeGreaterThan(0)
    expect(infected.alien?.buried).toBe(true)
    expect(buggy.hull).toBeGreaterThan(200)
  })

  it('comes back when it is left behind, and after a wreck', () => {
    // Somebody asleep in the corner keeps the mission going.
    const long = `
########################################
#z.....................................#
#......................................#
#...b..............................b...#
#......................................#
#......................................#
#....................................P.#
########################################`
    const { state, player, run } = play(yard(long))
    const [first] = state.vehicles
    const away = () => gap(first.p, player.p)
    first.p = pt(first.p.x + 6, 0, first.p.z + 3)
    expect(away()).toBeGreaterThan(40)
    run(9)
    // The nearest spot is taken by the other buggy, so it waits at its own again.
    expect(gap(first.p, first.home)).toBeLessThan(0.1)
    first.hull = 0
    first.wait = 10
    run(12)
    expect(first.wait).toBe(0)
    expect(first.hull).toBe(rides.buggy.hull)
  })
})

describe('free layout', () => {
  const place = (at: Point, { zone }: { zone: { x: number; z: number; w: number; d: number } }) =>
    inside(at, zone)
  const map = `
look: neon
1: cell
2: spare-cell

== east
at: 12 0
back: east
##########
#........#
...s...@1#
#........#
##########

== west
at: 0 0
back: west
##########
#........#
#1.......#
#@.s......
##########

== hall
at: 9 0
####
#..#
....
....
#P.#
####`.replace('#1.......#', '#2.......#')
  const told = story({
    title: 'Both',
    chapter: 1,
    brief: '',
    script: [
      anyOrder([
        branch('East', [clear('east'), collect('cell')]),
        branch('West', [clear('west'), collect('spare-cell')]),
      ]),
    ],
  })

  it('puts areas beside each other and lets each squad retreat its own way', () => {
    const { mission, problems } = buildMission('x', map, told)
    expect(problems).toEqual([])
    expect(inspectMission(mission)).toEqual([])
    const [east, west] = mission.squads
    expect(east.ground.laststand[0].x).toBeGreaterThan(east.ground.forward[0].x)
    expect(west.ground.laststand[0].x).toBeLessThan(west.ground.forward[0].x)
    expect(mission.areas!.filter((area) => place(east.members[0].at, area))).toHaveLength(1)
  })

  it('finishes the parts in either order', () => {
    for (const order of [
      [0, 1],
      [1, 0],
    ]) {
      const { mission } = buildMission('x', map, told)
      const { campaign, state, player, run } = play(mission)
      player.immune = 999
      for (const part of order) {
        const { task } = openTasks(campaign)[part]
        if (task?.kind !== 'clear') throw new Error('Every part starts with a fight')
        for (const p of state.players) if (p.alien?.squad === task.squad) p.dead = 1
        run(0.1)
        const next = openTasks(campaign)[part].task
        if (next?.kind !== 'reach') throw new Error('Then something to collect')
        player.p = { ...next.at }
        run(0.1)
      }
      expect(state.winner).toBe(0)
    }
  })

  it('says so when two areas overlap or a goal is still locked', () => {
    const crash = map.replace('at: 9 0', 'at: 4 0')
    expect(buildMission('x', crash, told).problems.join('\n')).toMatch(/lies on top of/)
    // The east wall of the hall stays shut, and only the fight behind it would open it.
    const locked = map.replace('...s...@1#', 'X..s...@1#').replace('....\n....', '....\n...#')
    const { mission } = buildMission('x', locked, told)
    expect(inspectMission(mission).join('\n')).toMatch(/East is still shut off/)
  })

  it('reads a piece back the way it was printed, with changes and turns', () => {
    const area = pieceArea('bay', 'hangar', 90)
    area.at = { col: 3, row: 2 }
    area.rows[4] = area.rows[4].slice(0, 5) + 'A' + area.rows[4].slice(6)
    area.rows[1] = area.rows[1].replace('v', '.')
    const { drawing } = readDrawing('== start\nat: 0 0\n#P#')
    drawing.areas.push(area)
    const again = readDrawing(printDrawing(drawing))
    expect(again.problems).toEqual([])
    expect(again.drawing).toEqual(drawing)
    expect(arrange(again.drawing).width).toBe(17)
  })

  it('gives soldiers as many places to stand under a roof as without one', () => {
    const count = (roof: string) => {
      const mission = yard(open.replace('n', 's').trim(), roof)
      const { game } = play(mission)
      return game.firingPositions()[0].forward.length
    }
    const roofed = buildMission(
      'x',
      `look: shore\n== yard\nat: 0 0\nroof: 5\n${open.replace('n', 's').replace('i', '.').trim()}`,
    ).mission
    expect(play(roofed).game.firingPositions()[0].forward).toHaveLength(count(''))
  })

  it('keeps everybody out of solid props and complains about impossible ones', () => {
    const map = `look: shore\n== yard\nat: 0 0\n${open.replace('n', '1').replace('i', '.').trim()}\n`
    const build = (props: ReturnType<typeof prop>[]) =>
      buildMission('x', '1: cell\n' + map, story({ ...told, script: [reach('cell')], props }))
    const { mission, problems } = build([
      prop('Skiff', 'yard', 5, 3, { solid: [3, 3, 2] }),
      prop('Skiff', 'yard', 9, 3, { y: 4, solid: [3, 3, 2], above: 4 }),
      prop('Scrap', 'yard', 7, 3),
    ])
    expect(problems).toEqual([])
    const { game } = play(mission)
    const solid = game.blocks.filter(({ kind }) => kind === 'prop')
    expect(solid.map(({ bottom = 0, h }) => [bottom, h])).toEqual([
      [0, 2],
      [4, 6],
    ])
    expect(build([prop('Skiff', 'moon', 1, 1)]).problems.join(', ')).toMatch(/No area called moon/)
    expect(
      build([prop('Skiff', 'yard', 5, 3, { act: 2, solid: [1, 1, 1] })]).problems.join(', '),
    ).toMatch(/cannot turn solid/)
  })

  it('asks for a way in when a wave is due under a roof', () => {
    const rows = open.replace('n', '1').replace('i', '.').trim()
    const siege = story({
      ...told,
      script: [reach('cell'), hold('cell', 20, ['s s'])],
    })
    const under = (extra: string) =>
      buildMission('x', `1: cell\n== yard\nroof: 5\n${extra}`, siege).problems.join('\n')
    expect(under(rows)).toMatch(/Draw a vent or an alien door/)
    expect(under(rows.replace('#..................#', '#...v..............#'))).toBe('')
  })
})

it('builds a second mission from ready-made rooms alone', () => {
  const { map } = drawn.find(({ id }) => id === 'salvage')!
  const { areas } = readDrawing(map).drawing
  expect(areas.map(({ piece }) => piece)).toEqual(['hangar', 'corridor', 'camp'])
})
