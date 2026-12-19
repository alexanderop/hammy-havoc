import { gear, type Weapon } from './equipment'

// Travel times in seconds. Open sights keep the first-person rig in view.
export const sights = {
  arc: { enter: 0.155, exit: 0.11, pitch: 1040, open: true },
  thorn: { enter: 0.13, exit: 0.1, pitch: 570, open: true },
  striker: { enter: 0.13, exit: 0.1, pitch: 790, open: true },
  pulse: { enter: 0.145, exit: 0.105, pitch: 640, open: true },
  pistol: { enter: 0.125, exit: 0.095, pitch: 910, open: true },
  shotgun: { enter: 0.175, exit: 0.12, pitch: 365, open: true },
  sniper: { enter: 0.15, exit: 0.115, pitch: 1160, open: false, high: 8, focus: 0.105 },
  rocket: { enter: 0.24, exit: 0.155, pitch: 285, open: false },
  bloom: { enter: 0.13, exit: 0.1, pitch: 910, open: true },
  flux: { enter: 0.13, exit: 0.095, pitch: 740, open: true },
  aurora: { enter: 0.14, exit: 0.1, pitch: 830, open: true },
  meteor: { enter: 0.21, exit: 0.155, pitch: 335, open: true },
  dragon: { enter: 0.165, exit: 0.12, pitch: 450, open: true },
  sword: { enter: 0, exit: 0, pitch: 0, open: false },
} as const

// A quick aim tap steps the Comet, a hold stays momentary. Other sights
// keep separate hold and toggle bindings. Only the boolean intent goes online.
export class AimControl {
  level: 0 | 1 | 2 = 0
  private pressedAt: number | undefined

  cycle(sniper: boolean, held: boolean) {
    if (sniper && held) {
      this.level = this.level === 2 ? 1 : 2
      this.pressedAt = -Infinity
    } else this.level = this.level === 0 ? 1 : sniper && this.level === 1 ? 2 : 0
  }

  pressSniper(now: number) {
    this.pressedAt = now
  }

  release(now: number) {
    if (this.pressedAt === undefined) return
    if (now - this.pressedAt < 180) this.cycle(true, false)
    else this.level = 0
    this.pressedAt = undefined
  }

  reset() {
    this.pressedAt = undefined
    this.level = 0
  }
}

export class Zoom {
  private travel = 0
  private focusTravel = 0
  weapon: Weapon = 'pulse'
  focus = 0
  deep = false
  aiming = false
  amount = 0
  power = 1

  // Keep the uneased travel so a release or re-press can reverse mid-animation.
  advance(kind: Weapon, aiming: boolean, dt: number, disabled: boolean, deep = false) {
    const sight = sights[kind]
    if (kind !== this.weapon || disabled || kind === 'sword') {
      this.travel = this.focusTravel = 0
      this.weapon = kind
    }
    this.aiming = aiming && !disabled && kind !== 'sword'
    if (kind !== 'sword') {
      this.travel = this.aiming
        ? Math.min(1, this.travel + dt / sight.enter)
        : Math.max(0, this.travel - dt / sight.exit)
    }
    // Keep the glass seated between detents. When leaving the sight, pull
    // straight back from the current magnification, even mid-focus.
    this.deep = this.aiming && kind === 'sniper' && deep
    if (!this.travel) this.focusTravel = 0
    else if (this.aiming && kind === 'sniper') {
      const step = dt / sights.sniper.focus
      this.focusTravel = this.deep
        ? Math.min(1, this.focusTravel + step)
        : Math.max(0, this.focusTravel - step)
    }
    const f = this.focusTravel
    this.focus = f * f * (3 - 2 * f)
    const t = this.travel
    this.amount = t * t * (3 - 2 * t)
    const base = gear[kind].zoom
    this.power = 1 + (base - 1 + (sights.sniper.high - base) * this.focus) * this.amount
  }
}
