import * as T from 'three'
import { planarReflection } from './planarReflection'

// Fixed-size impulse history. Time is the match presentation clock, including pauses.
export function clearWater(scene: T.Scene, width: number, length: number) {
  const mirror = planarReflection(scene)
  const clock = { value: 0 },
    waves = Array.from({ length: 12 }, () => new T.Vector4(0, 0, -10, 0))
  const reflected = { value: false }
  let next = 0
  function disturb(x: number, z: number, strength: number) {
    waves[next].set(x, z, clock.value, strength)
    next = (next + 1) % (reflected.value ? waves.length : 4)
  }
  const uniforms = {
    waterTime: clock,
    disturbances: { value: waves },
    reflection: { value: mirror.target.texture },
    mirrorVP: { value: mirror.transform },
    reflected,
  }
  const wave = `
 uniform bool reflected;
 uniform float waterTime;
 uniform vec4 disturbances[12];
 vec3 swell(vec2 p){
 float t=waterTime;
 vec2 wind=sin(p.yx*3.1+t*1.6)+.45*cos(p*6.4+p.yx*4.3-t*1.35)+.17*sin(p.yx*14.+t*2.7);
 vec3 result=vec3(wind*.058,.012*wind.x);
 for(int i=0;i<12;i++){
 if(!reflected&&i>=4)break;
 vec4 impulse=disturbances[i];
 float age=t-impulse.z;
 if(age<0.||age>1.85)continue;
 vec2 d=p-impulse.xy;
 float r=length(d),front=r-3.5*age;
 float amplitude=impulse.w*(1.-smoothstep(.0,1.85,age))*(1.-smoothstep(.05,.95,abs(front)));
 result+=vec3(d/max(.04,r)*cos(front*9.)*.33,sin(front*9.)*.094)*amplitude;
 }
 return result;
 }`
  const geo = new T.PlaneGeometry(width, length, 68, 104).rotateX(-Math.PI / 2)
  const surface = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader:
        wave +
        `
 varying vec3 pos;
 void main(){
 pos=position;
 pos.y+=swell(pos.xz).z;
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }`,
      fragmentShader:
        wave +
        `
 varying vec3 pos;
 uniform sampler2D reflection;
 uniform mat4 mirrorVP;
 void main(){
 vec3 s=swell(pos.xz);
 vec3 n=normalize(vec3(s.x,1.,s.y));
 vec3 eye=normalize(cameraPosition-pos);
 float fresnel=pow(1.-clamp(abs(dot(n,eye)),0.,1.),4.);
 vec4 q=mirrorVP*vec4(pos.x,0.,pos.z,1.);
 vec2 uv=clamp(q.xy/max(q.w,.001)*.5+.5+s.xy*.23,.002,.998);
 vec3 sky=reflected&&cameraPosition.y>0.?texture2D(reflection,uv).rgb:vec3(.39,.8,1.);
 float sun=pow(max(0.,dot(reflect(-eye,n),normalize(vec3(-.76,1.,.5)))),360.);
 float crest=smoothstep(.04,.1,s.z);
 vec3 tint=mix(vec3(.008,.53,.69),sky,.47+.51*fresnel);
 gl_FragColor=vec4(tint+sun*3.8+crest,.26+.61*fresnel+.13*crest);
 #include <colorspace_fragment>
 }`,
    }),
  )
  surface.renderOrder = -2
  scene.add(surface)
  function heave(x: number, z: number, time: number) {
    let height = 0
    for (const q of waves) {
      const age = time - q.z
      if (age < 0 || age > 1.85) continue
      const front = Math.hypot(q.x - x, q.y - z) - age * 3.5
      height +=
        0.094 *
        Math.sin(front * 9) *
        q.w *
        (1 - T.MathUtils.smoothstep(age, 0, 1.85)) *
        (1 - T.MathUtils.smoothstep(Math.abs(front), 0.05, 0.95))
    }
    return height
  }
  return {
    wave,
    uniforms,
    disturb,
    heave,
    dispose: mirror.dispose,
    resize(width: number, enableReflection: boolean) {
      mirror.resize(width)
      reflected.value = enableReflection
    },
    update(time: number, camera: T.PerspectiveCamera, renderer: T.WebGLRenderer, reflect: boolean) {
      clock.value = time
      if (reflected.value) mirror.update(camera, renderer, reflect)
    },
  }
}
