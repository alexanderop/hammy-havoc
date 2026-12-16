import * as T from 'three'
import { plume } from '../aircraft'
import { footfall } from '../footfall'
import { bendAt } from './course'
import { driverView } from './driverView'
import { kart } from './kart'
import { pickupBurst, starOrbit } from './itemView'
import { kartPowers } from './powerView'
import { tier, type Driver } from './simulation'

export function raceCar(p: Driver) {
  const root = new T.Group(),
    group = new T.Group()
  const shadow = footfall().mesh
  shadow.scale.set(2.15, 2.52, 1)
  shadow.position.y = 0.075
  root.add(group, shadow)
  const { body, wheels } = kart(group, p.car, p.skin)
  const pilot = driverView(body, p.skin)
  const effects = kartPowers(root, group)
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
  const sparks = new T.InstancedMesh(
    new T.BoxGeometry(0.046, 0.05, 1),
    new T.MeshBasicMaterial(),
    40,
  )
  sparks.frustumCulled = false
  group.add(sparks)
  const temp = new T.Object3D()
  let slide = 0,
    lean = 0,
    drive = 0,
    bank = 0,
    hop = 0,
    landing = 0,
    previousAir = 0,
    previousDrift = 0,
    smoothSpeed = 0
  function update(car: Driver, time: number, dt: number) {
    const ease = 1 - Math.exp(-dt * 12)
    if (car.d < 0 && !car.speed) {
      slide = lean = drive = bank = hop = landing = previousAir = previousDrift = smoothSpeed = 0
    }
    if (car.drift && !previousDrift) hop = 1
    if (!car.air && previousAir && !car.fall) landing = 1
    const lift = car.air || car.fall ? 0 : 0.33 * 4 * hop * (1 - hop)
    const compression = Math.sin(landing * Math.PI * 2) * landing
    // A snapshot can span several display frames. Smooth speed before deriving body pitch.
    smoothSpeed += (car.speed - smoothSpeed) * (1 - Math.exp(-dt * 9))
    const acceleration = (car.speed - smoothSpeed) * 9
    const tilt = Math.min(1, car.speed / 32)
    slide += (car.drift - slide) * (1 - Math.exp(-dt * 17))
    lean += ((0.64 * car.steer + 0.46 * slide) * tilt - lean) * ease
    drive += (T.MathUtils.clamp(acceleration / 52, -1, 1) + 0.26 * tilt - drive) * ease
    const fold = T.MathUtils.smoothstep(Math.abs(bendAt(car.d)), 0.006, 0.019)
    bank +=
      ((car.car === 'skimmer' ? 0.74 + 0.26 * fold : fold) * tilt - bank) * (1 - Math.exp(-dt * 6))
    previousAir = car.air
    previousDrift = car.drift
    hop = Math.max(0, hop - dt * 4.5)
    landing = Math.max(0, landing - dt * 3)
    wind.value = time * 7
    flash.visible = car.cool > 0.062
    flash.scale.setScalar(Math.max(0, car.cool - 0.06) * 14)
    flash.position.set(car.flash * 0.72, 0.73, -1.96)
    const roll = car.stun ? (car.stun / 0.74) * Math.PI * 2 : 0
    group.rotation.z = car.trick ? Math.PI * 2 * T.MathUtils.smootherstep(5 - car.vy, 0, 17) : 0
    group.rotation.y = roll - car.steer * 0.17 - slide * 0.44 - car.side * 0.009
    group.position.y =
      0.022 +
      lift +
      car.air +
      bank * 0.12 +
      (car.trick ? 1.28 * (1 - Math.cos(group.rotation.z)) : 0) -
      (car.fall ? 22 * (1.24 - car.fall) ** 2 : 0)
    shadow.visible = !car.fall
    shadow.material.uniforms['height'].value = car.air + lift
    shadow.material.uniforms['impact'].value = landing
    body.position.y =
      0.012 * Math.sin(car.d * 0.58) * tilt + compression * 0.17 + 0.06 * bank * Math.sin(time * 5)
    body.rotation.x = car.air ? car.vy * 0.016 : drive * 0.089 + compression * 0.045
    body.rotation.z = lean * 0.116 + slide * lift * 0.37
    pilot(car, time, dt, lean, drive, -compression)
    for (const { hub, tire, front, side } of wheels) {
      hub.rotation.set(0, front ? -0.46 * car.steer + 0.32 * slide : 0, -side * bank * 1.38, 'YXZ')
      hub.position.x = side * ((front ? 1.04 : 1.14) + bank * 0.17)
      tire.rotation.x -= (car.speed * dt) / (front ? 0.45 : 0.53)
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
      jet.visible = car.boost > 0 || car.speed > 12
      jet.scale.y = (car.boost ? 4.7 : 0.28 + car.speed * 0.006) * (1 + 0.15 * Math.sin(time * 38))
    }
    sparks.visible = !!(car.drift || car.boost || car.hit > 0.8)
    if (sparks.visible) {
      sparks.material.color.set(
        car.hit > 0.8
          ? '#ff8138'
          : car.boost
            ? '#caffff'
            : ['#fff', '#45faff', '#ff9c34'][tier(car)],
      )
      for (let i = 0; i < sparks.count; i++) {
        const a = (time * 2.9 + i * 0.379) % 1
        const k = i % 2 ? 1 : -1
        temp.position.set(
          k * (1.14 + a * Math.sin(i) * 1.2),
          0.14 + Math.abs(Math.sin(i * 42)) * a * 0.95,
          1.16 + a * (car.boost ? 5 : 2.8),
        )
        temp.scale.set(1.45, 1.45, (1 - a) * (car.boost ? 1.56 : 0.76))
        temp.rotation.set(-0.17, k * Math.sin(i) * 0.27, 0)
        temp.updateMatrix()
        sparks.setMatrixAt(i, temp.matrix)
      }
      sparks.instanceMatrix.needsUpdate = true
    }
  }
  return { root, update, car: p.car, skin: p.skin }
}
