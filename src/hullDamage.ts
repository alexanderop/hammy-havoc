import * as T from 'three'
import { sound, tone } from './audio'
import type { CampaignState } from './campaign'
import { dropTime, relays, overGap } from './shipLayout'
import { spatialMix } from './soundscape'
import { paint, randomSequence, texture } from './surface'

// A strike on the port window trips the overhead conduit at the opposite
// end of the bay. The timing matches the first pass of the raider.
export const impactTime = 0.62

function flareMap() {
  const c = paint(256)
  const g = c.createRadialGradient(128, 128, 1, 128, 128, 128)
  g.addColorStop(0, '#ffffee')
  g.addColorStop(0.11, '#fff0bded')
  g.addColorStop(0.29, '#ffc17788')
  g.addColorStop(0.54, '#ff732636')
  g.addColorStop(1, '#ff300000')
  c.fillStyle = g
  c.fillRect(0, 0, 256, 256)
  return texture(c)
}

// Sparks and flakes of torn metal share a single draw call per impact.
// Compute trajectories from room time so retries and slow frames agree.
function shower(scene: T.Scene, seed: number, map: T.Texture) {
  const root = new T.Group()
  scene.add(root)
  const rng = randomSequence(seed)
  const pieces = Array.from({ length: 132 }, (_, i) => {
    const hot = i % 6 !== 0
    return {
      hot,
      offset: rng() * 0.22,
      x: 1 + rng() * (hot ? 12 : 6),
      y: rng() * 7 - 3.5,
      z: (rng() - 0.35) * 8,
      width: hot ? 0.014 + rng() * 0.023 : 0.14 + rng() * 0.26,
      length: hot ? 0.13 + rng() * 0.36 : 0.21 + rng() * 0.44,
      spin: 3 + rng() * 11,
      life: 1.04 + rng() * 1.04,
    }
  })
  const fragments = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial(),
    pieces.length,
  )
  fragments.frustumCulled = false
  const transform = new T.Object3D()
  const color = new T.Color()
  const flare = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      map,
    }),
  )
  const streak = flare.clone()
  const ring = new T.Mesh(
    new T.TorusGeometry(1, 0.012, 4, 64),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      color: '#ffdb9a',
    }),
  )
  root.add(fragments, flare, streak, ring)
  root.visible = false
  let start = Infinity
  return {
    dispose() {
      fragments.dispose()
    },
    reset() {
      root.visible = false
      start = Infinity
    },
    trigger(time: number, x: number, y: number, z: number, scale: number, camera: T.Camera) {
      start = time
      root.position.set(x, y, z)
      root.scale.setScalar(scale)
      const facing = camera.getWorldDirection(new T.Vector3())
      const { pan, volume } = spatialMix(
        x - camera.position.x,
        z - camera.position.z,
        Math.atan2(facing.x, -facing.z),
        false,
      )
      sound('impact', volume * 1.95, pan, 0.64)
      sound('crack', volume * 1.24, pan, 0.72, 0.11)
      sound('latch', volume * 0.87, pan, 0.66, 0.79)
    },
    update(now: number, camera: T.Camera) {
      const t = now - start
      root.visible = t >= 0 && t < 2.32
      if (!root.visible) return
      const floor = (0.06 - root.position.y) / root.scale.y
      const inward = root.position.x < 0 ? 1 : -1
      const opening = 1 - Math.exp(-22 * t)
      const size = 5.8 + opening * 6
      flare.scale.set(size, size, 1)
      streak.scale.set(size * 2.7, size * 0.097, 1)
      flare.quaternion.copy(camera.quaternion)
      streak.quaternion.copy(camera.quaternion)
      flare.material.opacity = Math.exp(-2.95 * t)
      ring.rotation.y = -inward * 0.86
      ring.scale.setScalar(0.26 + 5.25 * (1 - Math.exp(-2.95 * t)))
      ring.material.opacity = 0.82 * Math.exp(-4.3 * t)
      let count = 0
      for (const p of pieces) {
        const age = t - p.offset
        if (age < 0 || age >= p.life) continue
        // y = v*t - 9*t². Lose most normal momentum on first contact.
        const hit = (p.y + Math.sqrt(p.y * p.y - 36 * floor)) / 18
        const freeFall = overGap(root.position.z + p.z * age * root.scale.z)
        const after = freeFall ? 0 : Math.max(0, age - hit)
        const height =
          after > 0
            ? floor + Math.max(0, after * ((18 * hit - p.y) * 0.27 - 9 * after))
            : age * (p.y - 9 * age)
        const travel = age - after * 0.63
        const vx = p.x * inward
        transform.position.set(vx * travel, height, p.z * travel)
        const fade = Math.min(1, (p.life - age) * 3.2)
        transform.scale.set(p.width * fade, p.width * (p.hot ? 1 : 0.17), p.length * fade)
        if (p.hot) {
          transform.lookAt(
            transform.position.x + vx,
            height + (after ? 0 : p.y - 18 * age),
            transform.position.z + p.z,
          )
          color.setRGB(
            1,
            0.11 + 0.78 * fade * Math.exp(-age * 1.3),
            0.015 + 0.43 * Math.exp(-age * 3),
          )
        } else {
          const roll = Math.min(age, hit + 0.25) * p.spin
          transform.rotation.set(roll, roll * 0.61, roll * 0.87)
          color.set(0x48536a)
        }
        transform.updateMatrix()
        fragments.setMatrixAt(count, transform.matrix)
        fragments.setColorAt(count++, color)
      }
      fragments.count = count
      fragments.instanceMatrix.needsUpdate = true
      if (fragments.instanceColor) fragments.instanceColor.needsUpdate = true
    },
  }
}

export function hullDamage(scene: T.Scene) {
  const map = flareMap()
  const hits = [shower(scene, 281, map), shower(scene, 419, map)]
  let previous = -1,
    stage = -1,
    retry = -1,
    relaysDown = 0
  function update(c: CampaignState, camera: T.Camera, light: T.PointLight) {
    const now = c.roomTime
    if (stage !== c.stage || retry !== c.retries || previous > now) {
      for (const hit of hits) hit.reset()
      previous = -1
      stage = c.stage
      retry = c.retries
      relaysDown = 0
    }
    const crosses = (time: number) => previous < time && now >= time
    if (stage === 0) {
      const t = now - impactTime
      if (crosses(0.09)) sound('boost', 0.37, -0.69, 0.54)
      if (crosses(impactTime)) {
        hits[0].trigger(impactTime, -11.6, 4.52, 68, 1, camera)
        sound('pop', 0.66, -0.48, 0.53)
        tone(103, 1.52, 31, 0.096, 'triangle')
      }
      if (crosses(impactTime + 0.67))
        hits[1].trigger(impactTime + 0.67, 6.83, 7.61, 65, 0.8, camera)
      if (t >= 0 && t < 2.9) {
        const second = t >= 0.67
        light.position.set(second ? 6.83 : -10.78, second ? 6.5 : 4.5, second ? 65 : 68)
        light.color.set('#ff8638')
        light.intensity = 55 + 960 * Math.exp(-4.8 * (second ? t - 0.67 : t))
      }
    } else if (stage === 2) {
      c.relays.forEach((hp, index) => {
        const bit = 1 << index
        if (hp || relaysDown & bit) return
        const relay = relays[index]
        hits[index].trigger(now, relay.x, relay.y, relay.z + 1.24, 0.56, camera)
        relaysDown |= bit
      })
    } else if (stage === 3 && crosses(0.19)) {
      hits[0].trigger(0.19, -6.7, 0.47, -8.8, 0.76, camera)
      hits[1].trigger(0.19, 2.1, 0.53, -20.3, 0.89, camera)
    } else if (stage === 5 && crosses(dropTime)) {
      for (const [i, hit] of hits.entries())
        hit.trigger(dropTime, (i ? 1 : -1) * 4.95, 0.25, -75.5, 0.62, camera)
    }
    previous = now
    for (const hit of hits) hit.update(now, camera)
  }
  return {
    update,
    dispose() {
      for (const hit of hits) hit.dispose()
    },
  }
}
