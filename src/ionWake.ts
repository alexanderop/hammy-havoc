import * as T from 'three'
import { gear, type Heated } from './equipment'

// A single batch of glowing flecks. Local trajectories stay attached to
// moving ports. The glow and the fine incandescent streak share each quad.
export function ionWake(parent: T.Group, kind: Heated | 'bloom' | 'flux' | 'rocket') {
  const positions: number[] = [],
    seeds: number[] = [],
    indices: number[] = []
  for (let i = 0; i < 36; i++) {
    const n = i * 4
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      positions.push(x, y, 0)
      seeds.push(i * 2.39996, (i * 0.75488) % 1, (i * 0.411) % 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('seed', new T.Float32BufferAttribute(seeds, 3))
  geo.setIndex(indices)
  const uniforms = {
    phase: { value: 0 },
    power: { value: 0 },
    tint: { value: new T.Color(gear[kind].color) },
  }
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      defines: { [kind.toUpperCase()]: 1 },
      vertexShader: `
      attribute vec3 seed;
      uniform float phase,power;
      varying vec2 uv0;
      varying float glow;
      void main(){
        float t=fract(seed.y+phase*(1.6+seed.z));
        float a=seed.x;
        float radius=t*(.31+seed.z*.47);
        vec3 p=vec3(radius*cos(a),1.3*t-.48*t*t,radius*sin(a));
        vec2 stretch=vec2(1.,1.+2.*seed.z);
        #ifdef FLUX
          a+=phase*6.+t*2.;
          p=normalize(vec3(cos(a),seed.z*2.-1.,sin(a)))*(.19+.58*(1.-t))*power;
          stretch=vec2(1.);
        #elif defined(BLOOM)
          p.z=seed.z*1.04-.52+.09*sin(a);
          p.y+=.16;
          stretch=vec2(1.,1.4);
        #elif defined(METEOR)
          p.x-=.4*t;
          p.y*=.62;
        #elif defined(ROCKET)
          p.y-=t;
          p.z+=t*1.4;
          stretch=vec2(1.7,1.);
        #endif
        vec4 eye=modelViewMatrix*vec4(p,1.);
        uv0=position.xy;
        glow=sin(t*3.14159)*power;
        eye.xy+=uv0*stretch*(.005+.013*seed.y)*glow;
        gl_Position=projectionMatrix*eye;
      }`,
      fragmentShader: `
      varying vec2 uv0;
      varying float glow;
      uniform vec3 tint;
      void main(){
        float d=length(uv0);
        float core=1.-smoothstep(.0,.25,d);
        gl_FragColor=vec4(tint*1.4+core,(core+.54*exp(-4.*d))*glow);
        #include <colorspace_fragment>
      }`,
    }),
  )
  mesh.visible = false
  mesh.frustumCulled = false
  parent.add(mesh)
  return (time: number, strength: number, x: number, y: number, z: number) => {
    mesh.visible = strength > 0.01
    if (!mesh.visible) return
    uniforms.phase.value = time
    uniforms.power.value = strength
    mesh.position.set(x, y, z)
  }
}

// Two short filaments bridge the Flux rails and the rising seed.
export function induction(parent: T.Group) {
  const phase = { value: 0 },
    strength = { value: 0 }
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms: { phase, strength },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `
      varying vec2 q;
      void main(){
        q=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float phase,strength;
      varying vec2 q;
      void main(){
        float u=abs(q.x);
        float chord=.44-.92*u;
        float edge=sin(u*3.14159);
        float w=sin(21.*q.x+phase*37.)*.12+sin(47.*q.x-phase*23.)*.061+sin(102.*q.x+phase*53.)*.038;
        float d=abs(q.y-chord-edge*w);
        float glow=exp(-d*9.);
        float arc=exp(-d*86.);
        float beam=exp(-abs(q.y-chord+edge*w*.7)*98.);
        gl_FragColor=vec4(vec3(.33,1.,.09)+arc,strength*(arc+.48*beam+.62*glow)*(1.-smoothstep(.84,1.,u)));
      }`,
    }),
  )
  mesh.visible = false
  parent.add(mesh)
  return (time: number, charge: number) => {
    mesh.visible = charge > 0.01
    phase.value = time
    strength.value = charge
    mesh.position.set(0, 0.168 + charge * 0.13, -0.682)
    mesh.scale.set(0.35 + 0.51 * charge, 0.36 + 0.39 * charge, 1)
  }
}
