import * as T from 'three'
import { randomSequence } from '../surface'

export function particles(scene: T.Scene, camera: T.PerspectiveCamera) {
  const rng = randomSequence(17)
  const temp = new T.Object3D()
  const streaks = new T.InstancedMesh(
    new T.BoxGeometry(0.012, 0.012, 1),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    92,
  )
  const confetti = new T.InstancedMesh(
    new T.PlaneGeometry(0.09, 0.21),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    410,
  )
  scene.add(camera)
  camera.add(streaks, confetti)
  streaks.frustumCulled = confetti.frustumCulled = false
  const lines = Array.from({ length: streaks.count }, (_, i) => {
    const a = 2 * Math.PI * rng(),
      r = 3 + 3 * rng()
    streaks.setColorAt(i, new T.Color(i % 2 ? '#b4faff' : '#f3dbff'))
    return { start: rng(), x: Math.cos(a) * r * 1.65, y: Math.sin(a) * r }
  })
  const paper = Array.from({ length: confetti.count }, (_, i) => {
    confetti.setColorAt(i, new T.Color().setHSL(rng(), 1, 0.64))
    return { x: rng() * 25 - 12.5, y: rng(), z: -3 - rng() * 12, spin: rng() * 6 }
  })
  let end = 0
  return (time: number, strength: number, finish: boolean) => {
    if (!finish) end = time
    streaks.visible = strength > 0.02 && !finish
    if (streaks.visible) {
      streaks.material.opacity = 0.44 * strength
      lines.forEach(({ start, x, y }, i) => {
        const t = (start + time * 2.7) % 1
        temp.position.set(x, y, -14 + t * 13)
        temp.scale.set(1, 1, 1.9 * t)
        temp.updateMatrix()
        streaks.setMatrixAt(i, temp.matrix)
      })
      streaks.instanceMatrix.needsUpdate = true
    }
    const age = time - end
    confetti.visible = finish && age < 5
    if (!confetti.visible) return
    paper.forEach(({ x, y, z, spin }, i) => {
      const t = age * (3 + spin * 0.53)
      temp.position.set(x + Math.sin(t + spin), 9 - 2 * y - t + Math.cos(t), z)
      temp.rotation.set(t * 2, spin + t * 1.25, t)
      temp.scale.setScalar(1)
      temp.updateMatrix()
      confetti.setMatrixAt(i, temp.matrix)
    })
    confetti.instanceMatrix.needsUpdate = true
  }
}
