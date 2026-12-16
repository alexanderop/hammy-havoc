import * as T from 'three'
import { clamp, type State, type Input } from './arena'
import { crew, type Vehicle } from './vehicles'
import { shuttle, type Exhaust } from './shuttle'
import { Shapes } from './shapes'
import { pivot } from './sculpt'
import { plume } from './aircraft'
import { rollProgress } from './kestrel'
import { footfall } from './footfall'

const steel = '#66788c',
  ink = '#192536',
  ice = '#89faff',
  orange = '#ff6919'
const { smoothstep } = T.MathUtils

// Keep samples in world space so the wake describes the actual path,
// including a turn or a sudden stop. Reuse the strip and its history.
export function wingVapor(
  group: T.Group,
  craft: T.Group,
  side: number,
  anchor = new T.Vector3(side * 2.94, 0.196, 1.79),
) {
  const count = 21
  const path = Array.from({ length: count }, () => ({ p: new T.Vector3(), time: -1, strength: 0 }))
  const geo = new T.BufferGeometry(),
    indices: number[] = []
  const positions = new T.BufferAttribute(new Float32Array(count * 6), 3)
  const colors = new T.BufferAttribute(new Float32Array(count * 6), 3)
  geo.setAttribute('position', positions)
  geo.setAttribute('color', colors)
  for (let i = 0; i < count - 1; i++) {
    const j = i * 2
    indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
  }
  geo.setIndex(indices)
  const strip = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.59,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    }),
  )
  strip.frustumCulled = false
  group.add(strip)
  const tip = new T.Vector3()
  let last = -1,
    lastVisible = -1,
    head = 0
  return (time: number, strength: number, yaw: number) => {
    if (strength > 0.001) lastVisible = time
    if (time - lastVisible > 0.34) {
      strip.visible = false
      return
    }
    strip.visible = true
    craft.localToWorld(tip.copy(anchor))
    if (time - last > 0.34 || tip.distanceToSquared(path[head].p) > 36) {
      for (const sample of path) {
        sample.p.copy(tip)
        sample.strength = 0
      }
    }
    if (time - last >= 1 / 60) {
      last = time
      head = (head + 1) % count
      const sample = path[head]
      sample.p.copy(tip)
      sample.time = time
      sample.strength = strength
    }
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw)
    for (let i = 0; i < count; i++) {
      const sample = path[(head - i + 1 + count) % count]
      const point = i ? sample.p : tip
      const age = i ? clamp((time - sample.time) / 0.34, 0, 1) : 0
      const alpha = (i ? sample.strength : strength) * (1 - age) ** 2
      const x = point.x - group.position.x,
        y = point.y - group.position.y,
        z = point.z - group.position.z
      const w = 0.026 + 0.104 * age
      for (let j = 0; j < 2; j++) {
        const spread = j ? w : -w
        positions.setXYZ(
          i * 2 + j,
          x * cos + z * sin + spread * side,
          y + spread * 0.55,
          z * cos - x * sin,
        )
        colors.setXYZ(i * 2 + j, alpha * 0.36, alpha * 0.85, alpha)
      }
    }
    positions.needsUpdate = colors.needsUpdate = true
  }
}

const finishes = { [steel]: 'brushed', [ink]: 'graphite' } as const
function landingGear(craft: T.Group, x: number, z: number) {
  const joint = pivot(craft, x, -0.21, z),
    s = new Shapes()
  s.cylinder(0, -0.33, 0, 0.071, 0.73, steel)
  s.cylinder(0, -0.21, 0, 0.113, 0.39, ink)
  s.box(0, -0.69, 0, 0.32, 0.13, 0.61, ink, 0.055)
  s.box(0, -0.62, 0, 0.28, 0.05, 0.38, orange)
  s.pbr(joint, finishes)
  return (retract: number, compression: number) => {
    joint.rotation.x = (x ? 1 : -1) * retract * 1.52
    joint.position.y = -0.21 + 0.21 * retract + compression
    joint.visible = retract < 0.99
  }
}

function wing(group: T.Group, craft: T.Group, k: number, wind: { value: number }) {
  const s = new Shapes(),
    flap = pivot(craft, k * 1.93, 0.041, 1.54)
  flap.rotation.order = 'YXZ'
  flap.rotation.y = -k * 0.22
  s.box(0, 0, 0.164, 0.77, 0.068, 0.36, steel, 0.025)
  s.box(0, 0.034, 0.22, 0.71, 0.023, 0.12, orange)
  for (const side of [-1, 1]) s.box(side * 0.22, 0.025, 0.02, 0.08, 0.08, 0.18, ink)
  s.pbr(flap, finishes)
  const pod = pivot(craft, k * 1.62, -0.13, 0.37)
  s.cylinder(0, -0.02, 0, 0.23, 0.27, steel, 0.19, 12)
  s.cylinder(0, -0.16, 0, 0.204, 0.085, ink, 0.214, 12)
  s.pbr(pod, finishes)
  s.cylinder(0, -0.21, 0, 0.16, 0.03, ice, 0.16, 12)
  s.lights(pod)
  const wash = plume(1.48, 0.154, ice, wind)
  wash.position.y = -0.22
  pod.add(wash)
  const vapor = wingVapor(group, craft, k)
  return (v: Vehicle, t: number, throttle: number, lift: number, power: number) => {
    const f = v.airframe!
    flap.rotation.x = clamp(0.65 * f.bank * k - 0.8 * f.pitch - 0.12 * lift, -0.54, 0.54)
    pod.rotation.x = -1.24 * throttle
    pod.rotation.z = -f.bank * 0.62
    wash.visible = power > 0.01
    wash.scale.y =
      power * (0.35 + 0.75 * lift) * (1 - 0.66 * throttle) * (1 + 0.05 * Math.sin(t * 46 + k))
    const turnMist =
      smoothstep(throttle, 0.42, 0.98) * (0.22 + 0.78 * Math.max(f.boost, Math.abs(f.bank) * 1.5))
    vapor(t, power * Math.max(turnMist, Math.sin(Math.PI * rollProgress(f.rollCooldown))), v.yaw)
  }
}

// Keep the full rig and the distant silhouette in phase during a roll.
export function wingAngle(f: NonNullable<Vehicle['airframe']>) {
  const roll = rollProgress(f.rollCooldown)
  return f.bank - f.rollSide * 2 * Math.PI * roll * roll * (3 - 2 * roll)
}

export function kestrel() {
  const group = new T.Group(),
    wind = { value: 0 },
    jets: Exhaust[] = []
  const craft = shuttle(wind, jets),
    shadow = footfall().mesh
  const legs = [
    landingGear(craft, 0, -1.62),
    landingGear(craft, -0.92, 0.94),
    landingGear(craft, 0.92, 0.94),
  ]
  const wings = [wing(group, craft, -1, wind), wing(group, craft, 1, wind)]
  shadow.scale.set(3.5, 2.85, 1)
  group.add(shadow, craft)
  let power = 0,
    previousHeight = 0,
    landing = 0,
    previousClimb = 0,
    throttle = 0
  return {
    group,
    update(
      v: Vehicle,
      state: State,
      index: number,
      _id: number,
      _view: Input,
      dt: number,
      t: number,
    ) {
      group.visible = !v.wait
      if (v.wait) {
        power = landing = previousHeight = throttle = 0
        return
      }
      const f = v.airframe!,
        height = f.clearance
      const pilot = crew(state, index, 'driver')
      const forward = v.v.x * Math.sin(v.yaw) - v.v.z * Math.cos(v.yaw)
      const airborne = smoothstep(height, 0, 1.7)
      power += ((pilot || height > 0.1 ? 1 : 0) - power) * (1 - Math.exp(-9 * dt))
      throttle += (clamp(forward / 32, 0, 1) - throttle) * (1 - Math.exp(-10 * dt))
      const lift = clamp(0.52 + v.v.y * 0.025, 0, 1)
      if (previousHeight > 0.025 && height <= 0.025 && previousClimb < -0.25) landing = 1
      landing = Math.max(0, landing - dt * 2.8)
      const compression = 0.115 * landing * Math.sin(landing * Math.PI)
      previousHeight = height
      previousClimb = v.v.y
      group.position.copy(v.p)
      group.rotation.y = -v.yaw
      wind.value += dt * (2 + 3 * f.boost + throttle)
      const idle = airborne * (1 - throttle)
      craft.position.y = 0.965 + 0.078 * Math.sin(t * 2.65) * idle - compression
      craft.rotation.x = f.pitch + 0.012 * Math.sin(t * 2.27) * idle
      craft.rotation.z = wingAngle(f) + 0.017 * Math.sin(t * 1.91) * idle
      const retract = smoothstep(height, 0.32, 4.2)
      for (const move of legs) move(retract, compression)
      shadow.material.uniforms['height'].value = height * 0.19
      shadow.material.uniforms['impact'].value = landing
      shadow.position.y = 0.073 - height
      shadow.visible = height < 5
      for (const move of wings) move(v, t, throttle, lift, power)
      for (const { engine, flame, flare } of jets) {
        const pulse = 1 + 0.035 * Math.sin(t * 53 + engine.position.x)
        const burn = power * (0.21 + 0.52 * throttle + 0.58 * f.boost) * pulse
        engine.visible = flame.visible = flare.visible = power > 0.02
        engine.scale.y = burn
        flame.scale.setScalar(0.81 + burn * 1.04)
        flare.scale.set(1.3 + 2.2 * burn, 0.064 + 0.097 * burn, 1)
      }
    },
  }
}
