import { describe, expect, it } from 'vitest'
import type { Block } from '../src/arena'
import { launches, movementZoo, zooStations } from '../src/campaign/movementZoo'
import { inside } from '../src/campaign/mission'
import { Game, pt, type Input, type Pilot } from '../src/game'
import type { ArenaDefinition } from '../src/maps/definition'
import { reach } from '../src/maps/reach'

const tick = 1 / 60
const options = { map: 0, mode: 0, players: 1, level: 0, skin: 0, name: 'Pip', room: '' }
/** One pilot facing north on an otherwise empty field. */
function field(blocks: Block[], height = 0) {
  const arena: ArenaDefinition = {
    ...movementZoo.arena,
    radius: () => 90,
    terrain: () => structuredClone(blocks),
  }
  const game = new Game({ ...options, online: false }, arena, 1, () => 0.5)
  const [player] = game.state.players
  player.p = pt(0, height, 0)
  return { game, player, input: game.inputs[0] }
}
function reaches(
  blocks: Block[],
  goal: (p: Pilot) => boolean,
  steer: (i: Input, p: Pilot) => void,
  height = 0,
) {
  const { game, player, input } = field(blocks, height)
  input.forward = 1
  for (let n = 0; n < 420; n++) {
    steer(input, player)
    game.step(tick)
    if (goal(player)) return true
  }
  return false
}

const slack = 0.12
describe('reach', () => {
  const climbs = (h: number, steer: (i: Input, p: Pilot) => void) =>
    reaches([{ x: 0, z: -20, w: 30, d: 20, h }], ({ p }) => p.y === h && p.z < -11, steer)
  it.each([
    ['step', () => {}],
    ['jump', (i: Input, { p }: Pilot) => (i.jump = p.z < -7 && p.y === 0)],
    [
      'fly',
      (i: Input, { p }: Pilot) => {
        i.fly = p.z < -7
        i.jump = i.fly && p.y === 0
      },
    ],
  ] as const)('%s is the highest ledge', (how, steer) => {
    expect(climbs(reach[how], steer)).toBe(true)
    expect(climbs(reach[how] + slack, steer)).toBe(false)
  })

  const clears = (gap: number, how: 'run' | 'sprint' | 'dash') =>
    reaches(
      [
        { x: 0, z: 18, w: 30, d: 60, h: 6 },
        { x: 0, z: -32 - gap, w: 30, d: 40, h: 6 },
      ],
      ({ p }) => p.y === 6 && p.z < -gap - 13,
      (i, { p }) => {
        i.sprint = how !== 'run'
        i.jump = p.z < -11.7 && p.y === 6 && p.z > -gap - 12
        i.dash = how === 'dash' && p.z < -12.2 && p.y > 6
      },
      6,
    )
  it.each(['run', 'sprint', 'dash'] as const)('%s is the widest gap', (how) => {
    expect(clears(reach[how], how)).toBe(true)
    expect(clears(reach[how] + 0.6, how)).toBe(false)
  })

  it.each([
    ['stand', false],
    ['duck', true],
  ] as const)('%s is the lowest ceiling', (how, crouch) => {
    const fits = (bottom: number) =>
      reaches(
        [{ x: 0, z: -20, w: 30, d: 20, bottom, h: bottom + 1 }],
        ({ p }) => p.z < -15,
        (i) => (i.crouch = crouch),
      )
    expect(fits(reach[how])).toBe(true)
    expect(fits(reach[how] - slack)).toBe(false)
  })

  it('door is the narrowest gap between two walls', () => {
    const fits = (width: number) =>
      reaches(
        [-1, 1].map((side) => ({ x: side * (10 + width / 2), z: -10, w: 20, d: 1, h: 12 })),
        ({ p }) => p.z < -12,
        () => {},
      )
    expect(fits(reach.door)).toBe(true)
    expect(fits(reach.door - slack)).toBe(false)
  })
})

describe('movement zoo', () => {
  const zoo = () => {
    const game = new Game(
      { ...options, online: false },
      movementZoo.arena,
      1,
      () => 0.5,
      movementZoo,
    )
    return { game, player: game.state.players[0], input: game.inputs[0] }
  }
  it('drops the player clear of every wall and inside the bay it names', () => {
    for (const [index, { gate, zone, title }] of zooStations.entries()) {
      const { game, player } = zoo()
      game.state.campaign!.orders.travel = index
      game.step(tick)
      expect(Math.hypot(player.p.x - gate.x, player.p.z - gate.z), title).toBeLessThan(0.1)
      expect(inside(gate, zone), title).toBe(true)
      expect(player.p.y, title).toBe(0)
    }
  })

  it.each(launches.map((launch, i) => [launch.up, i] as const))(
    'launch %i lands on its deck',
    (_, i) => {
      const { game, player, input } = zoo()
      const pads = movementZoo.arena.terrain(0).filter(({ launch }) => launch)
      player.p = pt(pads[i].x, 0, -16)
      input.forward = 1
      let landed = 0
      for (let n = 0; n < 240 && landed < 1; n++) {
        // Let go once above the deck, as a player would.
        if (player.p.z < -20 - launches[i].far - 1) input.forward = -0.2
        game.step(tick)
        if (player.v.y === 0 && player.p.y > 1) landed = player.p.y
      }
      expect(landed).toBe(launches[i].deck)
    },
  )

  it('stays open for as long as someone wants to practise', () => {
    const { game } = zoo()
    for (let n = 0; n < 240 / tick; n++) game.step(tick)
    expect(game.state.winner).toBe(-1)
  })
})
