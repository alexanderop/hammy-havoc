import * as T from 'three'
import { Shapes } from '../shapes'
import { pivot } from '../sculpt'
import { randomSequence } from '../surface'
import type { Journey } from './journey'

const schemes = [
  ['#0786cd', '#fff5ba', '#0b9fab', '#e2b879', '#528449', '#37ffe6'],
  ['#0b0834', '#865aaa', '#1b1636', '#48446e', '#242342', '#64fff6'],
  ['#831f55', '#ffb868', '#c7472e', '#d87848', '#842d2c', '#fce276'],
  ['#050822', '#1e6677', '#00868b', '#316373', '#162142', '#56ffdf'],
  ['#110f3b', '#ec689f', '#37255a', '#374674', '#202142', '#fd58cd'],
  ['#345890', '#daffff', '#7fabcc', '#dbf3ff', '#5483b6', '#ff913d'],
  ['#120f34', '#b05880', '#25375b', '#956972', '#45375f', '#7ff4ff'],
  ['#020519', '#21134b', '#0e193b', '#424f74', '#151633', '#7ed8ff'],
  ['#5329a3', '#fedcaa', '#728cf0', '#d3ac74', '#407875', '#c7ff90'],
  ['#100f36', '#795489', '#514782', '#c9cadb', '#544e88', '#ffd579'],
  ['#482478', '#ff9664', '#236f99', '#7a6676', '#342864', '#ffe67c'],
]
export function colors(id: number) {
  const [top, horizon, water, ground, rock, light] = schemes[id - 2]
  return { top, horizon, water, ground, rock, light }
}
export function sky(scene: T.Scene, id: number) {
  const palette = colors(id)
  const day = new T.Color(palette.horizon)
  const zenith = new T.Color(palette.top)
  const dark = new T.Color('#080c25')
  const sky = new T.Mesh(
    new T.SphereGeometry(1220, 36, 22),
    new T.ShaderMaterial({
      uniforms: {
        topColor: { value: zenith },
        horizon: { value: day },
        stars: { value: 1 },
        sun: { value: id === 5 || id === 3 || id === 9 ? 0 : 1 },
      },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
  varying vec3 dir;
  uniform vec3 topColor,horizon;
  uniform float sun,stars;
  void main(){
   vec3 p=normalize(dir);
   vec3 col=mix(horizon,topColor,smoothstep(-.09,.67,p.y));
   float d=distance(p,normalize(vec3(-.72,.47,-1.)));
   col+=sun*vec3(1.,.71,.38)*(.18/(.085+d)+1.-smoothstep(.068,.072,d));
   float s=fract(sin(dot(floor(p*460.),vec3(41.45,39.4,71.)))*2364.23);
   col+=stars*step(.9988,s)*smoothstep(.13,.74,p.y)*.65;
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
    }),
  )
  const fog = new T.Fog(palette.horizon, 80, id === 7 ? 280 : 620)
  scene.fog = fog
  const fill = new T.HemisphereLight('#fcfaff', palette.horizon, 1.67)
  const sun = new T.DirectionalLight('#fff1d8', 2.2)
  sun.position.set(-45, 65, 21)
  scene.add(sky, fill, sun)
  const sea = new T.Mesh(
    new T.PlaneGeometry(2000, 2000),
    new T.ShaderMaterial({
      uniforms: {
        ocean: { value: new T.Color(palette.water) },
        foam: { value: day },
        time: { value: 0 },
      },
      vertexShader:
        'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: `varying vec3 p;
  uniform float time;
  uniform vec3 ocean,foam;
  void main(){
    float w=sin(p.x*.62+time+sin(p.z*.71))+sin(p.z*2.9-time+sin(p.x*1.36));
    vec3 col=mix(ocean*(.84+w*.095),foam,smoothstep(1.86,2.,w)*.63);
    gl_FragColor=vec4(mix(col,foam,smoothstep(90.,615.,distance(cameraPosition,p))),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
      side: T.DoubleSide,
    }),
  )
  sea.rotation.x = -Math.PI / 2
  sea.visible = ![3, 9, 11].includes(id)
  scene.add(sea)
  const dust = pivot(scene)
  const weather = new Shapes()
  const rand = randomSequence(id * 172)
  const rain = id === 6,
    snow = id === 7
  for (let i = 0; i < 420; i++) {
    const h = rain ? 0.86 : snow ? 0.1 : 0.065
    weather.box(
      rand() * 64 - 32,
      rand() * 36 - 18,
      rand() * 64 - 32,
      rain ? 0.013 : h,
      h,
      rain ? 0.015 : h,
      snow ? '#ffffff' : id === 4 ? '#ffcd77' : palette.light,
    )
  }
  weather.lights(dust)
  const distant = pivot(scene)
  const clouds = new Shapes()
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4,
      r = 240 + rand() * 200,
      h = rand() * 124
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r
    if ([3, 5, 9, 10, 11].includes(id)) {
      const size = 6 + rand() * 26
      clouds.ball(x, h - 40, z, size, size, size, i % 3 ? palette.rock : palette.ground, 14)
      if (i % 3 === 0)
        clouds.piece(
          new T.TorusGeometry(size * 1.5, size * 0.06, 5, 32),
          x,
          h - 40,
          z,
          palette.light,
        ).rotation.x = 1.27
    } else if (id === 2 || id === 8 || id === 12) {
      const high = id === 2 ? h * 0.56 : h * 0.42
      const base = id === 8 ? '#4c405a' : '#386867'
      clouds.cylinder(x, high / 2 - 46, z, 26, high + 92, base, 58, 8)
      clouds.cylinder(x, high - 1, z, 24, 5, '#579556', 27, 8)
      for (let i = 0; i < 10; i++)
        clouds.ball(
          x + rand() * 32 - 16,
          high + 2,
          z + rand() * 32 - 16,
          7,
          rand() * 11 + 2,
          7,
          i % 2 ? '#30724c' : '#548946',
          7,
        )
    } else if (id === 6) {
      clouds.box(x, h - 85, z, 45, h * 2 + 200, 44, palette.rock)
    } else {
      clouds.cylinder(x, h / 2 - 77, z, id === 4 ? 33 : 2, h + 170, palette.rock, 96, 7)
      clouds.cylinder(
        x,
        h + 8,
        z,
        1,
        39,
        id === 7 ? '#ffffff' : palette.ground,
        id === 4 ? 34 : 15,
        7,
      )
    }
  }
  clouds.finish(distant)
  return (m: Journey, camera: T.Camera) => {
    const t = m.clock,
      p = m.p
    const restored = id === 12 && m.stage >= 6
    const falseHome = id === 11 && m.stage < 5
    const bright = restored || falseHome
    const night = id === 6 && m.stage === 8 ? Math.min(1, t / 4, m.age / 6) : 0
    sky.position.copy(camera.position)
    sky.material.uniforms['stars'].value = 1 - night
    sky.material.uniforms['sun'].value = bright ? 1 : [3, 5, 9].includes(id) ? 0 : 1 - night
    day.set(bright ? '#ffefd2' : palette.horizon).lerp(dark, night)
    zenith.set(bright ? '#208fdf' : palette.top).lerp(dark, night)
    fog.color.copy(day)
    fog.far =
      m.goal.hazard === 'storm' ? 185 : m.goal.hazard === 'frost' ? 124 : id === 7 ? 280 : 620
    fog.near = fog.far < 200 ? 14 : 80
    fill.intensity = 1.59 - night * 0.88
    sun.intensity = 2.2 - night * 1.8
    sea.visible = bright || ![3, 9, 11].includes(id)
    sea.material.uniforms['time'].value = t
    sea.position.set(
      p.x,
      bright || id === 2 || id === 8 ? -2 : id === 5 ? -70 : id === 10 ? -28 : id === 4 ? -17 : -47,
      p.z,
    )
    distant.position.set(p.x, [2, 8, 12].includes(id) ? -2 : p.y - 40, p.z)
    dust.visible = [4, 5, 6, 7, 9, 10].includes(id)
    dust.position.set(
      p.x + (id === 4 || snow ? ((t * 6) % 20) - 10 : 0),
      p.y + ((t * (rain ? -19 : snow ? -3 : 2)) % 12),
      p.z,
    )
  }
}
