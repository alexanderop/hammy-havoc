import * as T from 'three'
import { emitters } from './energyField'
import { gear, type Weapon } from './equipment'

// A single camera-facing sheet at the animated barrel. The core collapses
// first, leaving ragged jets and a wisp that rises away from the bore.
export function muzzle() {
  const uniforms = {
    tint: { value: new T.Color() },
    elapsed: { value: 0 },
    seed: { value: 0 },
    width: { value: 0 },
  }
  const mesh = new T.Mesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        uniform float width;
        varying vec2 point;
        void main(){
          point = position.xy * 2.;
          vec4 center = modelViewMatrix[3];
          center.xy += position.xy * width;
          gl_Position = projectionMatrix * center;
        }`,
      fragmentShader: `
        varying vec2 point;
        uniform float elapsed, seed;
        uniform vec3 tint;
        float hash(vec2 p) {
          vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }
        float noise(vec2 p) {
          vec2 a = floor(p), f = fract(p);
          f = f*f*(3.-2.*f);
          return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),
                     mix(hash(a+vec2(0,1)),hash(a+1.),f.x), f.y);
        }
        void main() {
          float t = elapsed * 11.;
          vec2 p = point - vec2(0., .19*t);
          vec2 uv = p * 6. + vec2(seed, -t);
          float billow = noise(uv) * .68 + noise(uv*2.7) * .32;
          float angle = atan(p.y,p.x) + seed;
          float jets = pow(.5+.5*cos(angle*5.+billow*2.), 3.);
          float radius = length(p);
          float d = radius / (.26 + .38*jets + .18*t) + .62 - 1.24*billow;
          float fade = 1.-smoothstep(.05,1.,t);
          float core = (1.-smoothstep(.18,.84,d)) * fade;
          float fringe = (1.-smoothstep(.48,1.25,d)) * fade;
          float glow = (1.-smoothstep(.0,.94,radius)) * fade;
          float smoke = smoothstep(.36,.8,billow) * (1.-smoothstep(.16,.62,radius))
                      * smoothstep(.28,.92,t) * (1.-smoothstep(.92,2.1,t));
          vec3 light = tint*(1.4*fringe+.7*glow) + vec3(3.2,2.65,2.2)*core;
          float alpha = min(1., fringe + .36*glow + .33*smoke);
          gl_FragColor = vec4(light + vec3(.32,.36,.4)*smoke,alpha);
          #include <colorspace_fragment>
        }`,
    }),
  )
  mesh.visible = false
  mesh.frustumCulled = false
  return {
    mesh,
    fire() {
      uniforms.seed.value = Math.random() * 100
    },
    draw(kind: Weapon, age: number, zoom: number) {
      mesh.visible = kind !== 'sword' && kind !== 'dragon' && age < 0.19
      if (!mesh.visible || kind === 'sword') return
      mesh.position.copy(emitters[kind])
      const heavy = kind === 'shotgun' || kind === 'rocket' || kind === 'meteor'
      uniforms.width.value = (heavy ? 0.41 : kind === 'pistol' ? 0.225 : 0.29) * (1 - 0.34 * zoom)
      uniforms.tint.value.set(gear[kind].color)
      uniforms.elapsed.value = age
    },
  }
}
