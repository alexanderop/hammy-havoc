import * as T from 'three'
import { plume } from '../aircraft'
import { footfall } from '../footfall'
import { defaultCourse } from './tracks/registry'
import { afterburner } from './afterburner'
import { trickPhase } from './motion'
import { solarSail } from './sail'
import { rescueDrone } from './rescue'
import { driverView, type Reaction } from './driverView'
import { kart } from './kart'
import { pickupBurst, starOrbit } from './itemView'
import { kartPowers } from './powerView'
import { fluxTime, hopHeight, tier, type Driver } from './simulation'

export function raceCar(p: Driver, track = defaultCourse) {
  const { inFlux } = track
  const root = new T.Group(),
    group = new T.Group()
  const shadow = footfall().mesh
  shadow.scale.set(2.6, 3.1, 1)
  shadow.position.y = 0.105
  root.add(group, shadow)
  const { body, wheels } = kart(group, p.car, p.skin)
  let sail: ReturnType<typeof solarSail> | undefined
  let drone: ReturnType<typeof rescueDrone> | undefined
  const exhaust = afterburner(group)
  const pilot = driverView(body, p.skin, p.character)
  const effects = kartPowers(root, group, track)
  const burst = pickupBurst(root)
  const orbit = starOrbit(group)
  const tint = new T.Color()
  const shield = new T.Mesh(
    new T.SphereGeometry(1, 32, 20),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { tint: { value: tint } },
      vertexShader: `varying vec3 n; varying vec3 v;varying vec2 coord;
    void main(){coord=uv;n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 n; varying vec3 v; varying vec2 coord;uniform vec3 tint;
    void main(){
      float d=1.-abs(dot(normalize(n),normalize(v)));
      float grid=step(.93,fract(coord.y*20.))*.12;
      gl_FragColor=vec4(tint,.035+grid+pow(d,2.)*.9);
      #include <colorspace_fragment>
    }`,
    }),
  )
  shield.scale.set(2.32, 1.87, 2.95)
  shield.position.y = 1.23
  group.add(shield)
  const nova = new T.Mesh(
    new T.TorusGeometry(1, 0.018, 6, 64),
    new T.MeshBasicMaterial({
      transparent: true,
      color: '#ff82ff',
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  nova.rotation.x = Math.PI / 2
  nova.position.y = 0.9
  root.add(nova)
  const wind = { value: 0 }
  const jets = [-1, 1].map((k) => {
    const mesh = plume(1, 0.42, p.car === 'skimmer' ? '#ff8bff' : '#8cffff', wind, true)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(k * 0.555, 0.83, 1.96)
    body.add(mesh)
    return mesh
  })
  const flash = new T.Mesh(
    new T.IcosahedronGeometry(0.54),
    new T.MeshBasicMaterial({
      color: '#b8ffff',
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  group.add(flash)
  const sparks = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 40)
  sparks.frustumCulled = false
  group.add(sparks)
  const temp = new T.Object3D()
  let slide = 0,
    lean = 0,
    drive = 0,
    bank = 0,
    punch = 0,
    previousBoost = 0,
    landing = 0,
    previousAir = 0,
    previousHop = 0,
    smoothSpeed = 0
  function update(car: Driver, time: number, dt: number, reaction: Reaction) {
    if (car.fall) drone ??= rescueDrone(root)
    drone?.(car, time)
    const ease = 1 - Math.exp(-dt * 12)
    if (car.d < 0 && !car.speed) {
      slide =
        lean =
        drive =
        bank =
        punch =
        previousBoost =
        landing =
        previousAir =
        previousHop =
        smoothSpeed =
          0
    }
    if (car.boost > previousBoost) punch = 1
    punch *= Math.exp(-dt * 6)
    previousBoost = car.boost
    if (previousHop && !car.hop && !car.vy) landing = 0.48
    if (!car.air && previousAir && !car.fall) landing = 1
    const lift = car.air || car.fall ? 0 : hopHeight(car)
    const compression = Math.sin(landing * Math.PI * 2) * landing
    // A snapshot can span several display frames. Smooth speed before deriving body pitch.
    smoothSpeed += (car.speed - smoothSpeed) * (1 - Math.exp(-dt * 9))
    const acceleration = (car.speed - smoothSpeed) * 9
    const tilt = Math.min(1, car.speed / 32)
    slide += (car.drift - slide) * (1 - Math.exp(-dt * 17))
    lean += ((0.64 * car.steer + 0.46 * slide) * tilt - lean) * ease
    drive += (T.MathUtils.clamp(acceleration / 52, -1, 1) + 0.26 * tilt - drive) * ease
    const fold = inFlux(car.d) ? 1 : 0
    bank +=
      ((car.car === 'skimmer' ? 0.74 + 0.26 * fold : fold) * tilt - bank) * (1 - Math.exp(-dt * 6))
    previousAir = car.air
    previousHop = car.hop
    landing = Math.max(0, landing - dt * 3)
    wind.value = time * 7
    flash.visible = car.cool > 0.062
    flash.scale.setScalar(Math.max(0, car.cool - 0.06) * 14)
    flash.position.set(car.flash * 0.72, 0.73, -1.96)
    const roll = car.stun ? (car.stun / 0.74) * Math.PI * 2 : 0
    const trick = trickPhase(car)
    if (car.gliding) sail ??= solarSail(group, car.car)
    sail?.(car, time)
    const flip = trick * Math.PI * 2
    const twist = car.trickSide * Math.sin(trick * Math.PI)
    const spin =
      car.flux > 0.58 && !car.stun ? T.MathUtils.smootherstep(fluxTime - car.flux, 0, 0.62) : 0
    const yaw = roll - car.heading - car.steer * 0.1 - slide * 0.51
    group.rotation.set(
      0.37 * Math.abs(twist),
      yaw - twist * 1.24 + spin * Math.PI * 2 * (car.id % 2 ? 1 : -1),
      -(car.trickSide || 1) * flip - (car.gliding ? lean * 0.36 : 0),
      'YXZ',
    )
    shadow.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ')
    const pivot = -1.17 * Math.sin((car.trickSide || 1) * flip)
    group.position.x = pivot * Math.cos(group.rotation.y)
    group.position.z = -pivot * Math.sin(group.rotation.y)
    group.position.y =
      0.022 +
      lift +
      car.air +
      bank * 0.17 +
      0.47 * Math.sin(spin * Math.PI) +
      (car.trick ? 1.28 * (1 - Math.cos(group.rotation.z)) : 0)
    shadow.visible = !car.fall
    shadow.material.uniforms['height'].value = car.air + lift
    shadow.material.uniforms['impact'].value = landing
    const rev = car.speed === 0 && car.d < 0 && car.launch ? Math.min(car.launch * 4, 1) : 0
    body.position.y =
      rev * (0.038 * Math.sin(time * 42) - 0.059) +
      0.012 * Math.sin(car.d * 0.58) * tilt +
      compression * 0.17 +
      0.06 * bank * Math.sin(time * 5)
    body.rotation.x = car.air
      ? car.vy * 0.016
      : drive * 0.102 + compression * 0.045 + punch * 0.075 + rev * 0.057
    body.rotation.z = lean * 0.116 + slide * lift * 0.37
    pilot(car, time, dt, lean, drive, -compression, reaction)
    for (const { hub, tire, front, side } of wheels) {
      hub.rotation.set(0, front ? -0.46 * car.steer + 0.32 * slide : 0, -side * bank * 1.38, 'YXZ')
      hub.position.x = side * ((front ? 1.04 : 1.14) + bank * 0.17)
      hub.position.y = (front ? 0.45 : 0.53) - 0.08 * bank + 0.14 * lift * (front ? 1 : -1)
      tire.rotation.x -= ((car.speed + (front ? 0 : rev * 12)) * dt) / (front ? 0.45 : 0.53)
    }
    effects(car, time, dt)
    burst(car.roll, car.air)
    orbit(time, car.star)
    shield.visible = !!(car.star || car.ghost || car.safe || car.bubble || car.hit > 0.68)
    if (car.star) tint.setHSL((time * 0.72) % 1, 1, 0.62)
    else if (car.ghost) tint.set('#d677ff')
    else tint.set(car.bubble ? '#27fff4' : car.hit > 0.68 ? '#ff3657' : '#6da1fc')
    nova.visible = car.wave > 0
    nova.scale.setScalar(1 + 27 * (1 - car.wave / 0.62))
    nova.material.opacity = Math.min(1, car.wave * 4)
    for (const jet of jets) {
      jet.visible = !!rev || car.boost > 0 || car.speed > 12
      jet.scale.y =
        (car.boost ? 3.6 + punch * 1.55 : 0.28 + rev * 0.84 + car.speed * 0.006) *
        (1 + 0.15 * Math.sin(time * 38))
    }
    exhaust(car, time, rev, punch, acceleration < -18 && !car.stun && !car.fall && !car.finish)
    const stage = tier(car)
    sparks.visible = !!(car.drift || car.boost || car.hit > 0.8 || rev || car.draft > 0.23)
    if (sparks.visible) {
      const turbo = !car.drift && !!car.boost
      const wake = !turbo && !car.drift && car.draft > 0.23
      sparks.material.color.set(
        car.drift
          ? ['#fff8df', '#23e6ff', '#ff9c22', '#ff46f6'][stage]
          : car.hit > 0.8
            ? '#ff8138'
            : rev
              ? '#ffc259'
              : '#caffff',
      )
      sparks.count = car.drift ? 16 + stage * 8 : turbo ? 28 : 12
      for (let i = 0; i < sparks.count; i++) {
        const a = (time * (wake ? 1.6 : 3.7) + i * 0.379) % 1
        const k = i % 2 ? 1 : -1
        const spread = Math.sin(i * 42)
        const height = 0.18 + (0.43 + spread * 0.33) * Math.sin(a * Math.PI)
        temp.position.set(
          k * (1.14 + bank * 0.17 + a * Math.sin(i) * 1.04 + (wake ? 1.1 : 0)) + slide * a * 1.36,
          wake ? 1.15 + Math.sin(i + a * 4) : height,
          wake ? a * 8 - 4 : 1.13 + a * (turbo ? 4.65 : rev ? 1.6 : 2.65),
        )
        const size = (0.04 + stage * 0.01) * (1 - a * a)
        temp.scale.set(size, size, (1 - a) * (turbo || wake ? 0.84 : 0.42))
        temp.rotation.set(-0.25 + a * 0.46, k * Math.sin(i) * 0.27 + slide * 0.45, 0)
        temp.updateMatrix()
        sparks.setMatrixAt(i, temp.matrix)
      }
      sparks.instanceMatrix.needsUpdate = true
    }
  }
  return { root, group, update, car: p.car, skin: p.skin, character: p.character }
}
