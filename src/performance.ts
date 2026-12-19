import { graphics } from './graphics'

export const targetFps = 120
export const minimumFps = 60
export const simulationHz = 60
export const frameBudget = 1000 / targetFps

// Count intervals between actual game frames, independently of the 60 Hz
// simulation. Ignore the first timestamp after loading, pausing or hiding a tab.
export class FrameMeter {
  private start: number | undefined
  private frames = 0
  private last: number | undefined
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

// Use real animation-frame intervals to detect a high-refresh browser. A
// steady 60 Hz callback stream should never cause a resolution downgrade.
export class RenderScale {
  value = 1
  target = minimumFps
  private frames = 0
  private elapsed = 0
  private healthy = 0
  private fast = 0
  private capped = 0
  private late = 0

  get highRefresh() {
    return this.target > minimumFps
  }

  get pixelBudget() {
    return graphics('Balanced', this.highRefresh, false, false).pixels
  }

  advance(seconds: number, preferQuality = false) {
    if (seconds <= 0) return false
    this.frames++
    this.elapsed += Math.min(seconds, 0.05)
    if (seconds < 1 / 108) this.fast++
    // Allow normal timestamp jitter on a 120 Hz display.
    if (seconds * 1000 > frameBudget + 0.4) this.late++
    if (seconds >= 0.0162 && seconds <= 0.0172) this.capped++
    if (this.elapsed < 0.5) return false
    const fps = this.frames / this.elapsed
    const before = this.value
    const oldTarget = this.target
    if (this.fast >= 8) this.target = targetFps
    else if (this.capped === this.frames) this.target = minimumFps
    if (this.target !== oldTarget) {
      this.healthy = 0
      if (!this.highRefresh) this.value = 1
    }
    const goal = preferQuality ? minimumFps : this.target
    // A high average can hide bursts of missed refreshes. Reserve a second
    // step only if at least eight frames miss in a half-second window.
    const uneven = goal === targetFps && this.late >= 3
    this.healthy = fps >= goal - 0.5 && !uneven ? this.healthy + this.elapsed : 0
    if (fps < goal - 2) {
      this.value = Math.max(0.6, this.value - (fps < goal * 0.75 ? 0.2 : 0.1))
    } else if (uneven) {
      this.value = Math.min(this.value, this.late >= 8 ? 0.8 : 0.9)
    } else if (this.healthy >= 5 && this.value < 1) {
      this.value = Math.min(1, this.value + 0.1)
      this.healthy = 0
    }
    this.value = Math.round(this.value * 10) / 10
    this.elapsed = this.frames = this.fast = this.capped = this.late = 0
    return this.value !== before || oldTarget !== this.target
  }
}
