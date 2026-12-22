import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Game, pt } from '../src/game'
import { buildMission, inspectMission } from '../src/campaign/kit/build'
import { printDrawing, readDrawing } from '../src/campaign/kit/drawing'
import { clear, drop, hold, reach, say, story } from '../src/campaign/kit/story'
import { currentObjective, missionPlayers, type Mission } from '../src/campaign/mission'
import { drawn, missions } from '../src/campaign/missions'
import { playMission } from './missionBot'

const tick = 1 / 60
function play(mission: Mission) {
  const options = { map: 1, mode: 0, level: 1, skin: 0, name: 'Ranger', room: '', online: false }
  const game = new Game(
    { ...options, players: missionPlayers(mission) },
    mission.arena,
    7,
    () => 0.5,
    mission,
  )
  const run = (seconds: number, each?: () => void) => {
    for (let n = 0; n < Math.round(seconds / tick); n++) {
      each?.()
      game.step(tick)
    }
  }
  const { campaign, players } = game.state
  if (!campaign) throw new Error('Not a mission')
  return { game, campaign, player: players[0], run }
}

describe('every mission', () => {
  it.each(drawn.map((entry) => [entry.id, entry] as const))(
    '%s is drawn and told without mistakes',
    (id, { map, story: told }) => {
      const { mission, problems } = buildMission(id, map, told)
      expect(problems).toEqual([])
      expect(inspectMission(mission)).toEqual([])
    },
  )

  it.each(missions.map((mission) => [mission.id, mission] as const))(
    '%s can be finished',
    (_, mission) => {
      expect(existsSync('public/art/' + mission.arena.preview)).toBe(true)
      const { game, campaign, player, run } = play(mission)
      // A goal with several parts takes one skip per step, and drops arrive after their goal does.
      for (let tries = 0; tries < 60 && currentObjective(campaign); tries++) {
        player.immune = 999
        campaign.orders.skip = true
        run(0.8)
      }
      expect(currentObjective(campaign)).toBeUndefined()
      expect(game.state.winner).toBe(0)
    },
  )

  it.each(drawn.map((entry) => [entry.id, entry] as const))(
    '%s gives its soldiers somewhere to fight',
    (id, { map, story: told }) => {
      const { mission } = buildMission(id, map, told)
      const { game } = play(mission)
      for (const [index, squad] of mission.squads.entries()) {
        if (!squad.members.some(({ kind }) => kind === 'squeaker' || kind === 'alpha')) continue
        for (const spots of Object.values(game.firingPositions()[index]))
          expect(spots.length).toBeGreaterThan(8)
      }
    },
  )
})

const small = `
look: neon
1: tower

== end
#########
#.......#
#...1...#
#.......#
#...@...#
###XX.###

== begin
###XX.###
#.s.....#
#.......#
#...P...#
#########
`.replace('XX.###\n\n', '...###\n\n')
const sealed = small.replace('###XX.###', '###XXX###')
const told = story({
  title: 'Small',
  chapter: 1,
  brief: '',
  script: [
    say('pip', 'Hello.'),
    clear('begin'),
    reach('tower'),
    hold('tower', 20, ['s', 's']),
    drop('tower', 'n n'),
    say('mochi', 'Done.'),
  ],
})

// Difficulty report: MISSION=lights-out pnpm test tests/missions.test.ts
const chosen = missions.find(({ id }) => id === process.env['MISSION'])
it.runIf(chosen)('reports how an average player fares', { timeout: 300_000 }, () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { won, seconds, falls, report } = playMission(chosen!, seed)
    console.log((won ? 'Won' : 'Gave up') + ' after ' + seconds + ' s, ' + falls + ' falls')
    console.log('  ' + report.join(' · '))
  }
})

describe('Lights Out', () => {
  it('can be won by fighting, not only by skipping', { timeout: 60_000 }, () => {
    const lightsOut = missions.find(({ id }) => id === 'lights-out')!
    const { won, falls, report } = playMission(lightsOut, 2)
    expect(won, report.join(', ')).toBe(true)
    expect(falls).toBeLessThan(6)
  })

  it('brings down whoever is shot out of the sky', () => {
    const lightsOut = missions.find(({ id }) => id === 'lights-out')!
    const { campaign, player, game, run } = play(lightsOut)
    player.immune = 999
    while (currentObjective(campaign)?.kind !== 'clear') {
      campaign.orders.skip = true
      run(0.2)
    }
    run(0.1)
    const falling = game.state.players.filter((p) => p.alien && !p.alien.waiting && p.p.y > 8)
    expect(falling).toHaveLength(3)
    for (const p of falling) p.dead = 1
    run(3)
    for (const p of falling) expect(p.p.y).toBeLessThan(0.1)
  })

  it('makes Krag call for help twice, and starts him over after a fall', () => {
    const lightsOut = missions.find(({ id }) => id === 'lights-out')!
    const { campaign, player, game, run } = play(lightsOut)
    const at = lightsOut.objectives.findIndex(({ kind }) => kind === 'boss')
    run(0.1)
    while (campaign.objective < at) {
      player.immune = 999
      campaign.orders.skip = true
      run(1)
    }
    run(3)
    const krag = game.state.players.find((p) => p.alien?.boss)!
    const full = krag.alien!.life
    expect(krag.name).toBe('Krag')
    for (const [phase, left] of [
      [1, 0.6],
      [2, 0.3],
    ]) {
      krag.shield = 0
      krag.life = full * left
      run(0.1)
      expect(campaign.phase).toBe(phase)
      expect(krag.shield).toBeGreaterThan(50)
    }
    player.dead = 0.1
    run(0.3)
    expect(campaign.phase).toBe(0)
    expect(krag.life).toBe(full)
    krag.dead = 1
    run(0.2)
    expect(campaign.scene).toEqual({ power: 1.12, ship: 'leaving', core: true })
  })
})

describe('the mission kit', () => {
  it('walks up drawn stairs onto a platform', () => {
    const map = '== yard\n########\n#..++..#\n#..++..#\n#..//..#\n#..P...#\n#......#\n########'
    const { mission } = buildMission('x', map)
    const { game, player, run } = play(mission)
    run(3, () => Object.assign(game.inputs[0], { forward: 1, yaw: 0 }))
    expect(player.p.y).toBeGreaterThan(1.5)
  })

  it('prints a drawing it can read back', () => {
    const { drawing, problems } = readDrawing(sealed)
    expect(problems).toEqual([])
    expect(readDrawing(printDrawing(drawing)).drawing).toEqual(drawing)
  })

  it('explains mistakes in the map and the story', () => {
    const broken = buildMission(
      'x',
      '== yard\n#q#\n#1#',
      story({ ...told, script: [clear('barn'), reach('moon')] }),
    )
    const all = broken.problems.join('\n')
    expect(all).toMatch(/no tile is drawn with q/)
    expect(all).toMatch(/exactly one player start/)
    expect(all).toMatch(/mark 1/)
    expect(all).toMatch(/no aliens are drawn there/)
    expect(all).toMatch(/No place called moon/)
  })

  it('notices a gate with a way around it and an alien behind a wall', () => {
    expect(inspectMission(buildMission('x', small, told).mission)).toContain(
      'Every gate can be walked around',
    )
    const walled = sealed.replace('#.......#\n#...1...#', '#.s.....#\n#########\n#...1...#')
    expect(inspectMission(buildMission('x', walled, told).mission).join('\n')).toMatch(
      /Squeaker at .* cannot be reached/,
    )
  })

  it('opens the gate, sends the waves and restarts a siege after a fall', () => {
    const { mission, problems } = buildMission('x', sealed, told)
    expect(problems).toEqual([])
    const { game, campaign, player, run } = play(mission)
    const gates = () => game.blocks.filter(({ kind }) => kind === 'gate').length
    const squad = (index: number) => game.state.players.filter((p) => p.alien?.squad === index)
    player.immune = 999
    run(0.1)
    expect(campaign.speech?.line.text).toBe('Hello.')
    expect(gates()).toBe(1)
    for (const p of squad(0)) p.dead = 1
    run(0.1)
    expect(gates()).toBe(0)
    const { at } = [...mission.objectives].find((goal) => goal.kind === 'reach')!
    player.p = { ...at }
    run(0.1)
    expect(currentObjective(campaign)?.kind).toBe('hold')
    run(3)
    expect(squad(1).every((p) => !p.alien?.waiting)).toBe(true)
    expect(squad(2).every((p) => p.alien?.waiting)).toBe(true)
    player.immune = player.shield = 0
    player.life = 1
    game.combat.damage(squad(1)[0], player, 90, {
      kind: 'melee',
      start: pt(),
      end: pt(),
      id: 1,
      hit: 0,
      ko: false,
    })
    run(2.8)
    expect(player.dead).toBe(0)
    expect(campaign.age).toBeLessThan(0.5)
    expect(squad(1).every((p) => p.alien?.waiting)).toBe(true)
    player.immune = 999
    run(20.5)
    // The drop lands once the clock has run out.
    expect(currentObjective(campaign)?.kind).toBe('clear')
    for (const p of squad(3)) p.dead = 1
    run(0.2)
    expect(game.state.winner).toBe(-1)
    expect(campaign.speech?.line.text).toBe('Done.')
    run(3)
    expect(game.state.winner).toBe(0)
  })
})
