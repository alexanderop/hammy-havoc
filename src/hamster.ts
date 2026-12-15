import * as T from 'three'
import { ranger } from './ranger'
import { Shapes } from './shapes'
import { armorColor } from './catalog'
import { armory } from './models'
import { pivot, navy } from './sculpt'

// At long range use one draw call while keeping the pilot's size and suit color.
export function distantPilot(skin: number, team: number) {
  const s = new Shapes(),
    root = new T.Group()
  const paint = armorColor(skin, team)
  s.ball(0, 1.52, 0, 0.62, 0.56, 0.58, paint, 9)
  s.ball(0, 1.51, -0.36, 0.51, 0.34, 0.31, navy, 8)
  s.box(0, 0.84, 0, 0.8, 0.71, 0.64, paint)
  s.box(0, 1, 0.36, 0.78, 0.62, 0.33, navy)
  for (const side of [-1, 1]) {
    s.ball(0.39 * side, 1.94, 0, 0.2, 0.21, 0.17, paint, 6)
    s.box(0.53 * side, 0.88, 0, 0.27, 0.54, 0.33, paint)
    s.box(0.23 * side, 0.28, 0, 0.33, 0.54, 0.44, navy)
  }
  s.finish(root).castShadow = false
  return root
}

export function hamster(skin: number, detail = 1, team = -1) {
  const group = new T.Group(),
    body = pivot(group, 0, 0.5),
    torso = pivot(body, 0, -0.5),
    head = pivot(torso, 0, 1.568)
  const suit = ranger(group, torso, head, detail, skin, team)
  const held = armory()
  torso.add(held.group)
  held.group.position.set(0.535, 0.785, -0.741)
  held.group.scale.setScalar(0.85)
  const bubble = new T.Mesh(
    new T.SphereGeometry(1.34, 32, 20),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        tint: { value: new T.Color('#63f4ff') },
        strength: { value: 0 },
        fracture: { value: 0 },
        sweep: { value: -1 },
      },
      vertexShader: `
        varying vec3 n,v,local;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          v=-p.xyz;n=normalMatrix*normal;local=normalize(position);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `
        varying vec3 n,v,local;
        uniform vec3 tint;
        uniform float strength,fracture,sweep;
        void main(){
          float edge=pow(1.-clamp(dot(normalize(v),normalize(n)),0.,1.),2.4);
          float scan=1.-smoothstep(.0,.11,abs(local.y*.5+.5-sweep));
          float fissure=0.;
          if(fracture>0.){
            float wave=sin(local.x*16.+local.z*8.)*.095+sin(local.z*38.+local.x*47.)*.033;
            float line=abs(sin((local.y+wave)*7.+fracture*4.));
            fissure=1.-smoothstep(.02,.18,line);
          }
          gl_FragColor=vec4(tint+vec3(.27)*fissure,strength*(.052+edge+.65*scan+.84*fissure));
          #include <colorspace_fragment>
        }`,
    }),
  )
  bubble.position.y = 1.28
  group.add(bubble)
  const jets = [-1, 1].map((k) => {
    const node = pivot(suit.pack, k * 0.287, -0.297, 0.047)
    for (const [color, r, d] of [
      [0x38c7ff, 0.119, 0.82],
      [0x92ffff, 0.081, 0.63],
      [0xffffff, 0.058, 0.4],
    ] as const) {
      const flame = new T.Mesh(
        new T.ConeGeometry(r, d, 14),
        new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.73, depthWrite: false }),
      )
      flame.position.y = -d / 2
      flame.rotation.x = Math.PI
      node.add(flame)
    }
    return node
  })
  return {
    group,
    body,
    torso,
    head,
    jets,
    held,
    bubble,
    ...suit,
  }
}
