import { gear, type Weapon } from './equipment'

// Travel times in seconds. Open sights keep the first-person rig in view.
export const sights = {
  pulse: { enter: 0.145, exit: 0.105, pitch: 640, open: true },
  pistol: { enter: 0.125, exit: 0.095, pitch: 910, open: true },
  shotgun: { enter: 0.175, exit: 0.12, pitch: 365, open: true },
  sniper: { enter: 0.215, exit: 0.14, pitch: 1160, open: false },
  rocket: { enter: 0.24, exit: 0.155, pitch: 285, open: false },
  bloom: { enter: 0.13, exit: 0.1, pitch: 910, open: true },
  flux: { enter: 0.13, exit: 0.095, pitch: 740, open: true },
  aurora: { enter: 0.14, exit: 0.1, pitch: 830, open: true },
  meteor: { enter: 0.21, exit: 0.155, pitch: 335, open: true },
  dragon: { enter: 0.165, exit: 0.12, pitch: 450, open: true },
  sword: { enter: 0, exit: 0, pitch: 0, open: false },
} as const

export class Zoom {
  private travel = 0
  private weapon?: Weapon
  aiming = false
  amount = 0
  power = 1

  // Keep the uneased travel so a release or re-press can reverse mid-animation.
  advance(kind: Weapon, aiming: boolean, dt: number, disabled: boolean) {
    const sight = sights[kind]
    if (kind !== this.weapon || disabled || kind === 'sword') {
      this.travel = 0
      this.weapon = kind
    }
    this.aiming = aiming && !disabled && kind !== 'sword'
    if (kind !== 'sword') {
      this.travel = this.aiming
        ? Math.min(1, this.travel + dt / sight.enter)
        : Math.max(0, this.travel - dt / sight.exit)
    }
    const t = this.travel
    this.amount = t * t * (3 - 2 * t)
    this.power = 1 + (gear[kind].zoom - 1) * this.amount
  }
}
