import { add, aim, pilot, pt, type Pilot, type Point } from '../../arena'
import {
  advanceGesture,
  enlist,
  isSmall,
  perform,
  rooted,
  type Alien,
  type AlienKind,
} from '../alien'
import { bash } from '../../equipment'
import { fullVitals } from '../../vitals'
import type { Beat, Routine } from './routines'

/** A pilot with no brain. Beats set what it does and this fakes the physics. */
export class Puppet {
  readonly pilot: Pilot
  readonly alien: Alien
  private index = -1
  private left = 0
  private shot = 0
  constructor(
    id: number,
    readonly kind: AlienKind,
    private home: Point,
    private yaw: number,
    readonly routine?: Routine,
  ) {
    this.pilot = pilot(id, 0, '', true, 60, 60, home)
    enlist(this.pilot, kind, 0, false, yaw)
    this.alien = this.pilot.alien!
    this.pilot.pitch = 0
  }

  /** Revive in place, or back at the start for a new loop. */
  reset(home = false) {
    const { pilot: p, alien } = this
    Object.assign(p, fullVitals(), { life: alien.life, shield: alien.shield, dead: 0, dash: 0 })
    alien.plate = alien.plateMax
    alien.plateHit = Infinity
    alien.gesture = undefined
    if (!home) return
    p.p = { ...this.home }
    p.yaw = this.yaw
    p.v = pt()
  }

  hit(from: number, force: number, fatal = false, crack = false) {
    const { pilot: p, alien } = this
    const way = aim(p.yaw + from + Math.PI, 0)
    const { count } = alien.wound
    alien.wound = { x: way.x, z: way.z, force, count: count + 1 }
    p.sinceHit = 0
    p.broken = crack ? 0.45 : 0
    if (crack || force > 0.25) p.shield = 0
    if (crack && (this.kind === 'alpha' || alien.plateMax)) perform(alien, 'stun')
    if (crack) alien.plate = 0
    if (fatal) p.dead = 2.7
  }

  dive(heading: number) {
    const way = aim(this.pilot.yaw + heading, 0)
    this.pilot.dash = 2.2
    this.pilot.v = pt(way.x * 15, 0, way.z * 15)
  }

  begin(beat: Beat) {
    const { pilot: p, alien } = this
    if (beat.revive) this.reset()
    alien.action = beat.action
    alien.move = beat.move ?? 'walk'
    if (!beat.carry) alien.held = 0
    if (beat.gesture) perform(alien, beat.gesture)
    if (beat.dive !== undefined) this.dive(beat.dive)
    if (beat.swipe) p.meleeTime = bash.duration
    if (beat.leap) p.v.y = this.kind === 'stalker' ? 13 : 7
    alien.stun = beat.stun ? 1 : 0
    if (beat.hit) this.hit(beat.hit.from, beat.hit.force, beat.hit.fatal, beat.hit.crack)
  }

  step(dt: number, live?: Beat) {
    let beat = live
    if (!beat && this.routine) {
      this.left -= dt
      if (this.left <= 0) {
        this.index = (this.index + 1) % this.routine.beats.length
        if (!this.index) this.reset(true)
        beat = this.routine.beats[this.index]
        this.left += beat.time
        this.begin(beat)
      }
      beat = this.routine.beats[this.index]
    }
    if (!beat) return
    this.alien.action = beat.action
    this.alien.move = beat.move ?? 'walk'
    this.advance(beat, dt)
  }

  private advance(beat: Beat, dt: number) {
    const { pilot: p, alien } = this
    alien.held += dt
    advanceGesture(alien, dt)
    p.sinceHit += dt
    for (const key of ['dash', 'cool', 'meleeTime', 'throwTime', 'broken'] as const)
      p[key] = Math.max(0, p[key] - dt)
    if (p.dead) return
    p.yaw += (beat.turn ?? 0) * dt
    p.crouched = isSmall(this.kind) || !!beat.low
    alien.heat = beat.heat ? Math.min(1, alien.held / beat.heat) : 0
    alien.stun = Math.max(0, alien.stun - dt)
    const stuck = rooted(alien) && alien.gesture !== 'stumble'
    const way = add(pt(), aim(p.yaw + (beat.heading ?? 0), 0), stuck ? 0 : (beat.speed ?? 0))
    if (p.dash < 2.04) {
      const bite = Math.min(1, dt * 7)
      p.v.x += (way.x - p.v.x) * bite
      p.v.z += (way.z - p.v.z) * bite
    }
    if (p.v.y || p.p.y) {
      p.v.y -= 26 * dt
      p.p.y = Math.max(0, p.p.y + p.v.y * dt)
      if (!p.p.y) p.v.y = 0
    }
    p.p.x += p.v.x * dt
    p.p.z += p.v.z * dt
    this.shot -= dt
    if (beat.fire && this.shot <= 0 && alien.held > 0.25) {
      p.cool = this.kind === 'alpha' ? 0.13 : 0.3
      this.shot = this.kind === 'alpha' ? 0.14 : 0.42
    }
  }
}
