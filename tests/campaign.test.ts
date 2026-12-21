import { describe, expect, it } from 'vitest'
import { Game, input, pt, type Pilot } from '../src/game'
import { firstContact } from '../src/campaign/firstContact'
import { missionPlayers } from '../src/campaign/mission'
import { compileArena } from '../src/maps/compiler'
import { GroundNavigation } from '../src/navigation'

const tick = 1 / 60
const options = {
  players: missionPlayers(firstContact),
  map: 1,
  mode: 0,
  level: 1,
  skin: 0,
  name: 'Ranger',
  room: '',
  online: false,
}

function land(seed = 7) {
  const game = new Game(options, firstContact.arena, seed, () => 0.5, firstContact)
  const { players } = game.state
  const kinds = (kind: string, squad: number) =>
    players.filter((p) => p.alien?.kind === kind && p.alien.squad === squad)
  return {
    game,
    player: players[0],
    alpha: kinds('alpha', 1)[0],
    crew: kinds('squeaker', 1),
    landing: kinds('squeaker', 0),
    run: (seconds: number, each?: () => void) => {
      for (let n = 0; n < Math.round(seconds / tick); n++) {
        each?.()
        game.step(tick)
      }
    },
    drop: (q: Pilot) => {
      const shot = { kind: 'pulse' as const, start: pt(), end: q.p, id: 0, hit: -1, ko: false }
      game.combat.damage(players[0], q, 1000, shot)
    },
  }
}

describe('First Contact aliens', () => {
  it('breaks every Squeaker when the Alpha falls, and none before', () => {
    const { player, alpha, crew, run, drop } = land()
    player.p = pt(-3, 0, 10)
    player.immune = 999
    run(2)
    drop(crew[0])
    run(0.5)
    expect(crew.slice(1).map((p) => p.alien?.action)).not.toContain('flee')
    drop(alpha)
    run(0.5)
    expect(crew.slice(1).map((p) => p.alien?.action)).toEqual(['flee', 'flee', 'flee'])
    expect(crew.some((p) => p.alien?.bark.startsWith('Boss down'))).toBe(true)
  })

  it('gives up ground in stages as it takes losses', () => {
    const { game, player, alpha, crew, run, drop } = land()
    player.p = pt(-3, 0, 10)
    player.immune = 999
    const stance = () => game.state.campaign?.squads[1].stance
    run(3)
    expect(stance()).toBe('forward')
    drop(crew[0])
    drop(crew[1])
    run(7)
    expect(stance()).toBe('fallback')
    expect(alpha.p.z).toBeLessThan(-4)
    drop(crew[2])
    run(10)
    expect(stance()).toBe('laststand')
    expect(alpha.p.z).toBeLessThan(-10)
  })

  it('never reacts in lockstep', () => {
    const { player, crew, run } = land()
    player.p = pt(0, 0, 9)
    player.immune = 999
    const before = crew.map((p) => p.alien?.action)
    let together = 0
    run(12, () => {
      let changes = 0
      for (const [index, p] of crew.entries()) {
        if (p.alien?.action !== before[index]) changes++
        before[index] = p.alien?.action
      }
      if (changes > 2) together++
    })
    expect(together).toBe(0)
  })

  it('pins and then flushes a player who breaks line of sight', () => {
    const { game, player, alpha, crew, run } = land()
    player.immune = 999
    player.p = pt(1, 0, 8)
    run(6)
    // Straight behind the tall pillar.
    const seen = new Set<string | undefined>()
    let thrown = false
    run(9, () => {
      player.p = pt(-18, 0, 11)
      for (const p of [alpha, ...crew]) seen.add(p.alien?.action)
      thrown ||= game.state.orbs.some((o) => o.kind === 'pop')
    })
    expect(seen).toContain('suppress')
    expect(thrown).toBe(true)
  })

  it('hides a broken Alpha, then charges once it is badly hurt', () => {
    const { player, alpha, run } = land()
    player.p = pt(4, 0, 5)
    player.immune = 999
    run(2)
    alpha.shield = 0
    alpha.sinceHit = 0
    run(tick)
    // Some roar about it first. Either way it ends up hiding.
    expect(['taunt', 'cover']).toContain(alpha.alien?.action)
    run(1)
    expect(alpha.alien?.action).toBe('cover')
    alpha.life = 60
    run(tick)
    expect(alpha.alien?.action).toBe('charge')
  })

  it('fights in short hops between low firing stances', () => {
    const { player, alpha, crew, run, drop } = land()
    player.immune = 999
    player.p = pt(4, 0, 3)
    for (const p of crew) drop(p)
    run(1.5)
    let drops = 0
    let moved = 0
    let low = alpha.crouched
    run(12, () => {
      if (alpha.crouched && !low) drops++
      low = alpha.crouched
      if (Math.hypot(alpha.v.x, alpha.v.z) > 3) moved += tick
    })
    expect(drops).toBeGreaterThanOrEqual(3)
    expect(moved).toBeGreaterThan(2)
    expect(moved).toBeLessThan(9)
  })

  it('reaches a player who hugs a wall', () => {
    const { player, alpha, run } = land()
    player.immune = 999
    player.p = pt(-4.4, 0, -17.48)
    alpha.p = pt(-4.4, 0, -12.4)
    alpha.yaw = Math.PI
    alpha.life = 60
    // Any noise gives away the spot even though a crate may block the view.
    alpha.sinceHit = 0
    run(3)
    expect(Math.hypot(alpha.p.x - player.p.x, alpha.p.z - player.p.z)).toBeLessThan(2.6)
  })

  it('leaves the nap undisturbed until the player makes a noise', () => {
    const { player, landing, run, game } = land()
    const sleeper = landing[1]
    landing[0].dead = 0.5
    run(3)
    expect(sleeper.alien?.action).toBe('sleep')
    player.p = pt(9, 0, 24)
    run(0.1, () => (game.inputs[0] = { ...input(), fire: true }))
    expect(sleeper.alien?.action).not.toBe('sleep')
  })

  it('returns the player to the checkpoint without reviving the squad', () => {
    const { game, player, landing, run, drop } = land()
    for (const p of landing) drop(p)
    run(0.1)
    expect(game.state.campaign?.objective).toBe(1)
    player.shield = 0
    player.life = 1
    game.combat.damage(landing[0], player, 50, {
      kind: 'melee',
      start: pt(),
      end: pt(),
      id: 1,
      hit: 0,
      ko: false,
    })
    run(3)
    expect(player.dead).toBe(0)
    expect(player.p.z).toBeLessThan(20)
    expect(landing.every((p) => p.dead > 0)).toBe(true)
  })

  it('finishes at the beacon only after the Alpha is down', () => {
    const { game, player, alpha, landing, run, drop } = land()
    player.immune = 999
    player.p = pt(-13, 0, -25)
    run(0.2)
    expect(game.state.winner).toBe(-1)
    for (const p of [...landing, alpha]) drop(p)
    run(0.2)
    expect(game.state.winner).toBe(0)
  })

  it('gives every stage plenty of reachable firing positions', () => {
    const { game } = land()
    const layout = compileArena(options, firstContact.arena)
    const nav = new GroundNavigation(layout, layout.blocks)
    const ground = game.firingPositions()
    for (const squad of ground)
      for (const spots of Object.values(squad)) {
        expect(spots.length).toBeGreaterThan(20)
        for (const { at } of spots)
          expect(nav.route(layout.starts[0], at), JSON.stringify(at)).toBeDefined()
      }
    for (const goal of firstContact.objectives)
      expect(nav.route(layout.starts[0], goal.checkpoint)).toBeDefined()
  })
})
