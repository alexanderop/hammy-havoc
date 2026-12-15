import type { Task } from './chapters'
export const glyphs = ['◆', '✦', '●', '▲']
// Linked dials can always be solved from left to right. The echo puzzle
// plays a longer memory on each round. Each station has its own sequence.
export class Panel {
  cursor = 0
  round = 0
  error = 0
  time = 0
  entered = 0
  values: number[]
  pattern: number[]
  constructor(
    readonly task: Extract<Task, 'power' | 'echo' | 'align'>,
    seed: number,
  ) {
    this.values = [(seed % 3) + 1, (seed * 3 + 2) % 4, (seed * 7 + 1) % 4, (seed + 3) % 4]
    this.pattern = Array.from(
      { length: 6 },
      (_, i) => (seed * (i + 1) + i * i + Math.floor(i / 2)) % 4,
    )
  }
  get count() {
    return 4 + this.round
  }
  get preview() {
    if (this.task !== 'echo' || this.time >= this.count * 0.74) return -1
    return this.pattern[Math.floor(this.time / 0.74)]
  }
  get pointer() {
    return (this.time * (0.39 + this.round * 0.096)) % 1
  }
  get window() {
    return 0.19 + this.values[this.round] * 0.205
  }
  get hint() {
    if (this.task === 'power')
      return 'Make every dial a diamond. Turning one also turns its right neighbour.'
    if (this.task === 'align') return 'Lock the moving needle inside the gold band three times.'
    return this.preview < 0
      ? 'Select the symbols in the order they lit up.'
      : 'Memorize the glowing symbols.'
  }
  turn(n: number) {
    this.cursor = (this.cursor + n + 4) % 4
  }
  tick(dt: number) {
    this.time += dt
    this.error = Math.max(0, this.error - dt)
  }
  replay() {
    this.time = 0
    this.entered = 0
  }
  press(index = this.cursor) {
    this.cursor = index
    if (this.task === 'power') {
      for (let j = index; j <= Math.min(index + 1, 3); j++)
        this.values[j] = (this.values[j] + 1) % 4
      return this.values.every((n) => n === 0)
    }
    if (this.task === 'align') {
      if (Math.abs(this.pointer - this.window) < 0.112) this.round++
      else this.error = 0.36
      return this.round === 3
    }
    if (this.preview >= 0) return false
    if (this.pattern[this.entered] !== index) {
      this.error = 0.5
      this.replay()
      return false
    }
    if (++this.entered === this.count) {
      this.round++
      this.replay()
      return this.round === 3
    }
    return false
  }
}
