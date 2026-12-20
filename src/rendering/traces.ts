import * as T from 'three'
import { paint, texture, paw } from '../surface'
import type { Pilot } from '../arena'

// A bounded, single-draw decal pool. Expiration uses presentation time and
// survives camera changes without changing any player or network state.
export function wetTracks(scene: T.Scene, margin: (x: number, z: number) => number) {
  const c = paint(96)
  c.translate(48, 48)
  c.scale(27, 30)
  paw(c, 'white')
  const prints = new T.InstancedMesh(
    new T.PlaneGeometry(0.5, 0.54).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: texture(c),
      transparent: true,
      opacity: 0.49,
      depthWrite: false,
      color: 0x146e93,
    }),
    48,
  )
  prints.frustumCulled = false
  const drops = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({
      color: 0xbfffff,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    }),
    96,
  )
  drops.frustumCulled = false
  scene.add(prints, drops)
  const boots = new Map<number, { wet: number; last: number; side: number; inside: boolean }>()
  const marks = Array.from({ length: prints.instanceMatrix.count }, () => ({
    x: 0,
    z: 0,
    angle: 0,
    born: -20,
  }))
  const spray = Array.from({ length: drops.instanceMatrix.count }, () => ({
    x: 0,
    z: 0,
    angle: 0,
    born: -20,
    speed: 0,
  }))
  const dummy = new T.Object3D()
  let index = 0,
    particle = 0,
    clock = 0
  function splash(x: number, z: number, strength: number) {
    for (let j = 0; j < Math.ceil(12 * strength); j++) {
      const drop = spray[particle]
      particle = (particle + 1) % spray.length
      drop.x = x
      drop.z = z
      drop.angle = j * 2.4
      drop.born = clock
      drop.speed = (2 + (j % 5) * 0.81) * strength
    }
  }
  function update(
    time: number,
    players: Pilot[],
    enabled: boolean,
    disturb: (x: number, z: number, n: number) => void,
  ) {
    if (time < clock || time - clock > 2) {
      boots.clear()
      for (const item of [...marks, ...spray]) item.born = -20
    }
    clock = time
    drops.visible = prints.visible = enabled
    if (!enabled) return
    for (const player of players) {
      const { p, v, id } = player
      if (player.dead) {
        boots.delete(id)
        continue
      }
      const inside = margin(p.x, p.z) > 0 && p.y <= 0.08
      const foot = boots.get(id) ?? { wet: -20, last: -20, side: 1, inside }
      if (inside) {
        if (!foot.inside) disturb(p.x, p.z, Math.min(1.45, 0.64 + Math.abs(v.y) * 0.055))
        foot.wet = time
      } else if (
        p.y === 0 &&
        time - foot.wet < 2.1 &&
        time - foot.last > 0.18 &&
        Math.hypot(v.x, v.z) > 1.2
      ) {
        foot.last = time
        foot.side *= -1
        const stamp = marks[index]
        index = (index + 1) % marks.length
        stamp.born = time
        stamp.angle = Math.atan2(-v.x, -v.z)
        stamp.x = p.x + 0.18 * foot.side * Math.cos(stamp.angle)
        stamp.z = p.z - 0.18 * foot.side * Math.sin(stamp.angle)
      }
      foot.inside = inside
      boots.set(id, foot)
    }
    prints.count = 0
    for (const mark of marks) {
      const age = time - mark.born
      if (age < 0 || age > 3.5) continue
      dummy.position.set(mark.x, 0.025, mark.z)
      dummy.rotation.y = mark.angle
      dummy.scale.setScalar(1 - T.MathUtils.smoothstep(age, 1, 3.5))
      dummy.updateMatrix()
      prints.setMatrixAt(prints.count++, dummy.matrix)
    }
    drops.count = 0
    // Shed a few drops from the cuffs on the first strides back on land.
    for (const player of players) {
      const foot = boots.get(player.id)
      if (!foot || foot.inside || time - foot.wet > 0.8) continue
      for (let i = 0; i < 3; i++) {
        const age = (time - foot.wet + i * 0.12) % 0.36
        dummy.position.set(
          player.p.x + (i - 1) * 0.36,
          player.p.y + 0.8 - age * age * 6,
          player.p.z - 0.1,
        )
        dummy.scale.set(0.025, 0.055, 0.025)
        dummy.updateMatrix()
        drops.setMatrixAt(drops.count++, dummy.matrix)
      }
    }
    for (const drop of spray) {
      const age = time - drop.born
      const h = age * (drop.speed - age * 9.8)
      if (drops.count >= spray.length) break
      if (age < 0 || h < 0) continue
      const r = 0.18 + age * 1.65
      dummy.position.set(
        drop.x + r * Math.sin(drop.angle),
        0.06 + h,
        drop.z + r * Math.cos(drop.angle),
      )
      dummy.scale.set(0.034, 0.058, 0.034)
      dummy.updateMatrix()
      drops.setMatrixAt(drops.count++, dummy.matrix)
    }
    if (prints.count) prints.instanceMatrix.needsUpdate = true
    if (drops.count) drops.instanceMatrix.needsUpdate = true
  }
  return { update, splash }
}
