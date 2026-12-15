import * as T from 'three'
import { rangerFit, hipSocket, torsoBase } from './rangerFit'
import { ranger } from './ranger'
import { Shapes } from './shapes'
import { armorColor, helmets, helmetIndex } from './catalog'
import { armory } from './models'
import { pivot, navy } from './sculpt'

// At long range use one draw call while keeping the pilot's size and suit color.
export function distantPilot(skin: number, team: number) {
  const s = new Shapes(),
    root = new T.Group()
  const paint = armorColor(skin, team)
  const { helmet, shoulders, hips } = rangerFit
  const sealed = helmets[helmetIndex(skin)] === 'Classic'
  if (sealed) {
    s.box(0, helmet + 0.117, 0, 0.39, 0.22, 0.42, paint)
    s.box(0, helmet - 0.134, -0.143, 0.33, 0.137, 0.249, paint)
  }
  s.ball(0, helmet, 0, 0.28, 0.21, 0.256, paint, 9)
  s.ball(0, helmet, -0.202, 0.242, 0.101, 0.092, '#eaa231', 8)
  s.box(0, (shoulders + hips) / 2, 0, 0.524, 0.829, 0.397, paint)
  s.box(0, shoulders, 0, 0.684, 0.334, 0.432, paint)
  s.box(0, shoulders - 0.09, 0.231, 0.594, 0.55, 0.214, navy)
  for (const k of [-1, 1]) {
    if (!sealed) s.ball(k * 0.23, helmet + 0.168, 0, 0.09, 0.09, 0.061, paint, 6)
    s.box(k * 0.39, shoulders, 0, 0.281, 0.292, 0.339, paint)
    s.box(k * 0.39, shoulders - 0.345, -0.095, 0.2, 0.481, 0.225, navy)
    s.box(k * 0.18, hips - 0.302, 0, 0.221, 0.628, 0.245, paint)
    s.box(k * 0.23, 0.409, 0, 0.226, 0.68, 0.242, paint)
    s.box(k * 0.23, 0.104, -0.05, 0.248, 0.208, 0.393, navy)
  }
  s.finish(root).castShadow = false
  return root
}

export function hamster(skin: number, detail = 1, team = -1) {
  const group = new T.Group(),
    body = pivot(group, 0, rangerFit.hips),
    torso = pivot(body, 0, -hipSocket),
    head = pivot(torso, 0, rangerFit.helmet - torsoBase)
  head.scale.setScalar(rangerFit.helmetScale)
  const suit = ranger(group, torso, head, detail, skin, team)
  const held = armory()
  torso.add(held.group)
  held.group.position.set(0.535, 0.785, -0.741)
  held.group.scale.setScalar(0.85)
  const bubbleUniforms = {
    tint: { value: new T.Color('#63f4ff') },
    strength: { value: 0 },
    fracture: { value: 0 },
    sweep: { value: -1 },
  }
  const bubble = new T.Mesh(
    new T.SphereGeometry(1.34, 32, 20),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: bubbleUniforms,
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
  bubble.position.y = rangerFit.height / 2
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
    bubbleUniforms,
    ...suit,
  }
}
