import * as T from 'three'
import { isMesh } from '../mesh'

/** Runs every baked paint colour through `tone`. Lamps and signs keep theirs. */
export function repaint(objects: readonly T.Object3D[], tone: (color: T.Color) => void) {
  const color = new T.Color(),
    toned = new T.Color()
  for (const root of objects)
    root.traverse((o) => {
      if (!isMesh(o, T.MeshPhongMaterial) || !o.material.vertexColors) return
      const paint = o.geometry.getAttribute('color')
      let last = -1
      for (let i = 0; i < paint.count; i++) {
        color.fromBufferAttribute(paint, i)
        // Neighbouring vertices nearly always share one colour.
        const key = color.getHex()
        if (key !== last) {
          last = key
          tone(toned.copy(color))
        }
        paint.setXYZ(i, toned.r, toned.g, toned.b)
      }
    })
}
