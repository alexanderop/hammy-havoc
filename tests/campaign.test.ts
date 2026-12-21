import { describe, expect, it } from 'vitest'
import { Game, input, pt, type Pilot } from '../src/game'
import { firstContact } from '../src/campaign/firstContact'
import { missionPlayers } from '../src/campaign/mission'
import { compileArena } from '../src/maps/compiler'
import { GroundNavigation } from '../src/navigation'
import { trace } from '../src/arena'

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
    run(0.1)
    expect(crew.slice(1).map((p) => p.alien?.action)).toEqual(['flee', 'flee', 'flee'])
    expect(crew.some((p) => p.alien?.bark.startsWith('Boss down'))).toBe(true)
  })

  it('falls back to defensive ground after two losses', () => {
    const { game, player, alpha, crew, run, drop } = land()
    player.p = pt(-3, 0, 10)
    player.immune = 999
    run(1)
    expect(game.state.campaign?.squads[1].stance).toBe('attack')
    drop(crew[0])
    drop(crew[1])
    run(8)
    expect(game.state.campaign?.squads[1].stance).toBe('defend')
    expect(alpha.p.z).toBeLessThan(-12)
  })

  it('hides a broken Alpha, then charges once it is badly hurt', () => {
    const { player, alpha, run } = land()
    player.p = pt(-3, 0, 4)
    player.immune = 999
    run(2)
    alpha.shield = 0
    alpha.sinceHit = 0
    run(tick)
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

  it('keeps every authored spot standable and reachable', () => {
    const layout = compileArena(options, firstContact.arena)
    const nav = new GroundNavigation(layout, layout.blocks)
    const spots = firstContact.squads.flatMap((s) => [
      ...s.attack,
      ...s.defend,
      ...s.members.map((m) => m.at),
    ])
    const goals = firstContact.objectives.flatMap((o) =>
      o.kind === 'reach' ? [o.checkpoint, o.at] : [o.checkpoint],
    )
    for (const spot of [...spots, ...goals]) {
      expect(trace({ ...spot, y: 12 }, pt(0, -1), layout.blocks, 20, 0.5)).toBeGreaterThan(11)
      expect(nav.route(layout.starts[0], spot), JSON.stringify(spot)).toBeDefined()
    }
  })
})
