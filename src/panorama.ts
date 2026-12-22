import * as T from 'three'
import { polarSky } from './maps/frostline/sky'
import { paint, texture as canvasTexture } from './surface'

/** 0 is a clear noon, 1 a desert evening and 2 a city at night. */
export type Kit = 0 | 1 | 2

export function panorama(scene: T.Scene, map: Kit, scale: number, frost = false) {
  const night = map === 2,
    desert = map === 1
  const horizon = frost ? '#a59cc3' : ['#c2e9ff', '#ffc091', '#817ae4'][map]
  const zenith = frost ? '#111541' : ['#0557c6', '#7b5991', '#061344'][map]
  scene.background = new T.Color(horizon)
  scene.fog = new T.Fog(
    horizon,
    frost ? 23 : (night ? 32 : 34) * scale,
    frost ? 99 : (night ? 109 : 118) * scale,
  )
  const ambient = new T.HemisphereLight(
    night ? 0xcbdfff : 0xfffaff,
    night ? 0x9588e5 : 0xbeb9f2,
    frost ? 1.48 : night ? 1.86 : 1.12,
  )
  const sun = new T.DirectionalLight(
    night ? 0xc1faff : desert ? 0xffdda2 : 0xfff5dc,
    night ? 1.64 : 2.26,
  )
  sun.position.set(desert ? 22 : -29, desert ? 25 : 38, 19).multiplyScalar(scale)
  if (frost) sun.position.set(-23, 26, -32).multiplyScalar(scale)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -36 * scale,
    right: 36 * scale,
    top: 36 * scale,
    bottom: -36 * scale,
    near: 0.1,
    far: 110 * scale,
  })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.021
  sun.shadow.bias = -0.00015
  sun.shadow.radius = 2
  scene.add(ambient, sun)

  const sky = new T.Group()
  scene.add(sky)
  const dome = new T.SphereGeometry(160, 48, 32)
  const rgb = []
  for (let i = 0; i < dome.attributes['position'].count; i++) {
    const y = dome.attributes['position'].getY(i)
    rgb.push(
      ...new T.Color(horizon).lerp(new T.Color(zenith), T.MathUtils.smoothstep(y, 0, 85)).toArray(),
    )
  }
  dome.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  const ceiling = new T.Mesh(
    dome,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false }),
  )
  if (frost) ceiling.renderOrder = 2
  sky.add(ceiling)
  const texture = new T.TextureLoader().load(
    frost ? 'art/frostline-aurora.webp' : 'art/sky' + map + '.webp',
  )
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = T.MirroredRepeatWrapping
  texture.repeat.x = frost ? 1 : 2
  texture.offset.x = frost ? 0 : 0.27
  const panorama = new T.CylinderGeometry(106, 106, frost ? 166 : 144, 128, frost ? 12 : 40, true)
  const shades = []
  for (let i = 0; i < panorama.attributes['position'].count; i++) {
    const v = panorama.attributes['uv'].getY(i)
    shades.push(1, 1, 1, Math.min(1, v * 6, (1 - v) * 7))
  }
  panorama.setAttribute('color', new T.Float32BufferAttribute(shades, 4))
  const backdrop = new T.Mesh(
    panorama,
    new T.MeshBasicMaterial({
      map: texture,
      vertexColors: true,
      transparent: true,
      side: T.BackSide,
      depthWrite: false,
      fog: false,
    }),
  )
  if (frost) polarSky(backdrop)
  backdrop.position.y = frost ? 1 : map ? 22 : 12
  backdrop.renderOrder = -5
  sky.add(backdrop)
  if (map) {
    const glow = new T.Mesh(
      new T.CircleGeometry(night ? 6 : 8, 64),
      new T.MeshBasicMaterial({
        color: night ? '#e1fdff' : '#fffad1',
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    )
    glow.position.set(night ? 21 : -14, night ? 33 : 11, -75)
    glow.lookAt(0, 0, 0)
    glow.renderOrder = -4
    sky.add(glow)
    const veil = paint(128)
    const gradient = veil.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, night ? '#71ccffac' : '#ffcd72c4')
    gradient.addColorStop(1, night ? '#4493ff00' : '#ff995800')
    veil.fillStyle = gradient
    veil.fillRect(0, 0, 128, 128)
    const halo = new T.Mesh(
      new T.PlaneGeometry(45, 45),
      new T.MeshBasicMaterial({
        map: canvasTexture(veil),
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    )
    halo.position.copy(glow.position)
    halo.lookAt(0, 0, 0)
    halo.renderOrder = -3
    sky.add(halo)
  }
  return { dome: sky, texture, ground: frost ? '#8885ab' : ['#648354', '#955437', '#373061'][map] }
}
