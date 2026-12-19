import * as T from 'three'
import { cometEject } from './gearMotion'
import { Plating } from './plating'
import { hardware, steel } from './prop'
import { hull } from './receiver'
import type { Weapon } from './equipment'

function brass(group: T.Group) {
  const part = new Plating(1)
  part.cylinder(0, 0, 0, 0.023, 0.107, '#dfa245', 0.026, 12)
  part.cylinder(0, -0.057, 0, 0.028, 0.009, '#ffe7a7', 0.028, 12)
  part.cylinder(0, 0.054, 0, 0.019, 0.002, '#4e3121', 0.019, 12)
  part.cylinder(0, -0.062, 0, 0.012, 0.003, steel)
  return part.pbr(group, hardware)
}

// Record both ends in camera space. The trail follows the actual animated
// edge, including a blocked swing, and expires by age at any refresh rate.
function bladeTrail(group: T.Group) {
  const length = 24
  const samples = Array.from({ length }, () => ({
    base: new T.Vector3(),
    tip: new T.Vector3(),
    at: 0,
  }))
  const geometry = new T.BufferGeometry()
  const points = new T.Float32BufferAttribute(new Float32Array(length * 6), 3)
  const uv = new T.Float32BufferAttribute(new Float32Array(length * 4), 2)
  const indices: number[] = []
  for (let i = 2; i < length * 2; i += 2) indices.push(i - 2, i - 1, i, i, i - 1, i + 1)
  geometry.setIndex(indices)
  geometry.setAttribute('position', points)
  geometry.setAttribute('uv', uv)
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 v;
      void main(){
        float line=exp(-abs(v.x-.94)*64.)+.52*exp(-abs(v.x-.82)*175.);
        float veil=sin(v.x*3.14159)*(.7+.24*sin(110.*v.x+v.y*6.));
        vec3 col=mix(vec3(.18,.32,1.),vec3(.28,.92,1.),v.x)+.62*line;
        gl_FragColor=vec4(col,(line+veil)*v.y*v.y);
      }`,
    }),
  )
  mesh.frustumCulled = false
  group.add(mesh)
  let count = 0
  return (pose: T.Matrix4, t: number) => {
    if (t < 0.08 || t > 0.46 || t <= samples[0].at || t - samples[0].at > 0.1) count = 0
    if (t >= 0.08 && t <= 0.46) {
      const current = samples.pop()!
      current.base.set(0, 0.34, 0).applyMatrix4(pose)
      current.tip.set(-0.256, 2.175, 0).applyMatrix4(pose)
      current.at = t
      samples.unshift(current)
      count = Math.min(length, count + 1)
    }
    mesh.visible = count >= 2
    if (!mesh.visible) return
    for (let i = 0; i < count; i++) {
      const { base, tip, at } = samples[i]
      const fade = Math.max(0, 1 - (t - at) / 0.105)
      points.setXYZ(i * 2, base.x, base.y, base.z)
      points.setXYZ(i * 2 + 1, tip.x, tip.y, tip.z)
      uv.setXY(i * 2, 0, fade)
      uv.setXY(i * 2 + 1, 1, fade)
    }
    points.needsUpdate = uv.needsUpdate = true
    geometry.setDrawRange(0, (count - 1) * 6)
  }
}

export function weaponTraces(rig: T.Group, left: boolean) {
  const group = new T.Group()
  group.matrixAutoUpdate = false
  rig.add(group)
  const trail = left ? undefined : bladeTrail(group)
  const cases = Array.from({ length: 4 }, (_, i) => {
    const mesh = i === 3 ? hull(group) : brass(group)
    mesh.visible = false
    return { mesh, origin: new T.Vector3(), age: Infinity, speed: 0 }
  })
  let slot = 0
  let released = false
  let airborne = false
  return (kind: Weapon, age: number, dt: number, slash: number, zoom: number) => {
    const pump = kind === 'shotgun'
    const eject =
      pump || kind === 'sniper' || kind === 'striker' || kind === 'pulse' || kind === 'pistol'
    if (age === 0) released = false
    const delay = pump ? 0.295 : kind === 'sniper' ? cometEject : 0.026
    const release = eject && !released && age >= delay && age < delay + 0.12
    group.visible = (eject && (release || airborne)) || kind === 'sword'
    if (!group.visible) {
      if (airborne) for (const spent of cases) spent.age = Infinity
      airborne = false
      return
    }
    rig.updateMatrix()
    group.matrix.copy(rig.matrix).invert()
    trail?.(rig.matrix, slash)
    if (release) {
      released = true
      const spent = cases[pump ? 3 : slot++ % 3]
      spent.origin
        .set((left ? 1 : -1) * (kind === 'pistol' ? 0.105 : 0.18), 0.128, -0.025)
        .applyMatrix4(rig.matrix)
      spent.speed = 1.36 + (slot % 3) * 0.12
      spent.age = age - delay
      spent.mesh.scale.setScalar(kind === 'sniper' ? 0.35 : kind === 'pistol' ? 0.213 : 0.25)
    }
    airborne = false
    for (const spent of cases) {
      const { mesh, age: t, origin, speed } = spent
      mesh.visible = eject && t < 0.43
      if (!mesh.visible) {
        spent.age = Infinity
        continue
      }
      airborne = true
      const side = left ? 1 : -1
      mesh.position.set(
        origin.x + side * speed * t,
        origin.y + (1.33 - zoom * 0.65 - 5.8 * t) * t,
        origin.z + 0.46 * t,
      )
      mesh.rotation.set(1.47 + 18 * t, side * t * 13, side * (0.62 + speed * 16 * t))
      spent.age += dt
    }
  }
}
