import { skyRays } from './maps/frostline/rays'
import * as T from 'three'
import type { Block } from './arena'
import type { ArenaDefinition } from './maps/definition'
import { randomSequence } from './surface'

// Light the world before the shared highlight rolloff. Keep team colours legible in shade.
const looks = {
  0: [0xfff0cf, 0xcbeaff, 0xa6a0d4, 1.03, 1.05, 0.99],
  1: [0xffd294, 0xffe6db, 0xae809d, 1.09, 1.01, 0.95],
  2: [0xbbe8ff, 0xc9d9ff, 0xac85f2, 0.99, 1, 1.08],
  cove: [0xffe6bc, 0xbfe9ff, 0xcdd6bc, 1.02, 1.06, 1.04],
  basin: [0xffe3b6, 0xc7e9ff, 0xf3b682, 1.06, 1.02, 0.98],
  pool: [0xfff3d9, 0xe6faff, 0x94d8ed, 1.01, 1.04, 1.06],
  heaven: [0xffe4bd, 0xf4deff, 0xd7b7ef, 1.07, 1, 1.04],
  frostline: [0xffcfab, 0xb6d5ff, 0x7f7cb8, 1.02, 1, 1.04],
  canopy: [0xffdf98, 0xcbf7ff, 0x8cbe9b, 1.08, 1.06, 0.96],
  overdrive: [0xf3d7ff, 0xdee7ff, 0xbf7eef, 1.06, 0.99, 1.08],
  bloomworks: [0xffe2ab, 0xfff9ec, 0xe6b4a1, 1.07, 1.04, 0.97],
  freight: [0xffcf98, 0xbadeff, 0x9588bd, 1.03, 1, 1.06],
} satisfies Record<ArenaDefinition['theme'] | 'freight', number[]>

// Taper two shafts towards openings in Canopy's crown. Fade the grazing
// edges and the near plane so a launch through the light never washes out aim.
function sunbeams(scene: T.Scene, blocks: Block[]) {
  const lamps = blocks.filter((b) => b.kind === 'board' && b.launch)
  const sun = scene.children.find((o) => o instanceof T.DirectionalLight)
  if (lamps.length === 0 || !sun) return
  const mesh = new T.InstancedMesh(
    new T.CylinderGeometry(0.86, 2.45, 1, 16, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying float glow;
        void main(){
          vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
          vec3 n=normalMatrix*vec3(normal.x,0.,normal.z);
          float angle=max(0.,dot(normalize(n),normalize(-p.xyz)));
          glow=angle*angle*(1.-smoothstep(.42,1.,uv.y))*smoothstep(1.,4.,-p.z);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `
        varying float glow;
        void main(){
          gl_FragColor=vec4(1.,.74,.34,glow*.095);
          #include <colorspace_fragment>
        }`,
    }),
    lamps.length,
  )
  const ray = sun.position.clone().multiplyScalar(11 / sun.position.y)
  const matrix = new T.Matrix4()
  matrix.makeBasis(new T.Vector3(1, 0, 0), ray, new T.Vector3(0, 0, 1))
  lamps.forEach((b, i) =>
    mesh.setMatrixAt(i, matrix.setPosition(b.x + ray.x * 0.5, ray.y * 0.5, b.z + ray.z * 0.5)),
  )
  scene.add(mesh)
  return mesh
}

export function atmosphere(scene: T.Scene, definition: ArenaDefinition, blocks: Block[]) {
  const theme = definition.architecture === 'freight' ? 'freight' : definition.theme
  const [sun, sky, ground, r, g, b] = looks[theme]
  for (const light of scene.children) {
    if (light instanceof T.DirectionalLight) light.color.setHex(sun)
    if (light instanceof T.HemisphereLight) {
      light.color.setHex(sky)
      light.groundColor.setHex(ground)
    }
  }
  const grade = new T.Vector3(r, g, b)
  const beams = theme === 'canopy' || theme === 'cove' ? sunbeams(scene, blocks) : undefined
  const dry = theme === 1 || theme === 'basin'
  const garden = theme === 'canopy' || theme === 'bloomworks'
  const frost = theme === 'frostline'
  const pod = frost ? skyRays(scene) : undefined
  const interior = !frost && !dry && !garden && theme !== 'cove'
  // Wrap a single batch in world space so turning or strafing doesn't drag particles.
  const rand = randomSequence(571)
  const geometry = new T.PlaneGeometry(1, 1)
  const clock = { value: 0 }
  const dust = new T.InstancedMesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: {
        clock,
        tint: { value: new T.Color(dry ? '#ffd391' : garden ? '#fff39c' : '#d7faff') },
        wind: { value: dry ? 2.9 : 0.72 },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float clock,wind;
      varying vec2 st;
      varying float fade;
      void main(){
        vec3 p=instanceMatrix[3].xyz;
        float phase=p.z+clock*.82;
        p+=vec3(wind*clock,sin(phase+p.x)*.46,cos(phase)*.7);
        ${frost ? `p.y=mod(p.y-clock*1.52,25.)-9.;` : ''}
        p.xz=mod(p.xz-cameraPosition.xz+20.,40.)-20.+cameraPosition.xz;
        vec4 v=viewMatrix*vec4(p,1.);
        float d=length(v.xyz);
        fade=smoothstep(2.5,6.,d)*(1.-smoothstep(14.,20.,d))*(.36+.2*sin(phase*1.6));
        st=uv*2.-1.;
        v.xy+=position.xy*vec2(.045*wind+.048,.058)*${interior ? '.58' : '1.'};
        gl_Position=projectionMatrix*v;
      }`,
      fragmentShader: `
      varying vec2 st;
      varying float fade;
      uniform vec3 tint;
      void main(){
        gl_FragColor=vec4(tint*1.55,fade*pow(max(0.,1.-dot(st,st)),2.));
        #include <colorspace_fragment>
      }`,
    }),
    frost ? 1700 : garden ? 260 : interior ? 95 : 220,
  )
  const matrix = new T.Matrix4()
  for (let i = 0; i < dust.count; i++)
    dust.setMatrixAt(
      i,
      matrix.makeTranslation(
        rand() * 40,
        0.5 + rand() * (frost ? 25 : garden ? 12 : 6),
        rand() * 40,
      ),
    )
  dust.frustumCulled = false
  scene.add(dust)
  return {
    grade,
    update(time: number, enabled: boolean, motion: boolean) {
      if (beams) beams.visible = enabled
      dust.visible = enabled && motion
      clock.value = time
      return pod?.(time, enabled, motion)
    },
  }
}
