import type { Block, Point } from './arena'
import { around } from './spatial'
import type { Theme } from './maps/definition'

// Sample the actual deck and overhead cover, including opening shutters.
// A shared envelope keeps changes in light and reverberation in step.
export class ArenaAcoustics {
  shelter = 0
  surface: 'stone' | 'metal' | 'sand' | 'grass' = 'stone'
  private next = 0
  private covered = false
  constructor(private theme: Theme) {}
  sample(feet: Point, blocks: Block[], dt: number) {
    this.next -= dt
    if (this.next <= 0) {
      this.next = 0.075
      const room = this.environment(feet, blocks)
      this.covered = room.covered
      this.surface = room.surface
    }
    this.shelter +=
      (Number(this.covered) - this.shelter) * (1 - Math.exp(-dt * (this.covered ? 4 : 7)))
  }
  environment(feet: Point, blocks: Block[]) {
    let covered = false
    const theme = this.theme
    let surface: ArenaAcoustics['surface'] =
      theme === 'cove' || theme === 1
        ? 'sand'
        : theme === 'canopy' || theme === 'basin' || theme === 0 || theme === 'bloomworks'
          ? 'grass'
          : theme === 'pool' || theme === 'stormhold'
            ? 'stone'
            : 'metal'
    for (const b of around(blocks, feet, 0)) {
      if (Math.abs(feet.x - b.x) > b.w / 2 || Math.abs(feet.z - b.z) > b.d / 2) continue
      if (b.bottom && b.bottom > feet.y + 2 && b.bottom < feet.y + 11) covered = true
      if (Math.abs(feet.y - b.h) < 0.25)
        surface =
          b.kind === 'rock' || b.kind === 'arch' || b.kind === 'island' || theme === 'stormhold'
            ? 'stone'
            : 'metal'
    }
    return { surface, covered }
  }
}
