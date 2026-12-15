import { detail } from './detail'
import { Plating } from './plating'
import { equipmentModel } from './arsenal'
import { dispose } from './sculpt'
import { rangerPart } from './rangerAssets'
import { hardSurface } from './finish'
import * as T from 'three'
import { ring } from './shapes'
import { gear, type FluxState, type Weapon } from './equipment'
import type { Pad } from './arena'

const navy = '#182637',
  white = '#cad6d8'
function item(kind: Pad['kind']) {
  if (kind !== 'refill') return equipmentModel(kind).model
  const group = new T.Group(),
    s = new Plating(1)
  s.box(0, 0, 0, 1.38, 1.22, 1.32, navy, 0.1)
  s.box(0, 0, 0, 1.45, 0.53, 1.43, '#35e1ab', 0.05)
  for (const k of [-1, 1]) s.box(k * 0.45, 0, 0, 0.17, 1.28, 1.51, white, 0.035)
  detail(group, 'Supply', s.armor(group)).scale.set(0.78, 0.53, 0.49)
  return group
}

export function padModel(pad: Pad) {
  const base = new T.Group(),
    model = item(pad.kind)
  const s = new Plating(1),
    c = pad.kind === 'refill' ? '#65ffbe' : gear[pad.kind].color
  s.cylinder(0, 0.08, 0, 0.79, 0.15, navy, 0.9, 12)
  s.cylinder(0, 0.149, 0, 0.68, 0.019, '#32445b', 0.75, 12)
  s.cylinder(0, 0.163, 0, 0.47, 0.02, '#152633', 0.54, 12)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    s.box(
      0.79 * Math.sin(a),
      0.143,
      0.79 * Math.cos(a),
      0.34,
      0.069,
      0.151,
      '#697883',
      0.021,
    ).rotation.y = a
  }
  s.finish(base)
  ring(base, 0.51, 0.032, 0.18, c)
  const halo = ring(base, 0.69, 0.041, 0.174, c)
  base.position.set(pad.p.x, pad.p.y, pad.p.z)
  base.add(model)
  return { base, model, halo }
}
export function armory(firstPerson = false) {
  const group = new T.Group()
  // Construct remote equipment on demand. A pilot usually carries only two
  // designs over a round, and the same meshes can be reused after a swap.
  const models = new Map<Weapon, ReturnType<typeof equipmentModel>>()
  let previous: Weapon | undefined
  function prepare(kind: Weapon) {
    let art = models.get(kind)
    if (!art) {
      art = equipmentModel(kind, firstPerson)
      if (!firstPerson && kind === 'pulse') {
        art.model.scale.setScalar(0.87)
        art.model.position.z = -0.131
      }
      art.model.visible = false
      models.set(kind, art)
      group.add(art.model)
    }
    return art
  }
  return {
    group,
    prepare,
    refreshPulse() {
      const old = models.get('pulse')
      if (!old) return
      group.remove(old.model)
      dispose(old.model)
      models.delete('pulse')
      if (previous === 'pulse') previous = undefined
      prepare('pulse')
    },
    show: (
      kind: Weapon,
      ammo = 0,
      time = 0,
      kick = 0,
      reload = 0,
      age = Infinity,
      swapTime = 0,
      cell?: FluxState,
    ) => {
      const art = prepare(kind)
      if (previous !== kind) {
        if (previous) models.get(previous)!.model.visible = false
        art.model.visible = true
        previous = kind
      }
      art.update(ammo, time, kick, reload, age, swapTime, cell)
    },
  }
}

export function paws(color: string) {
  const group = new T.Group(),
    s = new Plating(1)
  const support = new T.Group(),
    grip = new T.Group()
  group.add(support, grip)
  // The field follows the glove geometry through reloads and changes of grip.
  const overlays: T.Mesh[] = []
  const uniforms = { power: { value: 0 }, tint: { value: new T.Color() }, sweep: { value: -1 } }
  const field = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms,
    vertexShader: `
      varying vec3 local;
      varying float rim;
      void main() {
        local=position;
        vec4 eye=modelViewMatrix*vec4(position+normal*.002,1.);
        rim=1.-abs(dot(normalize(normalMatrix*normal), normalize(eye.xyz)));
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying float rim;
      varying vec3 local;
      uniform vec3 tint;
      uniform float power,sweep;
      void main() {
        vec2 st=(local.xy+local.z*vec2(.56,-.39))*14.;
        vec2 size=vec2(1.,1.732);
        vec2 a=mod(st,size)-size*.5, b=mod(st+size*.5,size)-size*.5;
        vec2 h=abs(dot(a,a)<dot(b,b)?a:b);
        float edge=max(h.x,dot(h,vec2(.5,.866)));
        float cell=smoothstep(.441,.493,edge);
        float band=1.-smoothstep(.0,.18,abs(local.y+1.-sweep));
        gl_FragColor=vec4(tint,power*(.14+.66*rim*rim+.37*cell+.74*band));
        #include <colorspace_fragment>
      }`,
  })
  function protect(glove: T.Mesh) {
    const overlay = new T.Mesh(glove.geometry, field)
    overlay.visible = false
    glove.add(overlay)
    overlays.push(overlay)
  }
  for (const k of [-1, 1]) {
    const pivot = k < 0 ? support : grip
    const hand = rangerPart(k < 0 ? 'Support' : 'Grip', color)
    if (hand) {
      protect(hand)
      pivot.add(hand)
      continue
    }
    const x = k * 0.144,
      z = k === 1 ? 0.26 : -0.43
    s.box(x, -0.182, z, 0.304, 0.256, 0.318, '#21272c', 0.098).rotation.x = 0.26
    s.box(x + k * 0.036, -0.176, z + 0.137, 0.201, 0.217, 0.071, '#10151d', 0.031).rotation.x = 0.16
    for (let j = 0; j < 4; j++) {
      const u = x - 0.081 + 0.053 * j
      s.box(u, -0.162, z + 0.173, 0.048, 0.155, 0.037, '#303a43', 0.014).rotation.x = 0.14
      s.box(u, -0.135, z + 0.192, 0.044, 0.058, 0.018, '#506172', 0.009).rotation.x = 0.14
      s.box(u, -0.191, z + 0.186, 0.037, 0.021, 0.022, '#111923', 0.005)
    }
    // Curved thumbs and raised knuckle guards at the contact points.
    s.ball(x - k * 0.094, -0.083, z + 0.086, 0.085, 0.076, 0.124, '#1c232b').rotation.z = k * 0.34
    s.box(x - k * 0.084, -0.086, z + 0.167, 0.102, 0.071, 0.082, color, 0.023).rotation.z = 0.34 * k
    for (let j = 0; j < 4; j++) {
      s.box(
        x + k * 0.08,
        -0.115 + j * 0.047,
        z - 0.067,
        0.12,
        0.064,
        0.184,
        '#222931',
        0.022,
      ).rotation.x = 0.13
      s.box(x + k * 0.133, -0.115 + j * 0.047, z - 0.078, 0.045, 0.045, 0.094, color, 0.014)
    }
    // Continue the undersuit past the cuff for portrait FOV and extended reaches.
    s.cylinder(x + k * 0.066, -1.59, z + 0.706, 0.21, 1.18, '#1c2633', 0.264, 14).rotation.x = -0.48
    for (let i = 0; i < 4; i++) {
      s.cylinder(
        x + k * 0.066,
        -1.08 - i * 0.053,
        z + 0.44 + i * 0.028,
        0.226 + i * 0.004,
        0.038,
        i === 1 ? '#cc5735' : '#121b25',
        0.227 + i * 0.004,
        14,
      ).rotation.x = -0.48
    }
    s.plate(x + k * 0.066, -1.42, z + 0.62, color, [
      [-0.26, 0.255, 0.25],
      [-0.18, 0.263, 0.254],
      [0.12, 0.242, 0.246],
      [0.178, 0.235, 0.22],
    ]).rotation.x = -0.48
    s.cylinder(x + k * 0.066, -0.67, z + 0.226, 0.14, 1.07, '#232a32', 0.221, 14).rotation.x = -0.48
    s.cylinder(x + k * 0.06, -0.316, z + 0.069, 0.187, 0.134, color, 0.197, 12).rotation.x = -0.48
    s.cylinder(x + k * 0.06, -0.38, z + 0.096, 0.195, 0.026, '#ec603e', 0.195, 12).rotation.x =
      -0.48
    for (const d of [-1, 1]) {
      s.box(
        x + k * 0.063 + d * 0.087,
        -0.307,
        z + 0.217,
        0.058,
        0.111,
        0.044,
        '#152131',
        0.01,
      ).rotation.x = -0.48
      s.box(
        x + k * 0.063 + d * 0.087,
        -0.304,
        z + 0.24,
        0.041,
        0.067,
        0.017,
        '#657585',
        0.007,
      ).rotation.x = -0.48
    }
    s.box(x + k * 0.06, -0.263, z + 0.213, 0.099, 0.051, 0.026, '#112336', 0.006).rotation.x = -0.48
    for (let j = 0; j < 3; j++)
      s.box(
        x + k * 0.035 + j * k * 0.023,
        -0.259,
        z + 0.226,
        0.011,
        0.022,
        0.006,
        '#dfaa70',
      ).rotation.z = -0.31
    s.plate(x + k * 0.065, -0.747, z + 0.294, color, [
      [-0.22, 0.196, 0.202],
      [-0.15, 0.207, 0.206],
      [0.072, 0.19, 0.181],
      [0.142, 0.158, 0.165],
    ]).rotation.x = -0.48
    for (let j = 0; j < 3; j++)
      s.box(
        x + k * 0.061,
        -0.651 - 0.043 * j,
        z + 0.453 + 0.02 * j,
        0.188,
        0.021,
        0.021,
        '#141a20',
        0.006,
      ).rotation.x = -0.48
    for (let j = 0; j < 6; j++) {
      s.cylinder(
        x + k * 0.064,
        -0.393 - j * 0.041,
        z + 0.12 + j * 0.019,
        0.17 + j * 0.005,
        0.024,
        '#111923',
        0.18 + j * 0.005,
        14,
      ).rotation.x = -0.48
    }
    for (const side of [-1, 1]) {
      s.box(
        x + k * 0.06 + 0.126 * side,
        -0.495,
        z + 0.2,
        0.08,
        0.28,
        0.238,
        '#3f505b',
        0.028,
      ).rotation.x = -0.48
      s.box(
        x + k * 0.06 + 0.139 * side,
        -0.495,
        z + 0.232,
        0.074,
        0.224,
        0.183,
        color,
        0.023,
      ).rotation.x = -0.48
    }
    s.box(x + k * 0.06, -0.451, z + 0.331, 0.223, 0.326, 0.065, '#1c2936', 0.022).rotation.x = -0.48
    s.box(x + k * 0.06, -0.41, z + 0.36, 0.18, 0.153, 0.045, '#627880', 0.015).rotation.x = -0.48
    for (let j = 0; j < 3; j++)
      s.box(
        x + k * 0.06,
        -0.402 - j * 0.029,
        z + 0.388 + j * 0.014,
        0.102,
        0.016,
        0.012,
        j === 0 ? '#62f6ff' : '#101d25',
        0.004,
      ).rotation.x = -0.48
    const glove = s.pbr(
      pivot,
      {
        [color]: 'paint',
        '#657585': 'brushed',
        '#627880': 'brushed',
        '#dfaa70': 'polished',
        '#ec603e': 'paint',
      },
      'fabric',
    )
    glove.castShadow = glove.receiveShadow = false
    hardSurface(glove)
    glove.position.set(-x, 0.18, -z)
    protect(glove)
    pivot.position.set(x, -0.18, z)
  }
  function shield(power: number, broken: boolean, sweep: number) {
    for (const overlay of overlays) overlay.visible = power > 0.01
    uniforms.power.value = power
    uniforms.sweep.value = sweep
    uniforms.tint.value.set(broken ? '#ff633d' : sweep >= 0 ? '#5dffda' : '#42cbff')
  }
  return { group, support, grip, shield }
}

// Two distinct silhouettes and a pulsing core keep thrown pickups readable.
export function orbModel(sticky: boolean) {
  const group = new T.Group(),
    shell = new Plating(1)
  const core = new T.Mesh(new T.SphereGeometry(0.202, 20, 16), new T.MeshBasicMaterial())
  group.add(core)
  if (sticky) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2
      shell.ball(
        0.152 * Math.cos(a),
        0.017,
        0.152 * Math.sin(a),
        0.093,
        0.181,
        0.092,
        '#583692',
        10,
      )
      shell.ball(
        0.166 * Math.cos(a),
        0.052,
        0.166 * Math.sin(a),
        0.076,
        0.105,
        0.076,
        '#9987d9',
        10,
      )
    }
  } else {
    for (const k of [-1, 1]) {
      shell.cylinder(0, k * 0.126, 0, 0.187, 0.153, '#303a42', 0.187, 8)
      shell.cylinder(0, k * 0.19, 0, 0.158, 0.061, '#eb6621', 0.158, 8)
      shell.cylinder(0, k * 0.219, 0, 0.11, 0.016, '#182637', 0.11, 8)
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      shell.box(
        0.201 * Math.sin(a),
        0,
        0.201 * Math.cos(a),
        0.079,
        0.229,
        0.041,
        '#738290',
        0.01,
      ).rotation.y = a
    }
  }
  shell.finish(group, true)
  return {
    group,
    update: (time: number, attached: boolean) => {
      core.material.color.set(Math.sin(time * 31) > 0 ? '#ffffff' : sticky ? '#b16cff' : '#ff9b0a')
      if (!attached) group.rotation.set(time * 6, time * 8, time * 4)
    },
  }
}
