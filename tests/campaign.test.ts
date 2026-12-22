import { describe, expect, it } from 'vitest'
import { Game, input, pt, type Pilot } from '../src/game'
import { gaits } from '../src/campaign/stances'
import { Feet } from '../src/campaign/gait'
import { firstContact } from '../src/campaign/firstContact'
import { missionPlayers } from '../src/campaign/mission'
import { provingGrounds, stations } from '../src/campaign/provingGrounds'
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
    run(18, () => {
      if (alpha.crouched && !low) drops++
      low = alpha.crouched
      if (Math.hypot(alpha.v.x, alpha.v.z) > 3) moved += tick
    })
    expect(drops).toBeGreaterThanOrEqual(3)
    expect(moved).toBeGreaterThan(2)
    expect(moved).toBeLessThan(13)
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
    expect(game.state.campaign?.objective).toBe(3)
    expect(game.state.winner).toBe(-1)
  })

  it('drops two waves on the beacon, one after the other, before the mission ends', () => {
    const { game, player, alpha, landing, run, drop } = land()
    player.immune = 999
    player.p = pt(-13, 0, -25)
    const wave = (squad: number) => game.state.players.filter((p) => p.alien?.squad === squad)
    run(1)
    expect([...wave(2), ...wave(3)].every((p) => p.alien?.waiting)).toBe(true)
    for (const p of [...landing, alpha]) drop(p)
    run(0.1)
    expect(wave(2).every((p) => !p.dead && p.p.y > 8)).toBe(true)
    expect(wave(3).every((p) => p.alien?.waiting)).toBe(true)
    run(4)
    expect(wave(2).every((p) => p.p.y < 0.1)).toBe(true)
    expect(wave(2)[0].alien?.action).not.toBe('guard')
    for (const p of wave(2)) drop(p)
    run(0.1)
    expect(game.state.winner).toBe(-1)
    expect(wave(3).every((p) => !p.dead)).toBe(true)
    run(5)
    for (const p of wave(3)) drop(p)
    run(0.1)
    expect(game.state.winner).toBe(0)
  })

  it('puts the napping guard back to sleep after a fall', () => {
    const { game, player, landing, run } = land()
    const [, sleeper] = landing
    sleeper.sinceHit = 0
    run(0.5)
    expect(sleeper.alien?.action).not.toBe('sleep')
    player.immune = 0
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
    run(2.8)
    expect(player.dead).toBe(0)
    expect(sleeper.alien?.action).toBe('sleep')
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

function visit(index: number, seed = 11) {
  const game = new Game(
    { ...options, players: missionPlayers(provingGrounds) },
    provingGrounds.arena,
    seed,
    () => 0.5,
    provingGrounds,
  )
  const { players, campaign } = game.state
  const [player] = players
  const station = stations[index]
  const squad = players.filter((p) => p.alien?.squad === station.squad)
  player.immune = 0
  const run = (seconds: number, each?: () => void) => {
    for (let n = 0; n < Math.round(seconds / tick); n++) {
      each?.()
      game.step(tick)
    }
  }
  const hit = (q: Pilot, damage: number, from: { x: number; y: number; z: number }, more = {}) => {
    const shot = { kind: 'pulse' as const, start: from, end: q.p, id: 0, hit: -1, ko: false }
    game.combat.damage(player, q, damage, { ...shot, ...more })
  }
  return { game, player, squad, campaign, station, run, hit }
}
const ahead = (p: Pilot, distance: number) =>
  pt(p.p.x + Math.sin(p.yaw) * distance, 1.2, p.p.z - Math.cos(p.yaw) * distance)

describe('Proving Grounds', () => {
  it('leaves every bay asleep or on guard until someone visits', () => {
    const { game, run } = visit(0)
    run(4)
    const busy = game.state.players.filter(
      (p) => p.alien && p.alien.action !== 'guard' && p.alien.action !== 'sleep',
    )
    expect(busy.map((p) => p.name)).toEqual([])
  })

  it('stops shots with a Bulwark shield from the front and not from behind', () => {
    const { squad, hit } = visit(1)
    const [bulwark] = squad
    hit(bulwark, 30, ahead(bulwark, 8))
    expect(bulwark.life).toBe(80)
    expect(bulwark.alien?.plate).toBeLessThan(150)
    hit(bulwark, 30, ahead(bulwark, -8))
    expect(bulwark.life).toBe(50)
  })

  it('cracks a Bulwark with one charged Flux shot and alarms its followers', () => {
    const { player, squad, run, hit } = visit(1)
    const [bulwark] = squad
    player.immune = 999
    player.p = pt(0, 0, 17)
    run(3)
    hit(bulwark, 10, ahead(bulwark, 8), { kind: 'flux', charged: true })
    expect(bulwark.alien?.plate).toBe(0)
    run(0.1)
    expect(bulwark.alien?.action).toBe('recover')
  })

  it('only really hurts a Crusher from behind, and enrages the survivor', () => {
    const { squad, run, hit } = visit(2)
    const [first, second] = squad
    hit(first, 50, ahead(first, 8))
    expect(first.life).toBe(257.5)
    hit(first, 50, ahead(first, -8))
    expect(first.life).toBe(157.5)
    hit(first, 999, ahead(first, -8))
    run(0.1)
    expect(second.alien?.enraged).toBe(true)
  })

  it('lets a player sidestep a Crusher charge and punish the recovery', () => {
    const { player, squad, run } = visit(2)
    const [crusher, other] = squad
    other.dead = 0.5
    player.immune = 999
    player.p = pt(crusher.p.x, 0, crusher.p.z - 7)
    let recovered = false
    let closest = Infinity
    run(9, () => {
      recovered ||= crusher.alien?.action === 'recover'
      closest = Math.min(closest, Math.hypot(crusher.p.x - player.p.x, crusher.p.z - player.p.z))
    })
    expect(recovered).toBe(true)
    // It never walks through whoever is standing in the way.
    expect(closest).toBeGreaterThan(2)
  })

  it('warns with a locked beam before every Stalker shot, then moves', () => {
    const { game, player, squad, run } = visit(4)
    player.immune = 999
    player.p = pt(42.5, 0, -14)
    const [stalker, other] = squad
    other.dead = 0.5
    const perch = { ...stalker.p }
    let warned = 0
    let fired = false
    run(14, () => {
      if ((stalker.alien?.heat ?? 0) >= 1 && !fired) warned += tick
      fired ||= stalker.slots[0].ammo < 4 && stalker.cool > 0
    })
    expect(fired).toBe(true)
    expect(warned).toBeGreaterThan(0.25)
    expect(Math.hypot(stalker.p.x - perch.x, stalker.p.z - perch.z)).toBeGreaterThan(3)
    expect(game.state.winner).toBe(-1)
  })

  it('keeps a Stalker on target when a ledge hides the player from a crouch', () => {
    const { player, squad, run } = visit(4)
    player.immune = 999
    const before = squad.map((p) => p.alien?.action)
    let changes = 0
    run(12, () => {
      player.p = pt(49, 0, -18)
      for (const [index, p] of squad.entries()) {
        if (p.alien?.action !== before[index]) changes++
        before[index] = p.alien?.action
      }
    })
    // Aim, fire, leap and land take about four seconds.
    expect(changes).toBeLessThan(40)
    expect(changes).toBeGreaterThan(6)
  })

  it('never lands two Stalkers on one perch', () => {
    for (const seed of [3, 11, 29]) {
      const { player, squad, run } = visit(4, seed)
      player.immune = 999
      let closest = Infinity
      run(20, () => {
        player.p = pt(42, 0, -14)
        const [a, b] = squad
        if (a.v.y || b.v.y) return
        closest = Math.min(closest, Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z))
      })
      expect(closest).toBeGreaterThan(2.5)
    }
  })

  it('sends one Crusher at a time and keeps the pair apart', () => {
    for (const seed of [3, 11, 29]) {
      const { player, squad, run } = visit(2, seed)
      player.immune = 999
      const [a, b] = squad
      let together = 0
      let closest = Infinity
      let attacks = 0
      run(25, () => {
        player.p = pt(38.5, 0, 25)
        const busy = squad.filter(
          (p) => p.alien?.action === 'charge' || p.alien?.action === 'slam',
        ).length
        if (busy) attacks += tick
        if (busy > 1) together += tick
        closest = Math.min(closest, Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z))
      })
      expect(attacks).toBeGreaterThan(1)
      expect(together).toBe(0)
      // Two of these bodies touch at about 1.5.
      expect(closest).toBeGreaterThan(1.6)
    }
  })

  it('lets a jump clear the Crusher’s ground pound', () => {
    const pound = (jumps: boolean) => {
      const { player, squad, run } = visit(2)
      const [crusher, other] = squad
      other.dead = 0.5
      let before = 0
      let after: number | undefined
      run(6, () => {
        if (after !== undefined) return
        const { action, held = 0 } = crusher.alien ?? {}
        const health = player.life + player.shield
        if (action === 'slam') before ||= health
        else if (before) after = health
        player.p = pt(crusher.p.x, player.p.y, crusher.p.z - 3.6)
        if (jumps && action === 'slam' && held > 0.6 && !player.p.y) player.v.y = 9
      })
      return before - (after ?? 0)
    }
    expect(pound(false)).toBeGreaterThan(20)
    expect(pound(true)).toBe(0)
  })

  it('opens a Bulwark’s guard after it bashes, and closes it under fire', () => {
    const { player, squad, run, hit } = visit(1)
    const [bulwark] = squad
    for (const p of squad.slice(1)) p.dead = 0.5
    player.immune = 999
    let bashed = false
    run(6, () => {
      if (bashed) return
      player.p = pt(
        bulwark.p.x + Math.sin(bulwark.yaw) * 2.6,
        0,
        bulwark.p.z - Math.cos(bulwark.yaw) * 2.6,
      )
      bashed = bulwark.alien?.action === 'slam' && bulwark.alien.held > 0.7
      if (bashed) hit(bulwark, 10, ahead(bulwark, 8))
    })
    expect(bashed).toBe(true)
    expect(bulwark.life).toBe(70)
    player.p = pt(bulwark.p.x, 0, bulwark.p.z - 9)
    let braced = 0
    run(8, () => {
      player.p = pt(bulwark.p.x, 0, bulwark.p.z - 9)
      if (bulwark.alien && bulwark.alien.plate > 100) hit(bulwark, 40, ahead(bulwark, 8))
      if (bulwark.alien?.action === 'brace') braced += tick
    })
    expect(braced).toBeGreaterThan(0.8)
  })

  it('wakes the Nibblers, which burst on the player', () => {
    const { player, squad, run } = visit(3)
    // Untouchable, because a fall would reset the bay and hide the result.
    player.immune = 999
    player.p = pt(-42.5, 0, -22)
    run(12)
    expect(squad.filter((p) => p.dead).length).toBeGreaterThan(3)
  })

  it('resets a bay once the player has left it', () => {
    const { player, squad, campaign, run, hit } = visit(0)
    player.immune = 999
    player.p = pt(-38.5, 0, 14)
    run(1)
    expect(campaign?.station).toBe(0)
    for (const p of squad) hit(p, 9999, ahead(p, -8))
    run(0.5)
    expect(squad.every((p) => p.dead)).toBe(true)
    player.p = pt(0, 0, 0)
    run(6)
    expect(squad.every((p) => !p.dead && p.alien?.action !== 'flee')).toBe(true)
    expect(campaign?.station).toBe(-1)
  })
})

describe('alien footsteps', () => {
  it('never slides a planted foot, and ends up standing under the body', () => {
    const body = { p: pt(), v: pt(), yaw: 0, width: 0.4, split: 0, gait: gaits.run }
    const feet = new Feet(body)
    let steps = 0
    // Run, cut sideways, turn on the spot, then stand.
    for (let n = 0; n < 300; n++) {
      body.v = n < 90 ? pt(0, 0, -7) : n < 160 ? pt(5, 0, 0) : pt()
      if (n > 180) body.yaw = 2
      body.p = pt(body.p.x + body.v.x * tick, 0, body.p.z + body.v.z * tick)
      const before = feet.feet.map((foot) => ({ at: foot.at.clone(), air: foot.air }))
      feet.update(body, tick)
      steps += feet.landed.length
      for (const [index, foot] of feet.feet.entries())
        if (!before[index].air) expect(foot.at.distanceTo(before[index].at)).toBeLessThan(1e-9)
    }
    expect(steps).toBeGreaterThan(10)
    for (const foot of feet.feet)
      expect(Math.hypot(foot.at.x - body.p.x, foot.at.z - body.p.z)).toBeLessThan(0.6)
  })

  it('stands still while it roars and fights on afterwards', () => {
    const { player, alpha, run } = land()
    player.immune = 999
    player.p = pt(-3, 0, 6)
    let roared = 0
    let drift = 0
    run(3, () => {
      if (alpha.alien?.gesture !== 'roar' || alpha.alien.gestureAge > 0.9) return
      if (alpha.alien.gestureAge > 0.5) drift = Math.max(drift, Math.hypot(alpha.v.x, alpha.v.z))
      roared += tick
    })
    expect(roared).toBeGreaterThan(0.5)
    expect(drift).toBeLessThan(0.3)
    expect(alpha.alien?.action).toBe('fight')
  })
})
