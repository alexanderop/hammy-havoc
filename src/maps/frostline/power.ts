import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { State, Block } from '../../arena'
import { Shapes } from '../../shapes'

const dark = '#101f37',
  steel = '#7691aa',
  brass = '#e48838',
  neon = '#69ecff'
const tau = 2 * Math.PI

function coil(s: Shapes, x: number, y: number, z: number, r: number, t: number, c: string) {
  s.piece(new T.TorusGeometry(r, t, 5, 48), x, y, z, c).rotation.x = Math.PI / 2
}

// A split stator surrounds the sword. The upper half is set back from the
// drop slot so a player on the bridge can still see the pickup directly.
function vault(s: Shapes, lights: Shapes, charge: Shapes) {
  s.cylinder(0, 0.026, 0, 2.52, 0.021, dark, 2.54, 48)
  for (const [r, t] of [
    [1.05, 0.05],
    [1.68, 0.04],
    [2.48, 0.05],
  ])
    coil(s, 0, 0.048, 0, r, t, steel)
  coil(charge, 0, 0.051, 0, 1.19, 0.043, neon)
  coil(charge, 0, 0.049, 0, 2.28, 0.022, neon)
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32,
      x = Math.sin(a),
      z = Math.cos(a)
    s.box(1.95 * x, 0.045, 1.95 * z, 0.34, 0.026, 0.46, i % 4 ? steel : brass).rotation.y = a
    charge.box(1.42 * x, 0.052, 1.42 * z, 0.13, 0.04, 0.3, neon).rotation.y = a
    if (i % 4 === 0) {
      s.box(2.42 * x, 0.05, 2.42 * z, 0.38, 0.04, 0.43, dark).rotation.y = a
      lights.box(2.42 * x, 0.08, 2.42 * z, 0.22, 0.025, 0.095, '#ffb067').rotation.y = a
    }
  }
  for (const k of [-1, 1]) {
    for (const x of [-1.4, -0.54, 0.32]) {
      s.box(x, 3.54, k * 1.14, 0.65, 0.3, 1.96, dark)
      for (let j = 0; j < 4; j++) charge.box(x, 3.37, k * (0.5 + j * 0.41), 0.48, 0.04, 0.15, neon)
    }
    // Side trunks lead the eye from both tunnel mouths to the centre.
    for (const height of [0.33, 2.88]) {
      s.box(k * 1.8, height, k * 5.04, 6.65, 0.24, 0.21, dark)
      lights.box(k * 1.8, height, k * 4.92, 6.34, 0.056, 0.055, neon)
      s.box(k * 5.04, height, k * 2.38, 0.21, 0.24, 6.35, dark)
      lights.box(k * 4.92, height, k * 2.38, 0.055, 0.056, 6.11, neon)
    }
    // Armour the junction where the wall and ceiling meet.
    for (const x of [-1.38, 0.68, 2.94, 4.87]) {
      s.box(k * x, 1.76, 5 * k, 0.2, 3.4, 0.29, dark)
      s.box(k * x, 1.76, 4.83 * k, 0.11, 1.93, 0.11, brass)
      s.box(k * x, 3.3, k * 4.54, 0.29, 0.26, 1.38, steel).rotation.x = k * 0.78
      lights.box(k * x, 2.61, k * 4.74, 0.12, 0.43, 0.045, neon)
    }
  }
}

function turbine(s: Shapes, lights: Shapes, b: Block) {
  const { x, z, h, w, d } = b
  s.box(x, h / 2, z, w, h, d, dark, 0.08)
  s.cylinder(x, h + 0.014, z, 0.91, 0.026, steel, 0.92, 32)
  s.cylinder(x, h + 0.038, z, 0.84, 0.022, dark, 0.84, 32)
  for (const r of [0.22, 0.77, 0.94]) coil(lights, x, h + 0.064, z, r, 0.026, neon)
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16,
      dx = Math.sin(a),
      dz = Math.cos(a)
    s.box(x + 0.5 * dx, h + 0.056, z + 0.5 * dz, 0.106, 0.031, 0.45, steel).rotation.y = a + 0.48
    lights.box(x + 0.44 * dx, h + 0.08, z + 0.44 * dz, 0.03, 0.021, 0.34, neon).rotation.y =
      a + 0.48
  }
  for (const side of [-1, 1]) {
    s.box(x + side * 1.09, h + 0.018, z, 0.28, 0.036, 1.79, brass)
    for (let i = -2; i <= 2; i++)
      s.box(x + side * 1.09, h + 0.043, z + i * 0.33, 0.095, 0.023, 0.24, dark).rotation.y =
        side * 0.57
  }
}

// One transparent draw for the paired lift fields and the vault. Vertical
// position drives the moving bands. Fade all effects near the camera.
export function power(scene: T.Scene, s: Shapes, lights: Shapes, blocks: Block[]) {
  const fields: T.CylinderGeometry[] = []
  const charge = new Shapes()
  vault(s, lights, charge)
  fields.push(new T.CylinderGeometry(1.02, 1.34, 3.25, 36, 1, true).translate(0, 1.7, 0))
  for (const b of blocks) {
    if (!b.launch) continue
    turbine(s, lights, b)
    fields.push(new T.CylinderGeometry(0.56, 0.9, 5, 32, 1, true).translate(b.x, b.h + 2.55, b.z))
  }
  const clock = { value: 0 },
    loaded = { value: 1 }
  const lit = charge.lights(scene)
  const material = new T.ShaderMaterial({
    uniforms: { clock, loaded },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 st;
      varying float rangeFade, vault, rim;
      void main(){
        st=uv;
        vault=1.-step(4.,abs(position.z));
        vec4 v=modelViewMatrix*vec4(position,1.);
        rangeFade=smoothstep(.75,2.6,-v.z);
        rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(v.xyz)));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform float clock,loaded;
      varying vec2 st;
      varying float rangeFade,vault,rim;
      void main(){
        float phase=fract(st.y*3.-clock*.91);
        float band=1.-smoothstep(.012,.036,abs(phase-.5));
        float strands=pow(.5+.5*cos(st.x*119.38+st.y*2.+clock),14.);
        float glow=.26*rim*rim+.19*strands+.6*band+.16*exp(-st.y*5.);
        float energy=mix(1.,.21*loaded,vault);
        gl_FragColor=vec4(.15,.83,1.,energy*rangeFade*glow*(1.-smoothstep(.54,1.,st.y)));
        #include <colorspace_fragment>
      }`,
  })
  material.forceSinglePass = true
  scene.add(new T.Mesh(mergeGeometries(fields), material))
  return (time: number, state?: Pick<State, 'pads'>) => {
    clock.value = time
    loaded.value = state?.pads?.find((p) => p.kind === 'sword')?.wait ? 0 : 1
    lit.material.color.setScalar(loaded.value ? 0.95 + 0.15 * Math.sin(time * 2) : 0.045)
  }
}
