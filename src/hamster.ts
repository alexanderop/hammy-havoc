import { shieldCells } from './shieldCells'
import { gear, type Weapon } from './equipment'
import { footsteps } from './trails'
import { outfit, lenses } from './wardrobe'
import { capeColor } from './duskTracker'
import * as T from 'three'
import { rangerFit, hipSocket, torsoBase } from './rangerFit'
import { ranger } from './ranger'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { armorColor, helmets, helmetIndex, isTracker } from './catalog'
import { armory } from './models'
import { pivot, navy } from './sculpt'

// Keep the full rig's timing at range. All the plates share one draw call.
export function distantPilot(skin: number, team: number) {
  const kit = outfit(skin)
  const paint = kit.finish === 6 && team === -1 ? '#ffc036' : armorColor(skin, team)
  const { helmet, shoulders, hips, ankle } = rangerFit
  const sealed = helmets[helmetIndex(skin)] === 'Classic'
  const chest = new T.Matrix4().makeTranslation(0, hips, 0)
  const head = new T.Matrix4().makeTranslation(0, helmet, 0)
  const parts: { joint: T.Matrix4; offset: T.Matrix4; color: T.Color }[] = []
  function plate(
    joint: T.Matrix4,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
  ) {
    parts.push({
      joint,
      offset: new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z),
      color: new T.Color(color),
    })
  }
  if (isTracker(skin)) {
    plate(head, 0, 0, 0, 0.53, 0.46, 0.5, '#a4b7ca')
    plate(head, 0, 0, -0.21, 0.485, 0.16, 0.18, '#071428')
    plate(head, 0, 0, -0.299, 0.38, 0.032, 0.024, kit.visor ? lenses[kit.visor] : '#48f5ff')
    plate(chest, 0, 0.81, 0, 0.72, 0.148, 0.68, '#da4b20')
  } else {
    plate(head, 0, 0, 0, 0.53, 0.46, 0.5, paint)
    plate(head, 0, 0, -0.202, 0.485, 0.187, 0.18, lenses[kit.visor])
  }
  const collar = shoulders - hips
  plate(chest, 0, collar / 2, 0, 0.524, 0.829, 0.397, paint)
  plate(chest, 0, collar, 0, 0.684, 0.334, 0.432, paint)
  plate(chest, 0, collar - 0.09, 0.231, 0.594, 0.55, 0.214, navy)
  const limbs = [-1, 1].map((k) => {
    if (!sealed) plate(head, k * 0.23, 0.168, 0, 0.18, 0.18, 0.122, paint)
    plate(chest, k * 0.39, collar, 0, 0.281, 0.292, 0.339, paint)
    const upper = new T.Matrix4().makeTranslation(k * 0.39, shoulders, 0)
    const lower = new T.Matrix4().makeTranslation(k * 0.39, shoulders - 0.335, 0)
    const thigh = new T.Matrix4().makeScale(1, 1.64, 1).setPosition(k * 0.18, hips, 0)
    const shin = new T.Matrix4().makeScale(1, 1.64, 1).setPosition(k * 0.23, 0.76, 0)
    const foot = new T.Matrix4().makeTranslation(k * 0.23, ankle, 0)
    plate(upper, 0, -0.167, 0, 0.205, 0.355, 0.218, navy)
    plate(lower, 0, -0.167, 0, 0.208, 0.355, 0.212, paint)
    plate(thigh, 0, -0.184, 0, 0.245, 0.391, 0.257, paint)
    plate(shin, 0, -0.184, 0, 0.227, 0.398, 0.25, paint)
    plate(foot, 0, 0.104 - ankle, -0.05, 0.271, 0.208, 0.43, navy)
    return { upper, lower, thigh, shin, foot }
  })
  const grip = new T.Matrix4().makeTranslation(0.46, shoulders - 0.3, -0.65)
  const barrel = parts.length
  plate(grip, 0, 0, -0.17, 0.23, 0.26, 0.88, navy)
  plate(grip, 0, 0.065, -0.44, 0.24, 0.085, 0.42, gear.pulse.color)
  plate(chest, 0, collar - 0.18, -0.226, 0.46, 0.085, 0.054, '#b9dcdf')
  for (const k of [-1, 1]) plate(chest, k * 0.25, collar - 0.17, 0.27, 0.12, 0.43, 0.19, paint)
  // Keep the cape last so seated pilots can omit it from the draw call.
  const bodyCount = parts.length
  if (kit.cape >= 2 || (!kit.cape && isTracker(skin)))
    plate(
      chest,
      0,
      0.11,
      0.56,
      0.94,
      kit.cape === 3 ? 0.74 : 1.31,
      0.07,
      capeColor(kit.cape, kit.suit),
    )
  const mesh = new T.InstancedMesh(
    new RoundedBoxGeometry(1, 1, 1, 1, 0.19),
    new T.MeshPhongMaterial({ shininess: 4, specular: 0x090909 }),
    parts.length,
  )
  mesh.receiveShadow = true
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, hips, 0), 2.2)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const matrix = new T.Matrix4()
  function update() {
    parts.forEach(({ joint, offset }, i) =>
      mesh.setMatrixAt(i, matrix.multiplyMatrices(joint, offset)),
    )
    mesh.instanceMatrix.needsUpdate = true
    mesh.boundingBox = null
  }
  parts.forEach(({ color }, i) => mesh.setColorAt(i, color))
  update()
  const torso = new T.Matrix4()
  let lastWeapon: Weapon | undefined
  function pose(rig: ReturnType<typeof hamster>, weapon: Weapon = 'pulse') {
    if (lastWeapon !== weapon) {
      mesh.setColorAt(barrel + 1, parts[barrel + 1].color.set(gear[weapon].color))
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      lastWeapon = weapon
    }
    mesh.count = rig.cape?.mesh.visible ? parts.length : bodyCount
    rig.body.updateMatrix()
    chest.copy(rig.body.matrix)
    rig.torso.updateMatrix()
    torso.multiplyMatrices(chest, rig.torso.matrix)
    rig.held.group.updateMatrix()
    grip.multiplyMatrices(torso, rig.held.group.matrix)
    if (!rig.held.group.visible) grip.makeScale(0, 0, 0)
    head
      .makeRotationFromQuaternion(rig.head.quaternion)
      .setPosition(rig.head.position)
      .premultiply(torso)
    limbs.forEach((limb, i) => {
      const { upper, lower } = rig.sleeves[i]
      const { thigh, shin, foot } = rig.legs[i]
      upper.updateMatrix()
      lower.updateMatrix()
      thigh.updateMatrix()
      shin.updateMatrix()
      foot.updateMatrix()
      limb.upper.multiplyMatrices(torso, upper.matrix)
      limb.lower.multiplyMatrices(torso, lower.matrix)
      limb.thigh.copy(thigh.matrix)
      limb.shin.copy(shin.matrix)
      limb.foot.copy(foot.matrix)
    })
    update()
  }
  return Object.assign(mesh, { pose })
}

// Keep a single shield and its hit animation when the visible body changes.
export function showDistantPilot(
  rig: ReturnType<typeof hamster>,
  proxy: ReturnType<typeof distantPilot>,
  far: boolean,
  weapon: Weapon,
) {
  proxy.visible = far && rig.group.visible
  if (proxy.visible) {
    rig.group.visible = false
    proxy.position.copy(rig.group.position)
    proxy.quaternion.copy(rig.group.quaternion)
    proxy.pose(rig, weapon)
    proxy.scale.copy(rig.group.scale)
  }
  const body = proxy.visible ? proxy : rig.group
  if (rig.bubble.parent !== body) body.add(rig.bubble)
}

export function hamster(skin: number, detail = 1, team = -1) {
  const group = new T.Group(),
    body = pivot(group, 0, rangerFit.hips),
    torso = pivot(body, 0, -hipSocket),
    head = pivot(torso, 0, rangerFit.helmet - torsoBase)
  head.scale.setScalar(rangerFit.helmetScale)
  const suit = ranger(group, torso, head, detail, skin, team)
  const heart = pivot(torso)
  heart.visible = false
  // Both armories are lazy. The range cull applies to their shared parent.
  const equipment = pivot(torso)
  const held = armory()
  const offhand = armory()
  offhand.group.visible = false
  equipment.add(held.group, offhand.group)
  held.group.position.set(0.535, 0.785, -0.741)
  held.group.scale.setScalar(0.85)
  const bubbleUniforms = {
    tint: { value: new T.Color('#63f4ff') },
    strength: { value: 0 },
    fracture: { value: 0 },
    sweep: { value: -1 },
    contact: { value: new T.Vector3() },
    pulse: { value: 0 },
  }
  const bubble = new T.Mesh(
    new T.SphereGeometry(1.34, 32, 20),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: bubbleUniforms,
      vertexShader: `
        varying vec3 n,v,local,outward;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          v=-p.xyz;n=normalMatrix*normal;local=normalize(position);
          outward=normalize(mat3(modelMatrix)*position);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `
        varying vec3 n,v,local,outward;
        uniform vec3 tint,contact;
        uniform float pulse;
        uniform float strength,fracture,sweep;
        ${shieldCells}
        void main(){
          float edge=pow(1.-clamp(dot(normalize(v),normalize(n)),0.,1.),2.4);
          float scan=1.-smoothstep(.0,.11,abs(local.y*.5+.5-sweep));
          vec2 cell=shieldCells((local.xy+local.z*vec2(.35,-.28))*vec2(7.,10.));
          float d=distance(normalize(outward),contact);
          float wave=(1.-smoothstep(.0,.11,abs(d-(1.-pulse)*1.6)))*pulse;
          float hit=wave+1.4*exp(-d*d*14.)*pulse;
          float alive=fracture>0.?smoothstep(.0,.19,fracture-cell.y*.84):1.;
          float crack=fracture>0.?cell.x+.55*(1.-alive):0.;
          float arcY=local.y+.09*sin(local.x*19.+fracture*14.)+.035*sin(local.x*54.+local.z*35.-fracture*26.);
          float arc=(1.-smoothstep(.004,.027,abs(fract(arcY*2.7+.3*fracture)-.5)))*fracture;
          float lattice=cell.x*(.18+.45*edge+.36*scan+.55*hit);
          float alpha=strength*alive*(.035+edge+.65*scan+crack+hit+lattice);
          vec3 light=tint*(1.+hit+.36*edge)+vec3(.56*crack+.68*hit+.42*lattice);
          gl_FragColor=vec4(light+vec3(1.7,2.,2.8)*arc,min(alpha+arc,1.));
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
    equipment,
    held,
    offhand,
    heart,
    bubble,
    bubbleUniforms,
    ...suit,
    steps: footsteps(group, outfit(skin).trail),
  }
}
