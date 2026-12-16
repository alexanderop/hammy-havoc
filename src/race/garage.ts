import * as T from 'three'
import { plume } from '../aircraft'
import { groundModel } from '../motors'
import { footfall } from '../footfall'
import { Plating } from '../plating'
import { Shapes } from '../shapes'
import { pivot } from '../sculpt'
import { ranger } from '../ranger'
import { armorColor } from '../catalog'
import { tier, type Driver } from './simulation'

// A low, open cockpit racer with swept outriggers and two vectoring fans.
function interceptor(skin: number) {
  const group = new T.Group(),
    body = pivot(group)
  const shadow = footfall().mesh
  shadow.scale.set(2.4, 3.2, 1)
  shadow.position.y = 0.075
  group.add(shadow)
  const s = new Plating(1),
    lit = new Shapes()
  const shell = '#f5f4e3',
    ink = '#10172e',
    steel = '#495d79',
    accent = armorColor(skin),
    blue = '#62fbff'
  s.plate(0, 0, 0, ink, [
    [0.25, 0.35, 1.52],
    [0.56, 0.84, 2.1],
    [0.91, 0.73, 1.85],
  ])
  s.plate(
    0,
    0,
    0,
    shell,
    [
      [0.51, 0.85, 2.14],
      [0.84, 0.87, 2.23],
      [1.14, 0.6, 1.87],
    ],
    0.53,
  )
  s.plate(
    0,
    0,
    -1.45,
    accent,
    [
      [0.76, 0.52, 0.86],
      [0.92, 0.47, 0.86],
      [1.32, 0.42, 0.49, 0.35],
    ],
    0.4,
  )
  s.plate(0, 0, -0.8, '#143954', [
    [1.11, 0.61, 0.45],
    [1.39, 0.48, 0.28, 0.16],
    [1.57, 0.42, 0.16, 0.29],
  ])
  s.box(0, 1.1, 0.28, 1.09, 0.24, 1.27, ink, 0.1)
  s.box(0, 1.36, 0.74, 0.96, 0.85, 0.32, ink, 0.14)
  s.box(0, 1.12, 1.53, 1.05, 0.49, 1.02, accent, 0.13)
  for (let i = 0; i < 6; i++) s.box(0, 1.38, 1.12 + 0.135 * i, 0.75, 0.05, 0.077, steel)
  const fans = []
  for (const k of [-1, 1]) {
    s.box(k * 0.89, 0.64, 0.04, 0.47, 0.33, 3.11, ink, 0.07)
    s.plate(k * 1.21, 0, -0.68, accent, [
      [0.32, 0.26, 1.25],
      [0.64, 0.42, 1.86],
      [0.84, 0.41, 1.63],
      [1, 0.28, 0.98, 0.46],
    ])
    s.plate(k * 1.21, 0, -0.86, shell, [
      [0.84, 0.34, 1.51],
      [1.09, 0.22, 0.93, 0.53],
    ])
    lit.box(k * 1.21, 0.69, -2.36, 0.42, 0.091, 0.14, blue)
    s.box(k * 1.29, 0.87, 0.91, 0.85, 0.88, 2.08, steel, 0.17)
    const fan = pivot(body, k * 1.31, 0.91, 1.35)
    const duct = new Plating(1),
      glow = new Shapes()
    for (const [r, d, z, color] of [
      [0.62, 1.54, 0, shell],
      [0.66, 0.35, 0.33, accent],
      [0.57, 0.38, 0.72, ink],
      [0.51, 0.19, 0.87, steel],
      [0.48, 0.06, 0.98, ink],
    ] as const) {
      duct.cylinder(0, 0, z, r, d, color, r, 24).rotation.x = Math.PI / 2
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      duct.box(0.37 * Math.sin(a), 0.37 * Math.cos(a), 0.99, 0.054, 0.21, 0.08, steel).rotation.z =
        -a - 0.26
    }
    glow.piece(new T.TorusGeometry(0.34, 0.055, 8, 24), 0, 0, 1.03, blue)
    glow.ball(0, 0, 1.03, 0.22, 0.22, 0.056, '#f2ffff')
    duct.armor(fan)
    glow.lights(fan)
    fans.push(fan)
    s.box(k * 1.66, 1.53, 1.51, 0.17, 1.19, 0.67, accent, 0.05).rotation.set(0.42, 0, -k * 0.31)
    s.box(k * 1.81, 2.05, 1.77, 0.16, 0.21, 0.66, shell, 0.04).rotation.set(0.42, 0, -k * 0.31)
    lit.box(k * 1.77, 1.96, 2.11, 0.18, 0.22, 0.08, '#ff4964')
    s.box(k * 0.52, 1.59, 1.66, 0.12, 0.58, 0.34, steel, 0.03)
    lit.box(k * 0.38, 1.07, 2.04, 0.43, 0.09, 0.08, '#ff3636')
  }
  s.box(0, 1.88, 1.81, 2.4, 0.15, 0.46, ink, 0.05)
  lit.box(0, 1.89, 2.036, 2.1, 0.074, 0.039, blue)
  s.armor(body)
  lit.lights(body)
  return { body, group, shadow, fans }
}

function seated(skin: number, buggy: boolean) {
  const root = new T.Group(),
    torso = pivot(root, 0, -0.82),
    head = pivot(torso, 0, 1.95)
  head.scale.setScalar(0.54)
  const pilot = ranger(root, torso, head, 1, skin, -1)
  // Legs sit below the dashboard. Forearms meet the forward control yoke.
  for (const limb of pilot.legs) {
    limb.thigh.visible = limb.shin.visible = limb.foot.visible = limb.hip.visible = false
  }
  pilot.pelvis.visible = pilot.pack.visible = false
  if (pilot.cape) pilot.cape.mesh.visible = false
  for (const [i, arm] of pilot.sleeves.entries()) {
    const x = (i ? 1 : -1) * 0.38
    arm.upper.position.set(x, 1.5, 0)
    arm.upper.rotation.x = 0.82
    arm.lower.position.set(x, 1.28, -0.24)
    arm.lower.rotation.x = 1.72
    arm.hand.position.set(x, 1.33, -0.57)
  }
  root.position.set(buggy ? -0.41 : 0, buggy ? 1.06 : 1.13, buggy ? -0.3 : 0.12)
  root.scale.setScalar(buggy ? 0.72 : 0.91)
  return { root, head, ornament: pilot.ornament }
}

export function raceCar(p: Driver) {
  const rig = p.car === 'interceptor' ? interceptor(p.skin) : groundModel(p.car)
  const { group, body, shadow } = rig
  const root = new T.Group()
  root.add(group, shadow)
  const pilot = seated(p.skin, p.car === 'buggy')
  body.add(pilot.root)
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
    mesh.position.set(
      k * (p.car === 'buggy' ? 0.81 : p.car === 'skimmer' ? 1 : 1.31),
      p.car === 'buggy' ? 0.82 : 1,
      2.1,
    )
    group.add(mesh)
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
  function update(car: Driver, time: number, dt: number) {
    wind.value = time * 7
    flash.visible = car.cool > 0.062
    flash.scale.setScalar(Math.max(0, car.cool - 0.06) * 14)
    flash.position.set(
      car.flash * 0.75,
      car.car === 'buggy' ? 2.48 : 1.04,
      car.car === 'buggy' ? -0.99 : -1.94,
    )
    const roll = car.stun ? (car.stun / 0.74) * Math.PI * 2 : 0
    group.rotation.z = car.trick ? Math.PI * 2 * T.MathUtils.smootherstep(5 - car.vy, 0, 17) : 0
    group.rotation.y = roll - car.steer * 0.19 - car.drift * 0.37 - car.side * 0.009
    group.position.y =
      0.036 +
      car.air +
      (car.trick ? 1.7 * (1 - Math.cos(group.rotation.z)) : 0) -
      (car.fall ? 22 * (1.24 - car.fall) ** 2 : 0)
    shadow.visible = !car.fall
    body.rotation.x = car.air ? car.vy * 0.015 : car.boost ? 0.033 : 0
    body.rotation.z = -car.steer * 0.076 - car.drift * 0.064
    pilot.ornament(time, true, 0, car.name)
    pilot.head.rotation.y = car.steer * -0.36
    if ('wheels' in rig) {
      for (const wheel of rig.wheels) {
        wheel.rotation.order = 'YXZ'
        wheel.rotation.y = wheel.position.z < 0 ? -0.44 * car.steer : 0
        wheel.rotation.x -= (car.speed * dt) / 0.61
      }
      if (rig.turret) {
        rig.turret.swivel.rotation.y = car.drift * 0.37 + car.steer * 0.19
        rig.turret.turret.position.z = car.cool * 0.71
        rig.turret.brakes.visible = false
      }
      for (const plume of rig.plumes) plume.visible = false
    } else for (const fan of rig.fans) fan.rotation.x = car.steer * fan.position.x * 0.081
    if (car.car !== 'buggy') body.position.y = 0.08 * Math.sin(4 * time)
    shield.visible = !!(car.safe || car.bubble || car.hit > 0.68)
    tint.set(car.bubble ? '#27fff4' : car.hit > 0.68 ? '#ff3657' : '#6da1fc')
    nova.visible = car.wave > 0
    nova.scale.setScalar(1 + 27 * (1 - car.wave / 0.62))
    nova.material.opacity = Math.min(1, car.wave * 4)
    for (const jet of jets) {
      jet.visible = car.boost > 0 || car.car !== 'buggy'
      jet.scale.y = (car.boost ? 5.3 : 0.34 + car.speed * 0.011) * (1 + 0.12 * Math.sin(time * 38))
      jet.position.z = car.car === 'interceptor' ? 2.32 : car.car === 'buggy' ? 2.1 : 1.58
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
          k * (1.12 + a * Math.sin(i) * 1.5),
          0.37 + Math.abs(Math.sin(i * 42)) * a * 1.17,
          1.57 + a * (car.boost ? 6 : 3),
        )
        temp.scale.set(1, 1, (1 - a) * (car.boost ? 1.56 : 0.76))
        temp.rotation.set(-0.17, k * Math.sin(i) * 0.27, 0)
        temp.updateMatrix()
        sparks.setMatrixAt(i, temp.matrix)
      }
      sparks.instanceMatrix.needsUpdate = true
    }
  }
  return { root, update, car: p.car, skin: p.skin }
}
