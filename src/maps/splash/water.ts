import * as T from 'three'
import { pool } from './definition'

// Refract a tiled lane floor just below the walking surface. Keep the
// receiving surface in the opaque pass so shadowing and the zone ring work.
export function swimmingPool(scene: T.Scene) {
  const clock = { value: 0 }
  const material = new T.MeshPhongMaterial({ shininess: 35, specular: 0x226379 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms['poolTime'] = clock
    shader.uniforms['halfSize'] = { value: new T.Vector2(pool.x, pool.z) }
    shader.fragmentShader =
      `
      uniform float poolTime;
      uniform vec2 halfSize;
      float grid(vec2 p) {
        vec2 d = abs(fract(p + .5)-.5);
        vec2 aa = max(fwidth(p),vec2(.0001));
        vec2 lines = 1.-smoothstep(vec2(.0),aa+.024,d);
        return max(lines.x,lines.y)*(1.-smoothstep(.2,.8,max(aa.x,aa.y)));
      }
      float caustic(vec2 p, float t) {
        vec2 a = p + .42*sin(1.7*p.yx + t) + .21*sin(2.4*p - t*.93);
        float s = sin(a.x*3.1+t*.9)+cos(a.y*3.4-t*.71)+.64*sin(3.2*(a.x+a.y));
        return 1.-smoothstep(.0,.32,abs(s));
      }
    ` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 p = (vec4(-vViewPosition,0.) * viewMatrix).xz+cameraPosition.xz;
      float t = poolTime;
      vec2 ripples = .52*sin(p.yx*3.3+t*1.6)+.28*cos(p*6.4+p.yx*4.3-t*1.35)+.12*sin(p.yx*14.+t*2.7);
      vec2 floorUV = p + .064*ripples;
      vec2 edge = halfSize-abs(floorUV);
      float waves = caustic(floorUV,t*.51)*.65 + caustic(floorUV.yx*1.2,-t*.58)*.35;
      float band = abs(mod(floorUV.x+2.,4.)-2.);
      float stripe = min(max(band-.12,2.1-edge.y),max(band-.85,abs(edge.y-2.1)-.13));
      vec3 color=mix(vec3(.006,.36,.63),vec3(.014,.75,.73),smoothstep(.0,4.,min(edge.x,edge.y)));
      color=mix(color,vec3(.004,.19,.38),1.-smoothstep(-.01,.04,stripe));
      color+=grid(floorUV*2.5)*.045+waves*vec3(.23,.36,.28);
      vec3 eye=normalize(vViewPosition);
      vec3 n=normalize(vec3(ripples.x*.17,1.,ripples.y*.15));
      vec3 worldEye=(vec4(eye,0.)*viewMatrix).xyz;
      vec3 reflection=reflect(-worldEye,n);
      float fresnel=pow(1.-clamp(dot(n,worldEye),0.,1.),3.);
      vec3 reflected=mix(vec3(.08,.38,.55),vec3(.65,.94,1.),smoothstep(.025,.24,reflection.y));
      color=mix(color,reflected,.06+.52*fresnel);
      float glint=pow(max(0.,dot(reflection,normalize(vec3(-.44,1.,-.28)))),190.);
      diffuseColor.rgb=color+vec3(1.,.98,.83)*glint*3.0;
    `,
      )
  }
  const water = new T.Mesh(new T.PlaneGeometry(pool.x * 2, pool.z * 2), material)
  water.rotation.x = -Math.PI / 2
  water.position.y = 0.016
  water.receiveShadow = true
  scene.add(water)
  return (time: number) => {
    clock.value = time
  }
}
