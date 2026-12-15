import * as T from 'three'
import { Shapes } from '../shapes'
import { pivot } from '../sculpt'
import { randomSequence } from '../surface'

export function boat(scene: T.Object3D, x: number, z: number, color: string) {
  const root = pivot(scene, x, -2, z)
  const s = new Shapes()
  const hull = s.cylinder(0, 0.1, 0, 2.1, 1.8, color, 1.42, 12)
  hull.scale.z = 2.25
  s.cylinder(0, 1.05, 0, 2.18, 0.16, '#fffada', 2.18, 12).scale.z = 2.25
  s.box(0, 1.68, 1, 2.8, 1.3, 3, '#fff1d2', 0.15)
  s.box(0, 2.54, 1, 2.55, 0.88, 2.8, '#1b475d', 0.13)
  s.box(0, 3.04, 1, 3.1, 0.22, 3.3, color)
  s.cylinder(0, 3.3, -1.1, 0.085, 5, '#273752')
  s.box(0.62, 5.4, -1.1, 1.25, 0.74, 0.1, '#ffb934')
  for (const k of [-1, 1])
    for (const offset of [-1, 0, 1]) {
      s.piece(
        new T.TorusGeometry(0.36, 0.115, 7, 12),
        2 * k,
        0.6,
        offset * 1.35,
        '#25333f',
      ).rotation.y = Math.PI / 2
    }
  s.finish(root)
  return root
}
export function ark(scene: T.Object3D) {
  const root = pivot(scene)
  const s = new Shapes()
  s.cylinder(0, 0, 0, 73, 9, '#29223e', 61, 48)
  s.cylinder(0, -6, 0, 52, 5, '#241730', 29, 32)
  const neon = new Shapes()
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16
    s.box(59 * Math.sin(a), -2, 59 * Math.cos(a), 10, 7, 31, '#151834', 0.8).rotation.y = a
    for (let j = 0; j < 4; j++) {
      const radius = 29 + j * 5
      const angle = a + 0.025 * j
      s.box(radius * Math.sin(angle), -7, radius * Math.cos(angle), 4, 2, 4, '#423650').rotation.y =
        angle
      neon.box(
        radius * Math.sin(angle),
        -8.08,
        radius * Math.cos(angle),
        2,
        0.22,
        0.46,
        j === 0 ? '#ac92ff' : '#55baca',
      ).rotation.y = angle
    }
    neon.box(63 * Math.sin(a), -5.6, 63 * Math.cos(a), 1.2, 0.25, 17, '#79fff9').rotation.y = a
  }
  for (const radius of [10, 23, 26, 45]) {
    neon.piece(new T.TorusGeometry(radius, 0.52, 6, 64), 0, -9, 0, '#a584ff').rotation.x =
      Math.PI / 2
  }
  neon.cylinder(0, -9, 0, 6, 0.45, '#ffcefc', 6, 32)
  s.finish(root).castShadow = false
  neon.lights(root)
  return root
}
export function harbour(scene: T.Scene) {
  const skyTexture = new T.TextureLoader().load('art/cove-sky.webp')
  skyTexture.colorSpace = T.SRGBColorSpace
  skyTexture.wrapS = skyTexture.wrapT = T.MirroredRepeatWrapping
  skyTexture.repeat.set(2, 2.4)
  skyTexture.offset.set(-0.035, -1.116)
  const sky = new T.Mesh(
    new T.SphereGeometry(425, 64, 40),
    new T.MeshBasicMaterial({ map: skyTexture, side: T.BackSide, fog: false }),
  )
  const fill = new T.HemisphereLight('#d9f4ff', '#ffd9bb', 1.45)
  const sun = new T.DirectionalLight('#fff0ce', 2.55)
  sun.position.set(-70, 92, 42)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -88,
    right: 88,
    top: 88,
    bottom: -88,
    near: 1,
    far: 240,
  })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.065
  sun.shadow.bias = -0.0002
  scene.add(sky, fill, sun)
  scene.background = new T.Color('#bfeaf9')
  scene.fog = new T.Fog('#b1dff2', 45, 230)
  const t = { value: 0 },
    shade = { value: 0 }
  const sea = new T.Mesh(
    new T.PlaneGeometry(770, 770),
    new T.ShaderMaterial({
      uniforms: { t, shade },
      vertexShader: `
    varying vec2 p;
    void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
    varying vec2 p;
    uniform float t,shade;
    void main(){
      vec2 uv=p+vec2(sin(p.y*.51+t),cos(p.x*.62+t)*.36);
      float chop=sin(uv.y*4.+t)*.32+sin(uv.x*1.4+uv.y*3.-t)*.25+cos(uv.y*7.+t*.73)*.23+sin(uv.y*17.+uv.x*2.+t)*.2;
      vec3 water=mix(vec3(.012,.28,.42),vec3(.035,.76,.68),.52+.25*sin(p.x*.13+p.y*.19)+.2*chop);
      water+=vec3(.68,.77,.7)*smoothstep(.65,.88,chop);
      water=mix(water,vec3(.47,.78,.9),smoothstep(42.,235.,distance(cameraPosition.xz,vec2(p.x,-p.y))));
      gl_FragColor=vec4(water*(1.-shade*.82),1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  sea.position.y = -2
  sea.rotation.x = -Math.PI / 2
  scene.add(sea)
  const hills = new Shapes()
  const rand = randomSequence(758)
  for (let i = 0; i < 42; i++) {
    const a = i * 2.4,
      r = 107 + rand() * 74,
      x = r * Math.sin(a),
      z = r * Math.cos(a)
    if (Math.abs(x) < 34 && z < 0) continue
    const h = 7 + rand() * 36
    for (let n = 0; n < 4; n++) {
      const dx = x + rand() * 20,
        dz = z + rand() * 17,
        b = h * (0.25 + 0.75 * rand()),
        w = 6 + rand() * 10
      hills.cylinder(dx, b / 2 - 3, dz, w, b + 2, n % 2 ? '#b47551' : '#ce8762', w * 1.6, 9)
      for (let j = 1; j <= 3; j++) {
        const size = w * (1.68 - j * 0.17)
        hills.cylinder(
          dx,
          b * j * 0.24 - 2,
          dz,
          size,
          0.8,
          j === 1 ? '#e4ab74' : '#ba8157',
          size + 0.5,
          9,
        )
      }
      hills.cylinder(dx, b - 1.6, dz, w * 0.86, 2.5, '#70a854', w * 1.07, 9)
      for (let j = 0; j < 4; j++)
        hills.ball(
          dx + rand() * 8 - 4,
          b - 0.7,
          dz + rand() * 8 - 4,
          3,
          1 + rand() * 4,
          3,
          '#428755',
          7,
        )
    }
  }
  hills.finish(scene).castShadow = false
  const boats = [
    boat(scene, -12, 16, '#ef4e2f'),
    boat(scene, 11, 6, '#007daa'),
    boat(scene, -43, -3, '#ffaf26'),
    boat(scene, 32, -11, '#eb6d41'),
  ]
  const birds = Array.from({ length: 11 }, () => {
    const bird = pivot(scene)
    const s = new Shapes()
    for (const k of [-1, 1])
      s.ball(k * 0.58, 0, 0, 0.69, 0.07, 0.27, '#fff4df', 7).rotation.z = k * 0.29
    s.finish(bird)
    return bird
  })
  const ship = ark(scene)
  return (time: number, arrival: number, camera: T.Camera) => {
    sky.position.copy(camera.position)
    t.value = time
    for (const [i, boat] of boats.entries()) {
      boat.position.y = -2 + 0.16 * Math.sin(time + i)
      boat.rotation.set(0.05 * Math.cos(time + i), i * 1.9 + 0.3, 0.07 * Math.sin(time * 1.3 + i))
    }
    for (const [i, bird] of birds.entries()) {
      const a = i * 1.7 + time * 0.16
      bird.position.set(33 * Math.sin(a), 10 + i * 1.7 + Math.sin(time + i), 23 * Math.cos(a))
      bird.rotation.set(0, a - Math.PI / 2, Math.sin(time * 3 + i) * 0.21)
    }
    ship.visible = arrival > 0
    ship.position.set(141 - Math.min(141, arrival * 18), 49, 18)
    ship.rotation.y = time * 0.047
    const dim = T.MathUtils.smoothstep(arrival, 1, 6)
    shade.value = dim
    sky.material.color.setRGB(1 - 0.8 * dim, 1 - 0.87 * dim, 1 - dim * 0.53)
    sun.intensity = 2.55 * (1 - dim * 0.96)
    fill.intensity = 1.45 - dim * 0.88
    scene.fog?.color.setRGB(0.44 - 0.36 * dim, 0.74 - 0.64 * dim, 0.89 - 0.65 * dim)
  }
}
