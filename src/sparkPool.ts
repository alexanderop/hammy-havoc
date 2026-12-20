import * as T from 'three'

export type Spark = {
  p: T.Vector3
  v: T.Vector3
  age: number
  life: number
  size: number
  color: T.Color
  fragment: boolean
  drag: boolean
  // Chip length along its travel direction. Splinters stretch, grains stay round.
  stretch: number
}

// Fixed storage for impact particles. A full room firing in one frame reuses
// the same objects, so sustained fire does not grow the heap or trigger GC.
export class SparkPool {
  private readonly store: Spark[]
  private live = 0
  constructor(readonly limit: number) {
    this.store = Array.from({ length: limit }, () => ({
      p: new T.Vector3(),
      v: new T.Vector3(),
      age: 0,
      life: 0,
      size: 0,
      color: new T.Color(),
      fragment: false,
      drag: false,
      stretch: 1,
    }))
  }
  get items(): readonly Spark[] {
    return this.store
  }
  get count() {
    return this.live
  }
  get full() {
    return this.live >= this.limit
  }
  spawn(at: T.Vector3, life: number, size: number, fragment: boolean) {
    if (this.full) return undefined
    const s = this.store[this.live++]
    s.p.copy(at)
    s.v.set(0, 0, 0)
    s.age = 0
    s.life = life
    s.size = size
    s.fragment = fragment
    s.drag = false
    s.stretch = 1
    return s
  }
  advance(dt: number, gravity: number, drag: number) {
    const items = this.store
    for (let i = 0; i < this.live;) {
      const s = items[i]
      if (s.drag) s.v.multiplyScalar(drag)
      s.age += dt
      s.v.y -= dt * gravity
      s.p.addScaledVector(s.v, dt)
      if (s.age < s.life && s.p.y > -0.08) {
        i++
        continue
      }
      // Swap the expired spark behind the live range and test the moved one.
      const last = --this.live
      items[i] = items[last]
      items[last] = s
    }
  }
  clear() {
    this.live = 0
  }
}
