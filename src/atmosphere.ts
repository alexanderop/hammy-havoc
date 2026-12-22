import * as T from 'three'
import type { Block } from './arena'
import type { MapLook } from './mapLook'
import { randomSequence } from './surface'

export function atmosphere(scene: T.Scene, { grade: look, air, shafts }: MapLook, blocks: Block[]) {
  // Light the world before the shared highlight rolloff. Keep team colours legible in shade.
  for (const light of scene.children) {
    if (light instanceof T.DirectionalLight) {
      light.color.setHex(look.sun)
      light.intensity *= look.light[0]
    }
    if (light instanceof T.HemisphereLight) {
      light.color.setHex(look.sky)
      light.groundColor.setHex(look.ground)
      light.intensity *= look.light[1]
    }
  }
  const grade = new T.Vector3(...look.balance)
  const rays = shafts?.(scene, blocks)
  // Wrap a single batch in world space so turning or strafing doesn't drag particles.
  const rand = randomSequence(571)
  const geometry = new T.PlaneGeometry(1, 1)
  const clock = { value: 0 }
  const dust = new T.InstancedMesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: {
        clock,
        tint: { value: new T.Color(air.tint) },
        wind: { value: air.wind },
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
        ${air.falling ? `p.y=mod(p.y-clock*1.52,25.)-9.;` : ''}
        p.xz=mod(p.xz-cameraPosition.xz+20.,40.)-20.+cameraPosition.xz;
        vec4 v=viewMatrix*vec4(p,1.);
        float d=length(v.xyz);
        fade=smoothstep(2.5,6.,d)*(1.-smoothstep(14.,20.,d))*(.36+.2*sin(phase*1.6));
        st=uv*2.-1.;
        v.xy+=position.xy*vec2(.045*wind+.048,.058)*${air.size.toFixed(2)};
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
    air.count,
  )
  const matrix = new T.Matrix4()
  for (let i = 0; i < dust.count; i++)
    dust.setMatrixAt(i, matrix.makeTranslation(rand() * 40, 0.5 + rand() * air.height, rand() * 40))
  dust.frustumCulled = false
  scene.add(dust)
  return {
    grade,
    look,
    update(time: number, enabled: boolean, motion: boolean) {
      dust.visible = enabled && motion
      clock.value = time
      return rays?.(time, enabled, motion)
    },
  }
}
