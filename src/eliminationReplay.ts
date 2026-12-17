// Keep a short, silent ring of the player's rendered view. No hidden actors,
// past simulation states, network inputs or audio are replayed.
const capacity = 24
const interval = 1000 / 20

export class EliminationReplay {
  private frames: { image: CanvasRenderingContext2D; time: number }[] = []
  private last = -Infinity
  private start: number | undefined
  private previous = -1
  private output: HTMLCanvasElement | undefined

  capture(source: HTMLCanvasElement, now: number, final = false) {
    if (!source.width || !source.height || (!final && now - this.last < interval - 1)) return
    if (now - this.last > 350) this.clear()
    const scale = Math.min(
      1,
      768 / Math.max(source.width, source.height),
      Math.sqrt(295_000 / (source.width * source.height)),
    )
    const w = Math.round(scale * source.width),
      h = Math.round(scale * source.height)
    const first = this.frames[0]?.image.canvas
    if (first && Math.abs(first.width / first.height - w / h) > 0.035) this.clear()
    let slot = this.frames.length === capacity ? this.frames.shift() : undefined
    if (!slot) {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const image = canvas.getContext('2d', { alpha: false })
      if (!image) return
      slot = { image, time: now }
    }
    const { image } = slot
    image.drawImage(source, 0, 0, image.canvas.width, image.canvas.height)
    slot.time = now
    this.frames.push(slot)
    this.last = now
    if (final && this.frames.length >= 5) this.start = now
  }

  play(target: HTMLCanvasElement, now: number) {
    if (this.start === undefined) return false
    const elapsed = now - this.start
    const time = this.frames[0].time + elapsed * 0.57
    if (time > this.last + 100 || elapsed > 2300) {
      this.clear()
      return false
    }
    let index = this.frames.length - 1
    while (index > 0 && this.frames[index].time > time) index--
    if (index >= 0 && index !== this.previous) {
      const frame = this.frames[index].image.canvas
      if (target.width !== frame.width || target.height !== frame.height) {
        target.width = frame.width
        target.height = frame.height
      }
      const ctx = target.getContext('2d')
      if (!ctx) return false
      ctx.drawImage(frame, 0, 0)
      this.output = target
      this.previous = index
    }
    return true
  }
  clear() {
    if (this.output) this.output.width = 0
    this.output = undefined
    for (const frame of this.frames) frame.image.canvas.width = 0
    this.frames.length = 0
    this.start = undefined
    this.last = -Infinity
    this.previous = -1
  }
}
