import * as T from 'three'
import { clamp, type State, type Input } from './arena'
import { diveRadius, launchTime, strikeTime } from './crownwing'
import { basinHeight } from './basinLayout'
import { bladePose, dawnstar } from './dawnstar'
import { footfall } from './footfall'
import { wingVapor } from './kestrelView'
import { Plating } from './plating'
import { pivot } from './sculpt'
import { crew, type Vehicle } from './vehicles'

const ink = '#10172c',
  steel = '#425577',
  jade = '#06796e',
  enamel = '#19b6a1',
  gilt = '#ffae34',
  edge = '#ffe494',
  glow = '#5affef',
  silk = '#e44129',
  ivory = '#ffeece'
const sides = [-1, 1]
const { sin, cos, PI } = Math

function bearing(s: Plating, x: number, y: number, z: number, r: number) {
  for (const [radius, depth, c] of [
    [1, 1.3, ink],
    [0.8, 1.4, gilt],
    [0.61, 1.5, steel],
    [0.34, 1.6, glow],
  ] as const)
    s.cylinder(x, y, z, radius * r, depth * r, c, radius * r, 12).rotation.z = PI / 2
}

function torso(parent: T.Group) {
  const s = new Plating(1)
  s.plate(0, 0, 0, ink, [
    [-0.42, 0.84, 0.57],
    [0.1, 1.24, 0.8],
    [1.6, 0.85, 0.59],
    [2.5, 1.64, 0.88],
  ])
  for (let i = 0; i < 4; i++) {
    s.plate(0, 0.32 + i * 0.39, 0, i === 0 ? gilt : steel, [
      [-0.18, 0.88, 0.67],
      [0.12, 1.04, 0.84],
      [0.2, 0.92, 0.64],
    ])
  }
  s.plate(0, 0, 0, jade, [
    [1.21, 0.6, 0.72],
    [2.22, 1.93, 1.21],
    [2.79, 1.64, 0.96],
    [3.16, 0.83, 0.65],
  ])
  s.plate(0, 0, -0.83, gilt, [
    [1.04, 0.06, 0.06],
    [2.35, 1.68, 0.39],
    [2.74, 1.54, 0.2],
    [2.82, 0.7, 0.12],
  ])
  s.plate(0, 0, -0.97, ink, [
    [1.34, 0.09, 0.12],
    [2.38, 1.33, 0.38],
    [2.64, 1.14, 0.22],
  ])
  for (const k of sides) {
    s.plate(k * 1.14, 0, 0, jade, [
      [-1.32, 0.56, 0.89],
      [-1.08, 0.68, 1.04],
      [0.36, 0.44, 0.66],
    ]).rotation.z = k * 0.29
    s.box(k * 1.54, -1.06, 0, 0.31, 0.15, 2.1, gilt).rotation.z = k * 0.29
    s.plate(k * 0.82, 2.56, -0.56, enamel, [
      [-0.32, 0.78, 0.43],
      [0.27, 0.93, 0.5],
      [0.61, 0.29, 0.36],
    ]).rotation.z = k * 0.41
    s.box(k * 0.88, 1.6, 0.77, 0.39, 2.2, 0.5, steel).rotation.z = -k * 0.27
    s.box(k * 0.88, 1.6, 1.03, 0.086, 2, 0.08, glow).rotation.z = -k * 0.27
  }
  for (const k of sides) {
    s.cylinder(0, 2.13, k * 1.11, 0.75, 0.5, ink, 0.75, 12).rotation.x = PI / 2
    s.piece(new T.TorusGeometry(0.65, 0.1, 6, 36), 0, 2.13, k * 1.4, gilt)
    s.piece(new T.OctahedronGeometry(0.54), 0, 2.13, k * 1.48, glow).scale.y = 1.28
  }
  s.finish(parent, true)
  const wheel = pivot(parent, 0, 2.13, 1.52)
  for (let j = 0; j < 12; j++) {
    const a = (PI * j) / 6
    s.box(
      0.88 * sin(a),
      0.88 * cos(a),
      0,
      0.18,
      j % 3 ? 0.31 : 0.66,
      0.14,
      j % 3 ? gilt : edge,
    ).rotation.z = -a
  }
  s.piece(new T.TorusGeometry(0.8, 0.048, 5, 36), 0, 0, 0, glow)
  s.finish(wheel, true)
  return wheel
}

function helm(parent: T.Group) {
  const head = pivot(parent, 0, 3, -0.13),
    s = new Plating(1)
  s.cylinder(0, 0, 0, 0.51, 0.55, gilt)
  s.plate(0, 0, 0, ink, [
    [0.08, 0.39, 0.43, -0.21],
    [0.58, 0.79, 0.85],
    [1.18, 0.59, 0.62],
  ])
  s.plate(0, 0, 0, jade, [
    [0.73, 0.88, 0.94],
    [1.23, 0.72, 0.83],
    [1.55, 0.21, 0.44, 0.16],
  ])
  s.plate(0, 0, -0.77, gilt, [
    [0.02, 0.03, 0.08, -0.31],
    [0.84, 0.22, 0.22],
    [1.72, 0.025, 0.06, 0.55],
  ])
  for (const k of sides) {
    s.box(k * 0.37, 0.56, -0.85, 0.58, 0.145, 0.14, glow).rotation.z = k * 0.27
    s.box(k * 0.43, 0.79, -0.89, 0.83, 0.11, 0.17, edge).rotation.z = k * 0.26
    s.plate(k * 0.74, 0, 0, ivory, [
      [-0.12, 0.13, 0.17, 0.14],
      [0.61, 0.26, 0.63],
      [1.01, 0.14, 0.48],
    ])
    bearing(s, k * 0.87, 0.7, 0, 0.33)
    // The antler forks remain distinct above the folded feather tips.
    s.plate(k * 0.63, 0.91, 0, gilt, [
      [0, 0.25, 0.29],
      [0.94, 0.15, 0.23, 0.27],
      [1.87, 0.02, 0.04, 0.7],
    ]).rotation.z = -k * 0.65
    s.plate(k * 1.18, 1.62, 0.19, edge, [
      [0, 0.11, 0.13],
      [0.95, 0.012, 0.025, 0.25],
    ]).rotation.z = k * 0.1
    s.plate(k * 1.23, 1.68, 0.2, gilt, [
      [0, 0.13, 0.15],
      [1.12, 0.014, 0.05, 0.46],
    ]).rotation.z = -k * 1.18
  }
  s.finish(head, true)
  return head
}

function limb(root: T.Group, k: number) {
  const thigh = pivot(root, k * 0.91),
    shin = pivot(thigh, 0, -2.22),
    foot = pivot(shin, 0, -2.22)
  const s = new Plating(1)
  s.cylinder(0, -1.04, 0, 0.44, 2.18, steel)
  s.plate(0, 0, 0, ivory, [
    [-1.97, 0.4, 0.43],
    [-1.36, 0.55, 0.61],
    [-0.36, 0.59, 0.61],
  ])
  s.box(0, -1.67, -0.55, 0.38, 0.14, 0.12, gilt)
  s.finish(thigh, true)
  bearing(s, 0, 0, 0, 0.54)
  s.plate(0, 0, 0, ink, [
    [-2.25, 0.4, 0.49],
    [-1.1, 0.64, 0.69],
    [-0.24, 0.5, 0.48],
  ])
  s.plate(0, 0, -0.27, jade, [
    [-2.25, 0.53, 0.61],
    [-0.84, 0.66, 0.57],
    [0.24, 0.39, 0.35, -0.21],
  ])
  s.plate(0, 0, -0.74, gilt, [
    [-1.86, 0.035, 0.11],
    [-0.1, 0.47, 0.22],
    [0.48, 0.05, 0.09],
  ])
  s.plate(0, 0, 0, enamel, [
    [-1.66, 0.59, 0.57],
    [-0.8, 0.68, 0.82],
    [-0.41, 0.61, 0.66],
  ])
  for (const y of [-0.92, -1.19, -1.46])
    s.box(0, y, 0.74 + y * 0.22 + 0.22, 0.64, 0.085, 0.14, glow)
  s.finish(shin, true)
  bearing(s, 0, 0, 0, 0.38)
  s.plate(0, 0, -0.34, ink, [
    [-0.61, 0.62, 1.12],
    [-0.36, 0.67, 1.19],
    [0.08, 0.47, 0.7, 0.23],
  ])
  s.plate(0, 0, -0.6, jade, [
    [-0.42, 0.69, 1.03],
    [-0.16, 0.59, 0.97],
    [0.12, 0.49, 0.51, 0.35],
  ])
  s.box(0, -0.39, -1.59, 0.95, 0.15, 0.21, gilt)
  s.finish(foot, true)
  // Two equal links keep the sole flat through the loaded half of each step.
  return (h: number, phase: number, weight: number, flight: number, heading: number) => {
    const t = phase + (k === 1 ? PI : 0)
    const lift = Math.max(0, sin(t)) * weight
    const travel = 1.94 * cos(t) * weight
    const down = h - 0.61 - lift * 1.1 - flight * (k === 1 ? 1.66 : 1.04)
    const back = travel * cos(heading) + flight * 1.77
    const side = -travel * sin(heading) + k * 0.19
    const vertical = Math.hypot(down, side)
    const bend = Math.acos(clamp(Math.hypot(vertical, back) / 4.44, 0, 1))
    thigh.rotation.set(bend - Math.atan2(back, vertical), 0, Math.atan2(side, down), 'ZXY')
    shin.rotation.x = -2 * bend
    foot.rotation.set(
      bend + Math.atan2(back, vertical) - lift * 0.35 - flight * 0.87,
      0,
      -thigh.rotation.z,
      'XYZ',
    )
  }
}

function arm(parent: T.Group, k: number) {
  const joint = pivot(parent, k * 1.93, 2.57),
    elbow = pivot(joint, 0, -1.85)
  const s = new Plating(1)
  s.cylinder(0, -0.87, 0, 0.39, 1.9, steel)
  s.plate(0, 0, 0, ink, [
    [-1.4, 0.57, 0.56],
    [-0.34, 0.66, 0.67],
    [0.62, 0.55, 0.55],
  ])
  s.plate(k * 0.24, 0, 0, gilt, [
    [-0.48, 1.15, 1.03],
    [0.56, 0.87, 0.88],
    [0.94, 0.39, 0.46],
  ]).rotation.z = k * 0.24
  s.plate(k * 0.24, 0.14, 0, jade, [
    [-0.42, 1.21, 1.12],
    [0.51, 0.94, 0.93],
    [0.95, 0.36, 0.46],
  ]).rotation.z = k * 0.24
  s.plate(k * 0.46, 0.4, 0, enamel, [
    [-0.04, 0.95, 0.92],
    [0.46, 0.59, 0.72],
    [0.88, 0.09, 0.23],
  ]).rotation.z = -k * 0.56
  s.box(k * 0.36, 0.18, -1.03, 0.61, 0.61, 0.16, edge).rotation.z = PI / 4
  s.finish(joint, true)
  bearing(s, 0, 0, 0, 0.46)
  s.plate(0, 0, 0, jade, [
    [-2.03, 0.53, 0.54],
    [-1.68, 0.75, 0.81],
    [-0.61, 0.56, 0.68],
    [-0.29, 0.42, 0.43],
  ])
  s.cylinder(0, -1.86, 0, 0.76, 0.21, gilt, 0.65, 8)
  for (let j = 0; j < 4; j++) s.box((j - 1.5) * 0.245, -2.34, -0.09, 0.221, 0.68, 0.85, ink, 0.064)
  s.box(-k * 0.49, -2.13, -0.34, 0.34, 0.51, 0.61, steel, 0.07)
  s.plate(k * 0.54, 0, 0, gilt, [
    [-2.55, 0.05, 0.16],
    [-1.61, 0.36, 0.7],
    [0.32, 0.08, 0.21, 0.42],
  ])
  s.plate(k * 0.79, 0, 0, glow, [
    [-2.22, 0.04, 0.06],
    [-1.66, 0.18, 0.41],
    [-0.16, 0.02, 0.05, 0.35],
  ])
  s.finish(elbow, true)
  function pose(walk: number, flight: number, attack: number, cut: number, dive: number) {
    joint.rotation.set(
      -0.41 - walk * k * 0.48 - flight * 0.51 + attack * 1.84 + dive * 2.35,
      k * attack * (cut * 2.25 - 1.12),
      k * (0.2 + flight * 0.44 + attack * 0.41),
      'YXZ',
    )
    elbow.rotation.x = 0.73 + flight * 0.36 + attack * (0.93 - 1.44 * cut)
  }
  return { joint, elbow, pose }
}

function wing(group: T.Group, back: T.Group, k: number) {
  const root = pivot(back, k * 0.84, 2.4, 1.04),
    hinge = pivot(root, 0, 3.54)
  const s = new Plating(1)
  s.plate(0, 0, 0, ink, [
    [-0.37, 0.41, 0.31],
    [2.67, 0.52, 0.52],
    [3.92, 0.22, 0.24],
  ])
  s.plate(0, 0, 0.17, jade, [
    [0, 0.22, 0.33],
    [2.78, 0.64, 0.43],
    [4.4, 0.03, 0.1],
  ])
  s.plate(0, 0, 0.61, gilt, [
    [0.32, 0.05, 0.09],
    [2.93, 0.32, 0.07],
    [4.13, 0.02, 0.08],
  ])
  s.cylinder(0, 3.53, 0.41, 0.46, 0.52, gilt, 0.46, 12).rotation.x = PI / 2
  s.finish(root, true)
  const feathers = Array.from({ length: 6 }, (_, j) => {
    const vane = pivot(hinge, 0, -0.13 * j, 0.16 * j)
    const l = 8.1 - j * 0.59,
      w = 0.57 - j * 0.036
    s.plate(0, 0, 0, j % 2 ? jade : ink, [
      [-0.29, 0.16, 0.14],
      [l * 0.32, w, 0.19],
      [l * 0.72, w * 0.71, 0.13],
      [l, 0.018, 0.02, 0.29],
    ])
    s.plate(-k * w * 0.44, 0, 0, j === 0 ? gilt : enamel, [
      [0, 0.04, 0.09],
      [l * 0.29, w * 0.5, 0.21],
      [l * 0.74, w * 0.36, 0.15],
      [l * 0.97, 0.01, 0.02, 0.28],
    ]).rotation.z = -k * 0.023
    for (const side of sides)
      s.plate(0, 0, side * 0.18, j % 3 === 0 ? edge : glow, [
        [0.69, 0.02, 0.02],
        [l * 0.35, 0.12, 0.07],
        [l * 0.82, 0.012, 0.025, 0.05],
      ])
    s.box(0, l * 0.33, 0, 0.68, 0.68, 0.45, gilt).rotation.z = PI / 4
    s.box(0, l * 0.33, 0, 0.42, 0.42, 0.49, glow).rotation.z = PI / 4
    s.finish(vane, true)
    return vane
  })
  const vapor = wingVapor(group, feathers[0], k, new T.Vector3(0, 8.04, 0.24))
  return (spread: number, dive: number, bank: number, t: number, yaw: number, active: boolean) => {
    const beat = sin(t * 4.8) * spread * 0.12
    const lift = 0.51 + spread * 0.53 + beat
    root.rotation.set(0.23 + spread * 0.04, -k * (0.14 + spread * 0.13), -k * lift, 'YXZ')
    hinge.rotation.x = -0.44 + spread * 0.43 - dive * 0.7
    for (const [j, vane] of feathers.entries()) {
      const folded = 2.82 + j * 0.108
      const open = 1.04 + j * 0.32 + beat + bank * k * 0.17
      vane.rotation.set(0.04 * j, k * 0.08, -k * (folded + (open - folded) * spread - lift), 'ZXY')
    }
    vapor(t, active ? spread : 0, yaw)
  }
}

// A single ground decal marks the landing area without a screen flash.
function seal() {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2, 20, 20),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { dive: { value: 0 } },
      vertexShader: `
      varying vec2 mark;
      void main(){
        mark=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 mark;
      uniform float dive;
      void main(){
        float r=length(mark), angle=atan(mark.y,mark.x);
        float spoke=abs(fract(angle*1.90986+.5)-.5);
        float crest=abs(r-.81)+spoke*.38;
        float border=min(abs(r-.98),abs(r-.78));
        float arc=1.-smoothstep(.004,.012,border);
        float star=1.-smoothstep(.009,.021,abs(crest-.138));
        float ticks=step(.85,r)*step(r,.93)*step(.45,spoke);
        float core=1.-smoothstep(.018,.035,abs(r-.14));
        float a=max(max(arc,star),max(core,ticks));
        gl_FragColor=vec4(mix(vec3(.11,1.,.79),vec3(1.,.44,.05),max(dive,star)),a*.83);
        #include <colorspace_fragment>
      }`,
    }),
  )
  mesh.rotation.x = -PI / 2
  return mesh
}

export function crownwing() {
  const group = new T.Group(),
    hips = pivot(group),
    chest = pivot(hips),
    back = pivot(hips)
  const wheel = torso(chest),
    head = helm(chest)
  const rig = sides.map((k) => ({
    k,
    leg: limb(hips, k),
    arm: arm(chest, k),
    wing: wing(group, back, k),
  }))
  const hand = rig[1].arm
  const sword = dawnstar(group, chest, hand.joint, hand.elbow)
  const shadow = footfall().mesh
  shadow.scale.setScalar(3.2)
  const mark = seal()
  group.add(shadow, mark)
  // Two independently trailing pennants hang from the spine.
  const ribbons = sides.map((k) => {
    const ribbon = pivot(back, k * 0.68, 1.36, 1.27),
      s = new Plating(1)
    s.plate(0, 0, 0, silk, [
      [-4.82, 0.014, 0.02, 0.66],
      [-4.09, 0.33, 0.05, 0.45],
      [-2, 0.38, 0.06, 0.36],
      [0, 0.26, 0.05],
    ])
    s.box(0, -3.95, 0.47, 0.53, 0.53, 0.14, gilt).rotation.z = PI / 4
    s.finish(ribbon)
    return ribbon
  })
  let parked = false
  let drive = 0,
    lean = 0,
    dive = 0,
    carry = 0,
    awake = 0
  return {
    group,
    update(
      v: Vehicle,
      state: State,
      index: number,
      id: number,
      _view: Input,
      dt: number,
      t: number,
    ) {
      group.visible = !v.wait
      if (v.wait) {
        parked = false
        return
      }
      group.position.copy(v.p)
      group.rotation.y = -v.yaw
      const m = v.mech!,
        flight = m.wings,
        occupied = !!crew(state, index, 'driver')
      // Freeze the unoccupied rig once it has settled. Keep the hub moving
      // while the player approaches without posing every hinge each frame.
      const resting =
        !occupied &&
        !m.clearance &&
        !m.landed &&
        awake < 0.001 &&
        m.wings < 0.001 &&
        !v.v.y &&
        Math.hypot(v.v.x, v.v.z) < 0.01
      if (parked && resting) {
        wheel.rotation.z += dt * 0.45
        return
      }
      parked = resting
      const speed = Math.hypot(v.v.x, v.v.z)
      const ease = 1 - Math.exp(-dt * 12)
      awake += (Number(occupied) - awake) * ease
      dive += (Number(m.diving) - dive) * ease
      drive += (clamp(speed / 10, 0, 1) * Number(!m.clearance) - drive) * ease
      lean += (clamp(speed / 42, 0, 1) - lean) * ease
      const coil = m.windup ? sin((PI / 2) * (1 - m.windup / launchTime)) : 0
      const load = coil + sin((PI * m.landed) / 0.38) * m.landed * 3
      const phase = m.stride,
        walk = sin(phase) * drive
      const h = 4.85 - 0.18 * drive - 0.36 * walk * walk - load * 1.12 - (1 - awake) * 0.84
      hips.position.y = h
      const progress = 1 - m.swing / strikeTime
      const strike = m.swing ? sin(progress * PI) ** 0.7 : 0
      if (m.combo === 1) carry = m.diving ? 0 : T.MathUtils.smoothstep(m.chain, 0.19, 0.54)
      else if (m.combo !== 2) carry = 0
      const blade = bladePose(progress, m.combo, flight, dive, walk, carry)
      const cut = blade.cut
      const twist =
        m.combo === 3 ? blade.spin : (m.combo === 1 ? 1 : -1) * strike * (cut - 0.37) * 1.62
      const bank = v.steer * flight
      chest.rotation.set(
        -0.09 - lean * 0.56 - load * 0.32 - (1 - awake) * 0.21,
        twist + walk * 0.16,
        -bank * 0.49,
        'ZXY',
      )
      back.rotation.z = -bank * 0.49
      wheel.rotation.z += dt * (0.45 + flight * 5 + strike * 8 + dive * 15)
      head.rotation.set(0.12 + lean * 0.46 + 0.045 * sin(t * 2), -walk * 0.13 - v.steer * 0.42, 0)
      const heading = Math.atan2(-v.v.x, -v.v.z) - v.yaw
      for (const [j, side] of rig.entries()) {
        side.leg(h, phase, drive, Math.max(flight, dive), heading)
        if (side.k === 1) {
          const { joint, elbow } = side.arm
          const spin = m.combo === 3
          const draw = blade.weight
          joint.rotation.set(
            -0.18 - walk * 0.23 - flight * 0.58 + draw * (spin ? 0.34 : 1.04) + dive * 0.94,
            draw * (spin ? 0 : blade.across * 1.94 - 0.64),
            0.32 + flight * 0.18 + draw * (spin ? 0.99 : 0.23),
            'YXZ',
          )
          elbow.rotation.x = 0.65 + flight * 0.2 - draw * (spin ? 0.5 : 0.22) - dive * 0.62
        } else side.arm.pose(walk, flight, strike * 0.52, 1 - cut, dive * 0.23)
        side.wing(
          Math.max(flight, m.combo === 3 ? strike * 0.94 : strike * 0.26),
          dive,
          bank,
          t,
          v.yaw,
          occupied,
        )
        ribbons[j].rotation.set(
          -0.16 - lean * 1.3 + 0.12 * sin(t * 5 + side.k),
          -bank,
          side.k * (0.19 + sin(t * 3) * 0.047),
        )
      }
      sword(blade, m.combo, t, dive, m.clearance)
      mark.visible =
        (!occupied && m.clearance < 0.1) || (state.players[id].ride === index && m.clearance > 2)
      if (mark.visible) {
        mark.position.y = 0.16 - m.clearance
        mark.rotation.z = t * 0.25
        // Follow the same rolling grass banks as the collision field. A
        // flat ring would disappear into the first rise beneath the pilot.
        const radius = occupied ? diveRadius : 4.3
        mark.scale.set(radius, radius, 1)
        const pos = mark.geometry.attributes['position']
        const angle = mark.rotation.z - v.yaw,
          c = cos(angle) * radius,
          s = sin(angle) * radius
        const base = v.p.y - m.clearance
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i),
            y = pos.getY(i)
          const ground = basinHeight(v.p.x + c * x - s * y, v.p.z - s * x - c * y, state.radius)
          pos.setZ(i, base > 3.81 ? 0 : ground - base)
        }
        pos.needsUpdate = true
        mark.material.uniforms['dive'].value = dive
      }
      shadow.position.y = 0.09 - m.clearance
      shadow.material.uniforms['height'].value = m.clearance * 0.28
      shadow.material.uniforms['impact'].value = m.landed * 1.75
    },
  }
}
