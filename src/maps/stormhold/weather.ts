import * as T from 'three'
import { randomSequence } from '../../surface'
import type { Cover } from '../../rendering/weathered'
import { hall } from './definition'

const drops = 2600

// One draw follows the camera. A drop vanishes once it is below a baked roof.
export function rainfall(scene: T.Scene, cover: Cover, clock: { value: number }) {
  const rand = randomSequence(2207)
  const geometry = new T.InstancedBufferGeometry()
  const quad = new T.PlaneGeometry(1, 1)
  geometry.index = quad.index
  geometry.setAttribute('position', quad.attributes['position'])
  geometry.setAttribute(
    'seed',
    new T.InstancedBufferAttribute(
      Float32Array.from({ length: drops * 4 }, () => rand()),
      4,
    ),
  )
  geometry.instanceCount = drops
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { clock, coverMap: { value: cover.map }, coverSize: { value: cover.size } },
      vertexShader: `
        attribute vec4 seed;
        uniform float clock;
        uniform sampler2D coverMap;
        uniform vec2 coverSize;
        varying float fade;
        varying vec2 st;
        void main(){
          const vec3 field=vec3(34.,18.,34.);
          vec3 fall=normalize(vec3(.17,-1.,.09));
          float speed=17.+seed.w*7.;
          vec3 p=seed.xyz*field+fall*speed*clock;
          p=mod(p-cameraPosition+field*.5,field)-field*.5+cameraPosition;
          vec4 cover=texture2D(coverMap,p.xz/coverSize*.5+.5);
          bool inside=abs(p.x)<coverSize.x&&abs(p.z)<coverSize.y;
          bool dry=inside&&(p.y<0.||cover.r<.6&&p.y<cover.b*16.);
          vec3 view=p-cameraPosition;
          float away=length(view);
          fade=(dry?0.:1.)*smoothstep(.8,2.6,away)*(1.-smoothstep(11.,17.,away));
          vec3 side=normalize(cross(fall,view));
          st=position.xy*2.;
          p+=side*position.x*(.014+away*.0022)+fall*position.y*(.55+seed.w*.5);
          gl_Position=fade>0.?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);
        }`,
      fragmentShader: `
        varying float fade;
        varying vec2 st;
        void main(){
          gl_FragColor=vec4(.62,.74,.86,fade*.5*(1.-st.x*st.x)*(1.-st.y*st.y));
          #include <colorspace_fragment>
        }`,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  scene.add(mesh)
  return {
    set(density: number) {
      geometry.instanceCount = Math.round(drops * density)
      mesh.visible = density > 0
    },
  }
}

// A white-hot core inside a slow outer sheath, plus the faint shaft that
// drops through the skylight onto the sword.
export function beam(scene: T.Scene, clock: { value: number }) {
  const pulse = { value: 0 }
  function column(radius: number, foot: number, top: number, core: number, strength: number) {
    const geometry = new T.CylinderGeometry(radius, radius, top - foot, 32, 1, true)
    const mesh = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        uniforms: { clock, pulse, span: { value: top - foot } },
        vertexShader: `
          varying vec3 n,v;
          varying vec2 st;
          void main(){
            vec4 eye=modelViewMatrix*vec4(position,1.);
            n=normalMatrix*normal; v=-eye.xyz; st=uv;
            gl_Position=projectionMatrix*eye;
          }`,
        fragmentShader: `
          uniform float clock,pulse,span;
          varying vec3 n,v;
          varying vec2 st;
          void main(){
            vec3 V=normalize(v),N=normalize(n);
            float body=abs(dot(normalize(N.xz+1e-4),normalize(V.xz+1e-4)));
            float y=st.y*span;
            float flow=.72+.2*sin(y*.62-clock*9.+st.x*12.566)+.14*sin(y*1.7-clock*17.-st.x*25.13);
            float band=exp(-pow((y-pulse*130.)/9.,2.))*3.*step(.001,pulse);
            float a=pow(body,${core.toFixed(1)})*flow*(1.+band)*${strength.toFixed(3)};
            a*=smoothstep(0.,.02,st.y)*(1.-smoothstep(.62,1.,st.y));
            gl_FragColor=vec4(mix(vec3(.16,.72,1.),vec3(1.5,1.9,2.1),a*.7),a);
            #include <colorspace_fragment>
          }`,
      }),
    )
    mesh.position.y = (top + foot) / 2
    mesh.renderOrder = 3
    mesh.layers.enable(1)
    scene.add(mesh)
    return mesh
  }
  column(0.62, hall.roof - 0.6, 230, 1.6, 1)
  column(2.7, hall.roof - 0.6, 230, 3.2, 0.3)
  column(2.3, 0.05, hall.roof - 0.4, 2.2, 0.09)
  return (time: number) => {
    // Once a minute the engine sends a charge into the clouds.
    pulse.value = Math.max(0, (time % 60) - 56) / 2
  }
}
