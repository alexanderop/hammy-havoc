import * as T from 'three'
import { tier, type Driver } from './simulation'

// A bounded strip of road-space contacts for the whole grid. Each segment
// owns both ends so a hop, respawn or culled rival never leaves a long chord.
export function tyreTrails(scene: T.Scene) {
  const capacity = 1280
  const geometry = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(capacity * 12), 3)
  const color = new T.BufferAttribute(new Float32Array(capacity * 12), 3)
  const birth = new T.BufferAttribute(new Float32Array(capacity * 4), 1)
  for (const data of [position, color, birth]) data.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', position)
  geometry.setAttribute('tint', color)
  geometry.setAttribute('birth', birth)
  const indices = []
  for (let i = 0; i < capacity * 4; i += 4) indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
  geometry.setIndex(indices)
  geometry.setDrawRange(0, 0)
  const now = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: { now },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      attribute float birth;
      attribute vec3 tint;
      varying vec4 paint;
      uniform float now;
      void main(){
        float fade = 1.-smoothstep(.15,1.35,now-birth);
        paint = vec4(tint,fade*.68);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `varying vec4 paint;
      void main(){gl_FragColor=paint;
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  scene.add(mesh)
  const colors = ['#151436', '#27dbff', '#ff9e1d', '#ff3ed9'].map((c) => new T.Color(c))
  const tracks = new Map<number, { distance: number; contacts: T.Vector3[] }>()
  let cursor = 0
  const edge = new T.Vector3()
  function reset() {
    tracks.clear()
    cursor = 0
    geometry.setDrawRange(0, 0)
  }
  function mark(driver: Driver, root: T.Group, group: T.Group, time: number) {
    const index = driver.id
    if (
      !root.visible ||
      !driver.drift ||
      driver.air ||
      driver.hop ||
      driver.fall ||
      driver.flux > 0.58
    ) {
      tracks.delete(index)
      return
    }
    let previous = tracks.get(index)
    if (previous && driver.d - previous.distance < 0.52 && previous.distance <= driver.d) return
    const link = previous && driver.d > previous.distance && driver.d - previous.distance < 6.5
    if (!previous) {
      previous = { distance: driver.d, contacts: Array.from({ length: 4 }, () => new T.Vector3()) }
      tracks.set(index, previous)
    }
    previous.distance = driver.d
    const tint = colors[tier(driver)]
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1
      edge.set(side * 1.14 + (i % 2 ? 0.17 : -0.17), 0, 1.04).applyQuaternion(group.quaternion)
      edge.y = 0.11
      edge.applyQuaternion(root.quaternion).add(root.position)
      const last = previous.contacts[i]
      if (link) {
        const n = (cursor % capacity) * 4 + (i % 2)
        position.setXYZ(n, last.x, last.y, last.z)
        position.setXYZ(n + 2, edge.x, edge.y, edge.z)
        for (const v of [n, n + 2]) {
          color.setXYZ(v, tint.r, tint.g, tint.b)
          birth.setX(v, time)
        }
        if (i % 2) cursor++
      }
      last.copy(edge)
    }
    if (!link) return
    geometry.setDrawRange(0, Math.min(cursor, capacity) * 6)
    position.needsUpdate = color.needsUpdate = birth.needsUpdate = true
  }
  return { reset, mark, now }
}
