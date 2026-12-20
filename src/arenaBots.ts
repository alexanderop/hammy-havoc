import { noMove } from './customRules.ts'
import { crossFrostline } from './maps/frostline/route.ts'
import type { Terrain } from './basinLayout.ts'
import { input, pt, type Pilot, type Point, type State } from './arena.ts'
import type { Options } from './catalog.ts'
import { boarding, crew } from './vehicles.ts'
import { huntSaucers } from './saucers.ts'
import { escort } from './sim/bots/escort.ts'
import { playObjective } from './sim/bots/objectives.ts'
import { flagGoal, runFlagRoute } from './sim/bots/flags.ts'
import { BotMind } from './sim/bots/foot.ts'
import { observe, type Situation } from './sim/bots/perception.ts'
import { gap, Routes, toward } from './sim/bots/routes.ts'
import { skills } from './sim/bots/tuning.ts'
import { driveMemory, driveVehicle, type DriveMemory } from './sim/bots/vehicles.ts'

type Arena = { state: State; blocks: Terrain; options: Options; spawns: Point[] }
type Memory = { mind: BotMind; drive: DriveMemory }

export class ArenaBots {
  private routes: Routes
  private memory = new WeakMap<Pilot, Memory>()
  constructor(
    private arena: Arena,
    private seed: number,
  ) {
    this.routes = new Routes(arena.state, arena.blocks)
  }

  forget(p: Pilot) {
    this.memory.delete(p)
    this.routes.forget(p)
  }

  drive(p: Pilot, dt: number, order?: Point) {
    const { state, blocks, options } = this.arena
    const level = options.rules?.bots ?? options.level
    if (level === noMove) return { ...input(), yaw: p.yaw, pitch: p.pitch }
    if (blocks !== this.routes.blocks) this.routes = new Routes(state, blocks)
    let memory = this.memory.get(p)
    if (!memory) {
      memory = {
        mind: new BotMind(this.seed, p),
        drive: driveMemory(p),
      }
      this.memory.set(p, memory)
    }
    const { mind, drive } = memory
    drive.onFoot = Math.max(0, drive.onFoot - dt)
    drive.nextTurn -= dt
    const visible = observe(state, blocks, p, mind.awareness, dt)
    const skill = skills[level]
    const target = mind.awareness.watching >= skill.reaction ? visible : undefined
    const situation = {
      state,
      blocks,
      pilot: p,
      dt,
      visible,
      target,
      lead: mind.awareness.lastKnown,
      skill,
      zone: options.mode === 1,
    }
    const i = this.controls(situation, mind, drive, order)
    if ((state.ctf || state.ball) && p.ride < 0) playObjective(situation, i)
    if (target && !state.escort && p.ride < 0 && !i.drop && !i.grapple) {
      i.repulse = target.distance < 5 && !p.pushTime && target.distance > 2.2 && !p.nova
      i.wall = target.distance > 9 && p.shield < 30 && !p.wallTime && !p.v.y
      i.crouch = p.shield < 45 && target.distance > 8 && !p.v.y && !state.ball && !state.ctf
    }
    // Online stock never runs out, so bots need to switch explicitly to use both types.
    if (options.online && i.grenade) i.changeBomb = true
    if (state.valley?.wave.length) huntSaucers(state, p, i)
    return i
  }

  private controls(context: Situation, mind: BotMind, m: DriveMemory, order?: Point) {
    const { state: s, blocks, pilot: p, dt, visible, zone } = context
    const i = input()
    const flags = s.ctf?.flags
    const enemy = visible?.pilot
    const rally =
      order && !flags?.some((f) => f.carrier === p.id) && !(flags && flags[p.team].carrier >= 0)
    const ball = s.ball
    const goal = ball
      ? ball.carrier === p.id
        ? this.arena.spawns[p.team]
        : ball.p
      : rally
        ? order
        : flags
          ? flagGoal(s, p, enemy, this.arena.blocks.suspended)
          : zone || s.escort
            ? pt()
            : mind.searchGoal(p, this.arena.spawns, s.players.length, dt)
    if (p.ride >= 0) return driveVehicle(context, i, m, goal, this.routes)
    mind.onFoot(context, i, goal)
    if (ball) {
      if (this.arena.blocks.suspended && p.p.y > 1)
        return crossFrostline(p, i, goal, this.routes, dt)
      const waypoint = this.routes.waypoint(p, goal, dt) ?? goal
      const heading = toward(p.p, waypoint) - i.yaw
      const speed = Math.min(1, gap(p.p, waypoint))
      i.forward = Math.cos(heading) * speed
      i.right = Math.sin(heading) * speed
      i.take = i.fly = false
      return i
    }
    if (this.arena.blocks.suspended)
      return crossFrostline(
        p,
        i,
        flags || zone || rally ? goal : (enemy?.p ?? goal),
        this.routes,
        dt,
      )
    if (s.escort) return escort(context, i, this.routes)
    if (!order && !flags && !s.systems && s.time > (s.rules?.seconds ?? 180) - 8) return i
    const distance = gap(p.p, goal)
    if (rally && !enemy && !i.fire) {
      const dest = this.routes.waypoint(p, goal, dt) ?? goal
      i.yaw = toward(p.p, dest)
      i.forward = distance > 2 ? 1 : 0
      i.right = 0
      i.take = false
      return i
    }
    if (!flags) {
      if (zone && distance > 7 && !i.fire) {
        const waypoint = this.routes.waypoint(p, goal, dt)
        if (waypoint) {
          const heading = toward(p.p, waypoint) - i.yaw
          i.forward = Math.cos(heading)
          i.right = Math.sin(heading)
          i.fly = false
        }
      }
      if (m.onFoot || (enemy && gap(p.p, enemy.p) < 10)) return i
      // In individual modes leave buggies for friends. Pick up
      // a nearby vacant Manta when travelling to a distant fight.
      const vehicle = s.vehicles.find(
        (v, n) => v.kind === 'skimmer' && !v.wait && !crew(s, n, 'driver') && gap(p.p, v.p) < 9,
      )
      if (!vehicle || distance < 13) return i
      i.take = boarding(p, s, blocks)?.kind === 'skimmer'
      i.yaw = toward(p.p, vehicle.p)
      i.forward = 1
      i.right = 0
      i.fire = i.fly = i.dash = false
      return i
    }

    return runFlagRoute(context, i, m, goal, this.routes)
  }
}
