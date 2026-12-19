import * as T from 'three'
import type { Orb, Pilot } from './arena'
import { aurora, bloom, dragon, flux, heated, type Heated } from './equipment'

// Blender anchors in the first-person rig's local space.
export const emitters = {
  arc: new T.Vector3(0, 0.1, -1.52),
  thorn: new T.Vector3(0, 0.08, -0.86),
  striker: new T.Vector3(0, 0.086, -1.42),
  pulse: new T.Vector3(0, 0.086, -1.42),
  pistol: new T.Vector3(0, 0.086, -0.72),
  flux: new T.Vector3(0, 0.118, -0.74),
  bloom: new T.Vector3(0, 0.086, -1.25),
  rocket: new T.Vector3(0, 0.276, -1.76),
  shotgun: new T.Vector3(0, 0.086, -1.47),
  sniper: new T.Vector3(0, 0.086, -2.04),
  aurora: new T.Vector3(0, 0.088, -1.19),
  meteor: new T.Vector3(0, 0.11, -1.52),
  dragon: new T.Vector3(0, 0.098, -1.36),
}

// Paired shots already originate at the Ranger's shoulders. Connect just
// the first metres of flight to the much closer first-person grip and blend
// back onto the authoritative path. Never move an attached crystal.
export function pairedFlight(o: Orb, me: Pilot, right: T.Group, left: T.Group): Orb {
  if (o.owner !== me.id || o.attached !== -1) return o
  const { kind } = o
  if (kind !== 'bloom' && kind !== 'flux' && kind !== 'aurora') return o
  const hand = o.offhand ? left : right
  if (!hand.visible || me.slots[o.offhand ? 1 - me.slot : me.slot].kind !== kind) return o
  const profile = kind === 'flux' ? flux : kind === 'bloom' ? bloom : aurora
  const seconds = Math.max(0, profile.flight - o.time)
  const distance = seconds * (o.charged ? flux.chargedSpeed : profile.speed)
  if (distance >= 5) return o
  const muzzle = hand.localToWorld(emitters[kind].clone())
  const t = (1 - distance / 5) ** 2
  return {
    ...o,
    p: {
      x: o.p.x + (muzzle.x + seconds * o.v.x - o.p.x) * t,
      y: o.p.y + (muzzle.y + seconds * o.v.y - o.p.y) * t,
      z: o.p.z + (muzzle.z + seconds * o.v.z - o.p.z) * t,
    },
  }
}

const capacity = 768
function makeClouds() {
  const geo = new T.PlaneGeometry()
  const tint = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
  geo.setAttribute('tint', tint)
  // Rotate each billow in its own plane. Distort the radial falloff with
  // several scales of turbulence so neighboring puffs join without hard edges.
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 tint;
      varying vec4 pigment;
      varying vec2 coord;
      void main() {
        pigment = tint;
        coord = uv * 2. - 1.;
        vec4 eye = modelViewMatrix * instanceMatrix[3];
        // A camera passing through smoke must not fill the entire visor.
        float nearFade = smoothstep(.16, .79, -eye.z);
        pigment.a *= nearFade;
        eye.xy += mat2(instanceMatrix) * position.xy * nearFade;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec4 pigment;
      varying vec2 coord;
      void main(){
        vec2 p = coord;
        float eddy = sin(7.*p.x+sin(11.*p.y)) * sin(9.*p.y);
        float fringe = sin(27.*p.x-13.*p.y) * sin(18.*p.y+eddy*4.);
        float r = length(p) * (1. + .14*eddy + .08*fringe);
        float density = 1.-smoothstep(.15,.83,r);
        vec3 light=pigment.rgb*(1.25-.45*r);
        // Keep the fire translucent where successive puffs overlap the sight.
        if (pigment.r>1.3 && pigment.b<pigment.r*.55) {
          float roll=sin(21.*r+5.*eddy+fringe*1.6);
          float heat=clamp(1.-1.4*r+.23*roll+.13*fringe,0.,1.);
          light=mix(vec3(.74,.035,.003),light,heat*heat);
          density*=.25+.75*heat;
        }
        gl_FragColor = vec4(light, pigment.a * density);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.InstancedMesh(geo, material, capacity)
  mesh.frustumCulled = false
  mesh.count = 0
  return { mesh, tint }
}

type Mist = { p: T.Vector3; color: number; age: number; life: number; size: number; angle: number }

// One draw for the dense, directional cores and one for the much softer
// vapor, flame and wakes. Flight and scorch lifetimes come from the simulation.
export class EnergyField {
  readonly clouds = makeClouds()
  readonly cores = new T.InstancedMesh(
    new T.SphereGeometry(1, 10, 6),
    new T.MeshBasicMaterial(),
    capacity,
  )
  private mist: Mist[] = []
  private expired = new Map<number, number>()
  private pose = new T.Object3D()
  private color = new T.Color()
  private axis = new T.Vector3(0, 0, 1)
  private dir = new T.Vector3()
  private offset = new T.Vector3()
  private at = new T.Vector3()
  private trail = new T.Vector3()
  constructor(scene: T.Scene) {
    this.cores.frustumCulled = false
    this.cores.count = 0
    this.cores.setColorAt(0, this.color)
    scene.add(this.cores, this.clouds.mesh)
  }
  puff(p: T.Vector3, color: number, size: number, life: number) {
    if (this.mist.length >= 96) return
    this.mist.push({ p: p.clone(), age: 0, color, size, life, angle: Math.random() * 6.28 })
  }
  private cloud(p: T.Vector3, size: number, angle: number, rgb: number, alpha: number, glow = 1) {
    const { mesh, tint } = this.clouds
    if (mesh.count >= capacity || size <= 0 || alpha <= 0) return
    const c = this.color.setHex(rgb).multiplyScalar(glow)
    tint.setXYZW(mesh.count, c.r, c.g, c.b, alpha)
    this.pose.position.copy(p)
    this.pose.scale.set(size, size, 1)
    this.pose.rotation.set(0, 0, angle)
    this.pose.updateMatrix()
    mesh.setMatrixAt(mesh.count++, this.pose.matrix)
  }
  private core(p: T.Vector3, radius: number, length: number, rgb: number) {
    if (this.cores.count >= capacity) return
    this.pose.position.copy(p)
    this.pose.scale.set(radius, radius, length)
    this.pose.quaternion.setFromUnitVectors(this.axis, this.dir)
    this.pose.updateMatrix()
    this.cores.setColorAt(this.cores.count, this.color.setHex(rgb))
    this.cores.setMatrixAt(this.cores.count++, this.pose.matrix)
  }
  private ember(o: Orb) {
    const t = o.time / dragon.scorch
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + o.time * 2
      const u = (2 + i * 0.31 - o.time * 2) % 1
      const at = this.at.set(
        o.p.x + 0.44 * Math.cos(a),
        o.p.y + u - 0.55,
        o.p.z + 0.44 * Math.sin(a),
      )
      this.cloud(
        at,
        (0.32 + u * 0.28) * Math.sqrt(t),
        a,
        i % 2 ? 0xff6134 : 0xffbc47,
        (1 - u) * 0.92,
      )
    }
  }
  private flame(o: Orb, travel: number, near: number) {
    const progress = 1 - o.time / dragon.flight
    // Once a plume nears the end of its reach, let a darker cloud drift up
    // and dissipate after the bright core vanishes.
    if (o.time < 0.07 && !this.expired.has(o.id)) {
      this.expired.set(o.id, 0.15)
      this.puff(this.at, 0x443746, 1.65, 0.85)
    }
    const length = dragon.speed * 0.075
    for (let i = 0; i < 5; i++) {
      const back = (length * i) / 5
      if (back > travel) break
      const t = Math.max(0, progress - back / (dragon.speed * dragon.flight))
      const angle = o.id * 2.4 + t * 9 + i * 0.65
      const at = this.trail.copy(this.at).addScaledVector(this.dir, -back)
      at.y += t * (0.18 + Math.sin(angle) * 0.23)
      at.x += t * Math.cos(angle) * 0.21
      at.z += t * Math.sin(angle) * 0.21
      const size = 0.34 + t * 1.91
      const strength = near * Math.min(1, o.time * 12)
      this.cloud(at, size, angle, t > 0.7 ? 0xff4104 : 0xff9a0b, strength * 0.57, 2.15)
      this.cloud(
        at,
        size * (0.57 - t * 0.33),
        -angle,
        t > 0.67 ? 0xffaf26 : 0xffed9b,
        strength * 0.66,
        6.2 - t * 3.2,
      )
    }
  }
  private bolt(kind: Heated, o: Orb, travel: number, near: number) {
    const lob = kind === 'meteor'
    const tail = Math.min(travel * 0.85, lob ? 1.32 : 1.68)
    this.core(
      this.at,
      near * (lob ? 0.185 : 0.078),
      near * (lob ? 0.22 : 0.16),
      lob ? 0xf3ffd9 : 0xe7fbff,
    )
    this.core(
      this.trail.copy(this.at).addScaledVector(this.dir, -tail * 0.48),
      near * (lob ? 0.079 : 0.036),
      tail * 0.5,
      lob ? 0xbbf840 : 0x87ceff,
    )
    for (let i = 0; i < 5; i++) {
      const u = i * 0.22
      const angle = o.id * 2.4 + o.time * 8 + u * 4
      const at = this.trail.copy(this.at).addScaledVector(this.dir, -tail * u)
      if (lob) {
        at.y += near * 0.095 * Math.sin(angle)
        at.x += near * 0.095 * Math.cos(angle)
        if (i) this.core(at, near * 0.075 * (1 - u), near * 0.12 * (1 - u), 0xcaff58)
      }
      this.cloud(
        at,
        near * (lob ? 1.14 : 0.59) * (1 - u * 0.61),
        angle,
        lob ? 0xbaff35 : 0x59adff,
        0.55 * (1 - u),
      )
    }
  }
  update(
    orbs: Orb[],
    me: Pilot,
    camera: T.PerspectiveCamera,
    hand: T.Group,
    dt: number,
    pilots: Pilot[],
  ) {
    const { mesh, tint } = this.clouds
    this.cores.count = mesh.count = 0
    for (const [id, remaining] of this.expired) {
      if (remaining <= dt) this.expired.delete(id)
      else this.expired.set(id, remaining - dt)
    }
    for (let i = this.mist.length - 1; i >= 0; i--) {
      const m = this.mist[i]
      m.age += dt
      const t = m.age / m.life
      if (t >= 1) {
        this.mist.splice(i, 1)
        continue
      }
      m.p.y += dt * 0.91
      m.p.x += dt * 0.36 * Math.sin(m.angle)
      this.cloud(m.p, m.size * (0.65 + t), m.angle + t * 1.17, m.color, 0.38 * (1 - t) ** 2)
    }
    for (const o of orbs) {
      const kind = o.kind
      if (kind !== 'aurora' && kind !== 'meteor' && kind !== 'dragon') continue
      if (kind === 'dragon' && o.attached >= 0) {
        if (o.attached !== me.id || !me.first) this.ember(o)
        continue
      }
      const { flight, speed } = heated[kind]
      const travel = Math.max(0, flight - o.time) * speed
      this.dir.set(o.v.x, o.v.y, o.v.z).normalize()
      this.at.set(o.p.x, o.p.y, o.p.z)
      const fp = o.owner === me.id && hand.visible && me.slots[me.slot].kind === kind
      if (travel < 5 && o.attached !== -2 && !o.offhand && !pilots[o.owner]?.dual) {
        // Shots originate at eye level. Use the animated muzzle in first
        // person and the shoulder offset from the launch event in world space.
        if (fp) hand.localToWorld(this.offset.copy(emitters[kind])).sub(camera.position)
        else {
          this.offset.set(-this.dir.z, 0, this.dir.x).normalize().multiplyScalar(0.53)
          this.offset.y -= 0.36
          this.offset.addScaledVector(this.dir, 0.75)
        }
        this.at.addScaledVector(this.offset, (1 - travel / 5) ** 2)
      }
      const distance = this.at.distanceTo(camera.position)
      if (distance < 0.42) continue
      if (kind === 'dragon') this.flame(o, travel, Math.min(1, distance * 0.35))
      else this.bolt(kind, o, travel, Math.min(1, distance * 0.31))
    }
    if (mesh.count) mesh.instanceMatrix.needsUpdate = tint.needsUpdate = true
    if (this.cores.count) {
      this.cores.instanceMatrix.needsUpdate = true
      if (this.cores.instanceColor) this.cores.instanceColor.needsUpdate = true
    }
  }
}
