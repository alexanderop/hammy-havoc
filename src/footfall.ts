import { around } from './spatial.ts'
import { floorHeight } from './basinLayout'
import * as T from 'three'
import { type Block, type Pilot } from './arena'
import { rangerFit } from './rangerFit'
import type { Motion } from './motion'

// A soft contact shadow and a single expanding landing ripple share one quad.
export function footfall() {
  const soles = [new T.Vector3(), new T.Vector3()]
  const mesh = new T.Mesh(
    new T.PlaneGeometry(3.4, 3.4),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { height: { value: 0 }, impact: { value: 0 }, soles: { value: soles } },
      vertexShader: `
    varying vec2 coord;
    void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
      fragmentShader: `
    varying vec2 coord;
    uniform float height;
    uniform float impact;
    uniform vec3 soles[2];
    float contact(vec3 sole){
      vec2 d=(coord*1.7-sole.xy)*vec2(2.8,2.);
      return sole.z*pow(max(0.,1.-dot(d,d)),2.);
    }
    void main(){
      float r=length(coord);
      float shadow=.48*pow(max(0.,1.-r*r*3.1),2.)/(1.+.95*height);
      shadow+=.52*(contact(soles[0])+contact(soles[1]))*max(0.,1.-height*3.);
      float edge=abs(r-(1.-.78*impact));
      float ripple=(1.-smoothstep(.0,.072*impact+.003,edge))*impact*.9;
      gl_FragColor=vec4(mix(vec3(.016,.01,.054),vec3(.95,.86,.61),step(shadow,ripple)),max(shadow,ripple));
      #include <colorspace_fragment>
    }`,
    }),
  )
  mesh.rotation.x = -Math.PI / 2
  function place(p: Pilot, m: Motion, blocks: Block[], legs?: { foot: T.Group }[]) {
    mesh.visible = !p.dead
    let y = 0.109 + floorHeight(blocks, p.p.x, p.p.z)
    for (const b of around(blocks, p.p, 0)) {
      if (
        (!b.bottom || p.p.y >= b.bottom) &&
        Math.abs(p.p.x - b.x) <= b.w / 2 &&
        Math.abs(p.p.z - b.z) <= b.d / 2
      )
        y = Math.max(y, b.h + 0.027)
    }
    if (legs) {
      // Rotate the quad with the rig so ankle coordinates stay in local space.
      mesh.rotation.set(-Math.PI / 2, -m.yaw, 0, 'YXZ')
      for (let i = 0; i < soles.length; i++) {
        const { x, y, z } = legs[i].foot.position
        soles[i].set(x, -z + 0.045, Math.max(0, 1 - (y - rangerFit.ankle) * 4))
      }
    }
    mesh.position.set(p.p.x, y, p.p.z)
    mesh.material.uniforms['height'].value = Math.max(0, p.p.y - y + 0.109)
    mesh.material.uniforms['impact'].value = m.landing
  }
  return { mesh, place }
}
