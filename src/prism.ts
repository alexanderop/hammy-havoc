import { radiator } from './receiver'
import { ionWake } from './ionWake'
import { stroke } from './gearMotion'
import * as T from 'three'
import { gear, heated, type Heated } from './equipment'
import { shotInterval } from './thermal'
import { simulationHz } from './performance'
import { Prop, black, graphite, steel, rubber, copper } from './prop'

// The moving meshes use the same local pivots before and after the Blender
// pack loads. Keep displays on the fixed body so the digits remain legible.
const mounts = {
  aurora: { part: 'AuroraJaw', face: [0.115, 0.305, 0.15, 0.111], axis: 0, nose: -1.19 },
  meteor: { part: 'MeteorWheel', face: [0.298, 0.42, 0.18, 0.124], axis: 0.11, nose: -1.52 },
  dragon: { part: 'DragonDrum', face: [0.225, 0.36, 0.15, 0.111], axis: 0.098, nose: -1.36 },
} as const

export function ventPose(kind: Heated, remaining: number) {
  const phase = 1 - remaining / heated[kind].ventTime
  // Flick open quickly, hold while the cell cools, then snap back into place.
  const t = Math.max(0, Math.min(1, phase * 9, (1 - phase) * 7))
  return t * t * (3 - 2 * t)
}

function fallback(body: Prop, rotor: Prop, kind: Heated) {
  const { nose, face } = mounts[kind]
  const paint = gear[kind].color
  body.box(0, -0.212, 0.08, 0.146, 0.36, 0.19, rubber, 0.03).rotation.x = -0.19
  body.box(0, face[0], face[1] - 0.065, face[2] + 0.055, face[3] + 0.055, 0.12, black, 0.018)
  if (kind === 'aurora') {
    body.shell('#25498a', [
      [nose, 0.05, -0.026, 0.038],
      [-0.73, 0.15, -0.127, 0.038],
      [-0.18, 0.135, -0.119, 0.09],
      [0.24, 0.083, -0.034, 0.16],
    ])
    rotor.shell('#535eb2', [
      [nose, 0.036, 0.14, 0.18],
      [-0.72, 0.163, 0.135, 0.281],
      [-0.24, 0.155, 0.07, 0.249],
      [0.192, 0.1, 0.054, 0.13],
    ])
    rotor.light.box(0, 0.126, -0.81, 0.107, 0.024, 0.65, paint)
    body.light.box(0, 0.067, -0.59, 0.13, 0.084, 0.57, paint)
    return
  }
  const heavy = kind === 'meteor'
  const y = mounts[kind].axis
  const r = heavy ? 0.235 : 0.167
  body.band(graphite, 0, y, -0.08, r, 0.84, r * 0.96)
  body.band(black, 0, y, nose + 0.55, r * 0.72, 1.1, r * 0.51)
  body.band(heavy ? steel : copper, 0, y, nose + 0.088, r * 0.78, 0.156)
  rotor.band(heavy ? '#455347' : '#aa2a46', 0, 0, -0.621, r * 1.13, 0.72, r)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    const x = r * 1.06 * Math.sin(a),
      h = r * 1.06 * Math.cos(a)
    rotor.band(black, x, h, -0.62, 0.052, 0.52)
    rotor.light.box(x * 1.2, h * 1.2, -0.62, 0.042, 0.042, 0.4, paint).rotation.z = -a
  }
}

// A small moving sheet of light bridges the open jaw or spills from a
// side port. Fade the edges in the shader so no hard plane is visible.
function exhaust(kind: Heated) {
  const phase = { value: 0 }
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms: { phase, color: { value: new T.Color(gear[kind].color) } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying vec2 p;
        void main(){
          p=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform float phase;
        uniform vec3 color;
        varying vec2 p;
        void main(){
          float rise=p.y*13.-phase*12.;
          float ripple=sin(rise*.52)*.14+sin(p.y*18.+phase*8.)*.078;
          float d=length(vec2(p.x+ripple,p.y));
          float fog=1.-smoothstep(.1,.94,d);
          float core=pow(fog,3.)*(.75+.25*sin(phase*16.+p.y*9.));
          float curl=sin(rise+sin(p.x*13.+phase*4.)*2.)*sin(p.x*22.+rise*.73)*.21;
          float filament=exp(-abs(p.x+ripple+curl*.32)*44.)*fog;
          gl_FragColor=vec4(color+core*.65+filament,(fog*(.58+curl)+core*.42+filament));
          #include <colorspace_fragment>
        }`,
    }),
  )
  mesh.visible = false
  mesh.rotation.y = -0.98
  if (kind === 'aurora') mesh.position.set(-0.06, 0.21, -0.83)
  else if (kind === 'meteor') mesh.position.set(-0.285, 0.02, -0.79)
  else mesh.position.set(-0.2, 0.15, -0.81)
  return { mesh, phase }
}

export function prismRig(body: Prop, kind: Heated) {
  const { part, face, axis, nose } = mounts[kind]
  const rotor = new Prop(kind, body.hero)
  fallback(body, rotor, kind)
  body.meter(0, face[0], face[1], face[2], face[3])
  const { model } = rotor.build(part)
  model.position.y = axis
  body.group.add(model)
  const core = new T.Mesh(
    new T.SphereGeometry(1, 12, 8),
    new T.MeshBasicMaterial({ color: gear[kind].color }),
  )
  core.position.set(0, axis || 0.088, nose + 0.022)
  core.scale.setScalar(0.042)
  const steam = exhaust(kind)
  const sparks = body.hero ? ionWake(body.group, kind) : undefined
  const shutter = body.hero && kind !== 'aurora' ? radiator(body, kind === 'meteor') : undefined
  body.group.add(core, steam.mesh)
  body.motion((time, _kick, reload, ammo, age, _swap, cell) => {
    const vent = ventPose(kind, cell?.vent ?? 0)
    const snap = Math.max(0, 1 - age / (kind === 'meteor' ? 0.27 : gear[kind].delay)) ** 2
    const open = Math.sin(reload * Math.PI)
    const phase = 1 - (cell?.vent ?? 0) / heated[kind].ventTime
    const release = stroke(phase, 0, 0.104, 0.38)
    const hot = cell?.charge ?? 0
    const flare = kind === 'dragon' ? 0.79 * hot : 0
    shutter?.(Math.max(open, vent), snap)
    sparks?.(
      time,
      Math.max(vent * (0.62 + 0.47 * release), flare),
      kind === 'aurora' ? -0.097 : -0.32,
      0.17,
      flare > vent ? -1.27 : -0.63,
    )
    steam.mesh.visible = vent > 0
    if (vent) {
      steam.phase.value = time
      steam.mesh.scale.set(
        (0.86 + 0.39 * release) * vent,
        (1.07 + 0.21 * Math.sin(time * 15) + 0.4 * release) * vent,
        1,
      )
    }
    core.visible = !reload && (!!ammo || !!vent)
    core.material.color.set((cell?.heat ?? 0) > 0.85 ? '#ffb646' : gear[kind].color)
    const pulse = 0.004 * Math.sin(time * 9)
    core.scale.setScalar(0.041 + pulse + 0.063 * snap + 0.022 * vent)
    model.position.z = 0.087 * snap
    if (kind === 'aurora') {
      model.rotation.x = 0.49 * vent + 0.109 * release + 0.075 * snap + 0.12 * open
      core.position.y = 0.088 + 0.258 * vent
      core.scale.y += 0.28 * vent
    } else {
      const advance = ((gear[kind].size - ammo - snap) * Math.PI) / (kind === 'meteor' ? 3 : 12)
      const spin = kind === 'meteor' ? stroke(age, 0.13, 0.25, 0.45) * 0.18 : 0.36 * hot
      model.rotation.z =
        advance + Math.PI * open + spin + (phase < 1 ? 2 * Math.PI * phase * (2 - phase) : 0)
      model.position.z += 0.165 * vent - 0.195 * open
      if (kind === 'dragon') core.scale.z *= 1 + (cell?.charge ?? 0) * (2 + Math.sin(time * 47))
    }
  })
}

// Scrubbable Locker cycle. Match the fixed simulation tick, including the
// slower first pulses and the cooling between consecutive shots.
export function prismPreview(kind: Heated, time: number) {
  const { size, reload } = gear[kind]
  const profile = heated[kind]
  const t = (time % (8 + reload)) - 0.9
  let next = 0,
    last = -Infinity,
    heat = 0,
    charge = 0,
    ammo = size
  while (next <= t && ammo > 0 && heat < 1) {
    if (ammo !== size) heat = Math.max(0, heat - profile.cooling * (next - last))
    last = next
    next += Math.ceil(shotInterval(kind, charge) * simulationHz) / simulationHz
    heat = Math.min(1, heat + profile.heat)
    charge = kind === 'aurora' ? Math.min(1, charge + 0.25) : 1
    ammo--
  }
  const age = t - last
  const vent = heat === 1 ? Math.max(0, profile.ventTime - age) : 0
  const refill = heat === 1 ? Math.max(0, age - profile.ventTime - 0.12) / reload : 0
  return {
    ammo: refill >= 1 ? size : ammo,
    reload: refill >= 1 ? 0 : refill,
    age,
    cell: {
      charge: heat === 1 ? 0 : charge,
      heat: heat === 1 ? vent / profile.ventTime : Math.max(0, heat - profile.cooling * age),
      vent,
    },
  }
}
