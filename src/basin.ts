import { basinWorks } from './basinWorks'
import { basinTunnels } from './basinTunnels'
import * as T from 'three'
import { basinBases } from './basinBases'
import { basinFloor } from './basinFloor'
import { basinCliffs } from './basinCliffs'
import { ring, Shapes } from './shapes'
import { Kit, kitPalette } from './propKit'
import { paint, texture } from './surface'
import { airstrips, type RidgeGate } from './basinLayout'
import type { Block } from './arena'

// The moon and its inclined bands are painted in sky space. Pale clouds
// occlude the distant planet while the canyon stays clear in the foreground.
function basinSky(scene: T.Scene, r: number) {
  const clouds = new T.TextureLoader().load('art/cove-sky.webp')
  clouds.colorSpace = T.SRGBColorSpace
  clouds.wrapS = clouds.wrapT = T.MirroredRepeatWrapping
  clouds.repeat.set(2, 2.1)
  clouds.offset.set(0.115, -0.985)
  const material = new T.MeshBasicMaterial({
    map: clouds,
    side: T.BackSide,
    fog: false,
    depthWrite: false,
  })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 skyRay;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n skyRay=position;',
      )
    shader.fragmentShader =
      'varying vec3 skyRay;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      vec3 sky=diffuseColor.rgb;
      vec3 dir=normalize(skyRay);
      vec3 axis=normalize(vec3(.39,.55,-1.));
      vec3 right=normalize(cross(axis,vec3(0.,1.,0.)));
      vec3 up=cross(right,axis);
      vec2 uv=vec2(dot(dir,right),dot(dir,up))*5.2;
      uv=mat2(.935,-.354,.354,.935)*uv;
      float radius=length(uv);
      float haze=(1.-smoothstep(.21,.76,sky.r))*smoothstep(.1,.45,dir.y)*max(0.,dot(dir,axis));
      float bands=length(uv*vec2(1.,4.7));
      float orbit=smoothstep(1.34,1.37,bands)*(1.-smoothstep(2.07,2.1,bands));
      orbit*=.57+.102*sin(bands*291.)+.06*sin(bands*83.)-.48*(1.-smoothstep(.005,.04,abs(bands-1.78)));
      float disc=1.-smoothstep(.992,1.,radius);
      vec3 normal=vec3(uv,sqrt(max(0.,1.-radius*radius)));
      float solar=clamp(dot(normal,normalize(vec3(-.84,.77,.13))),0.,1.);
      float marble=uv.y*40.+2.*sin(uv.x*4.+uv.y*9.);
      vec3 tint=mix(vec3(.15,.295,.58),vec3(.99,.74,.5),pow(solar,.74));
      tint+=solar*(.046*sin(marble)+.031*sin(marble*3.1));
      tint+=vec3(.46,.79,1.)*pow(min(1.,radius),12.)*(.25+.41*solar);
      sky=mix(sky,tint,haze*disc*.84);
      sky+=vec3(.93,.85,.67)*haze*orbit*(1.-disc*step(0.,uv.y));
      sky+=vec3(.23,.36,.63)*exp(-23.*abs(radius-1.))*haze*.45;
      diffuseColor.rgb=sky*vec3(.91,.995,1.06);
    `,
      )
  }
  const sky = new T.Mesh(new T.SphereGeometry(475, 80, 54), material)
  // Let opaque scenery reject covered fragments before shading the planet.
  sky.renderOrder = 20
  const sun = new T.DirectionalLight('#fff0d6', 2.52)
  sun.position.set(-r * 0.76, r * 1.35, r * 0.62)
  sun.castShadow = true
  const extent = r * 1.28
  Object.assign(sun.shadow.camera, {
    left: -extent,
    right: extent,
    top: extent,
    bottom: -extent,
    near: 0.25,
    far: r * 3.45,
  })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.036
  sun.shadow.bias = -0.00015
  scene.background = new T.Color('#95cdee')
  scene.fog = new T.FogExp2('#c8d6e0', 0.41 / r)
  scene.add(sky, sun, new T.HemisphereLight('#ceedff', '#edba91', 0.92))
  return { dome: sky, texture: clouds, ground: '#916444' }
}

const gatePalette = {
  ...kitPalette,
  '#1c2733': 'graphite',
  '#273543': 'paint',
  '#184254': 'graphite',
  '#657d86': 'brushed',
} as const
export function gateScenery(scene: T.Scene, links: RidgeGate[]) {
  const rotors: T.Group[] = []
  for (const gate of links) {
    const hue = gate.sign === 1 ? '#ff6439' : '#5fbcff'
    for (const point of [gate.entry, gate.exit]) {
      const source = point === gate.entry
      const root = new T.Group()
      root.position.set(point.x, point.y + 0.024, point.z)
      // A chamfered plinth with a bolted deck, lugged rim and painted arrows
      // that point into the source and out of the exit.
      const base = new Kit()
      base.cylinder(0, 0.025, 0, 1.9, 0.05, '#1c2733', 1.96, 32)
      base.cylinder(0, 0.075, 0, 1.77, 0.07, '#273543', 1.9, 32)
      base.cylinder(0, 0.11, 0, 1.44, 0.02, '#184254', 1.57, 32)
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8
        base.bevel(
          1.67 * Math.sin(a),
          0.128,
          1.67 * Math.cos(a),
          0.49,
          0.082,
          0.186,
          i % 4 ? '#657d86' : hue,
          0.026,
        ).rotation.y = a
      }
      base.bolts(0, 0.12, 0, 1.36, 24, 0.028)
      if (!source)
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4
          base.chevron(0.8 * Math.sin(a), 0.126, 0.8 * Math.cos(a), 0.3, a + Math.PI, hue)
        }
      base.kit(root, gatePalette, { reach: 0.12, depth: 0.6 })
      ring(root, 1.51, 0.074, 0.142, hue)
      ring(root, 1.22, 0.034, 0.14, '#5fffee')
      if (source) {
        const rotor = new T.Group(),
          segments = new Shapes()
        for (let i = 0; i < 24; i++) {
          const a = (Math.PI * 2 * i) / 24
          segments.box(Math.sin(a), 0.15, Math.cos(a), 0.155, 0.054, 0.21, '#8efff7').rotation.y =
            a + 0.33
          const t = (i % 3) / 3
          segments.box(
            1.23 * Math.sin(a),
            0.31 + t * 1.83,
            1.23 * Math.cos(a),
            0.034,
            0.23,
            0.034,
            '#a2fff6',
          )
        }
        segments.lights(rotor)
        root.add(rotor)
        rotors.push(rotor)
        const beam = new T.Mesh(
          new T.CylinderGeometry(0.93, 1.46, 4.6, 40, 1, true),
          new T.ShaderMaterial({
            transparent: true,
            blending: T.AdditiveBlending,
            depthWrite: false,
            side: T.DoubleSide,
            vertexShader:
              'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
            fragmentShader:
              'varying vec2 v;void main(){float a=pow(1.-v.y,3.2)*(.36+.13*cos(v.x*219.91));gl_FragColor=vec4(.06,1.,.96,a);}',
          }),
        )
        beam.position.y = 2.4
        root.add(beam)
      }
      scene.add(root)
    }
  }
  return rotors
}
export function landingPads(scene: T.Scene, depth: number) {
  const sign = paint(768, 192)
  sign.fillStyle = '#102536'
  sign.fillRect(0, 0, 768, 192)
  sign.strokeStyle = '#50e8ff'
  sign.lineWidth = 7
  sign.strokeRect(8, 8, 752, 176)
  sign.fillStyle = '#fff9ea'
  sign.font = 'italic 900 106px sans-serif'
  sign.fillText('KESTREL', 35, 132, 480)
  sign.fillStyle = '#52f0ff'
  for (let i = 0; i < 2; i++) {
    const x = 547 + i * 84
    sign.beginPath()
    sign.moveTo(x, 36)
    sign.lineTo(x + 52, 36)
    sign.lineTo(x + 103, 96)
    sign.lineTo(x + 52, 156)
    sign.lineTo(x, 156)
    sign.lineTo(x + 51, 96)
    sign.fill()
  }
  const wayfinder = new T.MeshBasicMaterial({ map: texture(sign) })
  for (const pad of airstrips(depth)) {
    const root = new T.Group(),
      metal = new Kit(),
      lights = new Shapes()
    root.position.set(pad.x, 0, pad.z)
    root.rotation.y = pad.yaw
    const arrow = new T.Mesh(new T.PlaneGeometry(2.36, 0.59), wayfinder)
    arrow.position.set(-15.27, 3.42, -1.69)
    root.add(arrow)
    metal.cylinder(0, -0.076, 0, 5.36, 0.21, '#24364a', 5.46, 48)
    metal.cylinder(0, 0.026, 0, 5.19, 0.032, '#516579', 5.19, 48)
    metal.bolts(0, 0.042, 0, 5.29, 40, 0.045)
    ring(root, 4.12, 0.13, 0.055, '#fff2c3')
    ring(root, 4.89, 0.044, 0.055, '#54e6fc')
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12
      const x = Math.sin(a),
        z = Math.cos(a)
      metal.box(4.5 * x, 0.048, 4.5 * z, 0.2, 0.018, 0.5, '#ffb241').rotation.y = a
      if (i % 2) lights.box(5.15 * x, 0.059, 5.15 * z, 0.62, 0.066, 0.14, '#5bfaff').rotation.y = a
    }
    for (const k of [-1, 1]) {
      for (let j = 0; j < 3; j++)
        metal.box(k * 0.47, 0.055, -2.62 - 0.39 * j, 1.08, 0.019, 0.17, '#fff6d5').rotation.y =
          -0.47 * k
      for (let j = 0; j < 6; j++) {
        metal.box(k * 3.4, 0.022, -6 - j * 1.35, 0.27, 0.04, 0.86, '#fff1c6')
        lights.box(k * 3.71, 0.033, -6 - j * 1.35, 0.14, 0.058, 0.4, '#a4faff')
      }
    }
    metal.kit(
      root,
      { ...kitPalette, '#24364a': 'graphite', '#516579': 'fabric' },
      { floor: -0.06, reach: 0.12, depth: 0.7 },
    )
    lights.lights(root)
    scene.add(root)
  }
}

export function sunspire(scene: T.Scene, blocks: Block[], radius: number, depth: number) {
  const sky = basinSky(scene, depth)
  const updateFloor = basinFloor(scene, blocks, radius)
  const updateCliffs = basinCliffs(scene, blocks, radius)
  basinTunnels(scene, blocks)
  basinBases(scene, blocks, depth)
  const windFarm = basinWorks(scene, blocks)
  return {
    sky,
    update(time: number, camera: T.Camera) {
      sky.dome.position.copy(camera.position)
      updateFloor(camera)
      updateCliffs(camera)
      windFarm(time)
    },
  }
}
