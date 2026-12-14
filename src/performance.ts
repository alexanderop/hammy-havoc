export const targetFps = 60
export const frameBudget = 1000 / targetFps

// Count intervals between actual game frames, independently of the 60 Hz
// simulation. Ignore the first timestamp after loading, pausing or hiding a tab.
export class FrameMeter {
  private start?: number
  private frames = 0
  private last?: number
  private worst = 0

  reset() {
    this.start = this.last = undefined
    this.frames = this.worst = 0
  }

  sample(now: number) {
    if (this.start === undefined || this.last === undefined) {
      this.start = this.last = now
      return
    }
    this.worst = Math.max(this.worst, now - this.last)
    this.last = now
    this.frames++
    const elapsed = now - this.start
    if (elapsed < 1000) return
    const sample = { fps: (1000 * this.frames) / elapsed, worst: this.worst }
    this.start = now
    this.frames = this.worst = 0
    return sample
  }
}

// A 60 Hz display often alternates 16.6 and 16.7 ms intervals. Evaluate
// sustained pressure, including intermittent missed refreshes, before resizing.
export class RenderScale {
  value = 1
  private frames = 0
  private elapsed = 0
  private healthy = 0

  advance(seconds: number) {
    if (seconds <= 0) return false
    this.frames++
    this.elapsed += Math.min(seconds, 0.05)
    if (this.elapsed < 0.5) return false
    const fps = this.frames / this.elapsed
    const before = this.value
    this.healthy = fps >= targetFps - 0.5 ? this.healthy + this.elapsed : 0
    if (fps < targetFps - 2) {
      this.value = Math.max(0.6, this.value - (fps < 45 ? 0.2 : 0.1))
    } else if (this.healthy >= 5 && this.value < 1) {
      this.value = Math.min(1, this.value + 0.1)
      this.healthy = 0
    }
    this.value = Math.round(this.value * 10) / 10
    this.elapsed = this.frames = 0
    return this.value !== before
  }
}
