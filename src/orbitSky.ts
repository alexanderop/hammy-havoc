import * as T from 'three'
import type { Escape } from './escape'

// The distant sky stays behind the flight volume. Surface textures are sampled
// in display space here, with a separate pass for light above the horizon.
const globeVertex = `
  varying vec2 coord;
  varying vec3 eye, n;
  void main(){
    coord = uv;
    n = normalMatrix * normal;
    vec4 p = modelViewMatrix * vec4(position,1.);
    eye = -p.xyz;
    gl_Position = projectionMatrix * p;
  }
`
const worldSurface = `
  uniform sampler2D paint;
  varying vec3 n, eye;
  varying vec2 coord;
  float hash(vec2 p) {
    vec3 a = fract(p.xyx * vec3(.1031,.1030,.0973));
    a += dot(a, a.yzx + 33.33);
    return fract((a.x + a.y) * a.z);
  }
  void main(){
    vec3 N = normalize(n), V = normalize(eye);
    vec3 L = mat3(viewMatrix)*normalize(vec3(.94,.38,-.16));
    float day = dot(N,L);
    float facing = max(0.,dot(N,V));
    float light = smoothstep(-.19,.47,day);
    vec3 base = texture2D(paint,coord).rgb;
    float land = smoothstep(-.05,.10,base.r-base.b);
    float cloud = smoothstep(.44,.9,base.r);
    vec3 sea = base * vec3(.68,1.,1.16);
    vec3 tint = mix(vec3(.085,.14,.29),vec3(1.,.98,.93),light);
    vec3 color = sea*tint + vec3(.009,.028,.075);
    // Taper subpixel lights at grazing angles instead of flickering between cells.
    vec2 grid = coord*vec2(3100.,1550.);
    float footprint = length(fwidth(grid));
    float glow = 1.-smoothstep(.05,.46+min(.25,footprint*.24),length(fract(grid)-.5));
    float sparkle = hash(floor(grid));
    float colony = hash(floor(coord*vec2(260.,130.)));
    color += vec3(1.,.63,.19)*land*(1.-cloud)*(1.-light)*smoothstep(.69,.98,sparkle)*step(.53,colony)
      *glow*(1.-smoothstep(.68,1.96,footprint));
    float rim = pow(1.-facing,3.);
    vec3 haze = mix(vec3(.09,.34,1.),vec3(.18,.67,1.),light);
    color += haze * (rim*1.35+.09+.13*light);
    color += vec3(.78,.97,1.)*pow(1.-facing,15.);
    gl_FragColor=vec4(color,1.);
  }`

function oceanWorld(onReady?: () => void) {
  const map = new T.TextureLoader().load('art/tide.webp', onReady)
  map.wrapS = T.RepeatWrapping
  const planet = new T.Mesh(
    new T.SphereGeometry(460, 192, 112),
    new T.ShaderMaterial({
      uniforms: { paint: { value: map } },
      vertexShader: globeVertex,
      fragmentShader: worldSurface,
    }),
  )
  const air = new T.Mesh(
    planet.geometry,
    new T.ShaderMaterial({
      vertexShader: globeVertex,
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fragmentShader: `
      varying vec3 n, eye;
      void main(){
        float d = dot(normalize(n),normalize(eye));
        float haze = pow(clamp(d*d/.11,0.,1.),4.);
        gl_FragColor = vec4(vec3(.09,.46,1.)+haze*.42,haze*.83);
      }`,
    }),
  )
  air.scale.setScalar(1.06)
  planet.add(air)
  return planet
}

function gasGiant() {
  const system = new T.Group()
  const gas = new T.Mesh(
    new T.SphereGeometry(81, 80, 48),
    new T.ShaderMaterial({
      vertexShader: globeVertex,
      fragmentShader: `
      varying vec3 n, eye;
      varying vec2 coord;
      void main(){
        vec3 N = normalize(n), V = normalize(eye);
        float a = coord.y*135.+sin(coord.x*24.+3.*sin(coord.y*20.))*.33;
        float bands = sin(a)*.035+sin(a*.37)*.12+sin(2.4*a)*.045+sin(5.*a)*.04;
        float day = dot(N,mat3(viewMatrix)*normalize(vec3(.96,.35,-.2)));
        float rim = pow(1.-max(0.,dot(N,V)),3.);
        vec3 lit = mix(vec3(.81,.43,.28),vec3(1.,.85,.66),.48+bands*2.);
        vec3 color = mix(vec3(.033,.043,.093),lit,smoothstep(-.24,.96,day));
        color += vec3(.34,.61,.96)*rim*max(.18,day);
        gl_FragColor=vec4(color,1.);
      }`,
    }),
  )
  const rings = new T.Mesh(
    new T.RingGeometry(100, 185, 192),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
      varying vec2 disc;
      void main(){
        disc = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 disc;
      void main(){
        float r = length(disc);
        float band = .58+.11*cos(.44*r)+.17*sin(1.7*r)/(1.+fwidth(r)*2.);
        float density = smoothstep(100.,125.,r)*(1.-smoothstep(169.,185.,r));
        density *= smoothstep(1.,3.,abs(r-153.));
        float shade = smoothstep(-3.,8.,abs(disc.y)-77.)+step(0.,disc.x);
        vec3 dust = mix(vec3(.12,.1,.19),vec3(.94,.8,.65),min(shade,1.));
        gl_FragColor=vec4(dust,density*band);
      }`,
    }),
  )
  rings.rotation.x = Math.PI / 2
  system.add(gas, rings)
  system.rotation.set(0.24, 0, 0.32, 'ZXY')
  return system
}

// The sun is a distant billboard, so its glare disappears behind passing hulls.
function sunrise() {
  const sun = new T.Mesh(
    new T.PlaneGeometry(880, 600),
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
      varying vec2 rays;
      void main(){
        rays = position.xy;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 rays;
      void main(){
        float d = length(rays);
        float axis = abs(rays.y);
        float streak = exp(-axis*.4-abs(rays.x)*.012);
        float halo = exp(-d*.021)+exp(-d*.012)*.17;
        vec3 light = halo*vec3(1.,.51,.22)+streak*vec3(1.,.8,.55);
        light += vec3(1.,.95,.84)*(1.-smoothstep(6.,13.,d)+exp(-d*.083));
        gl_FragColor=vec4(light,1.-smoothstep(210.,298.,d));
      }`,
    }),
  )
  return sun
}

// All directions are visible through the cruiser windows, including in the
// floor reflection. Keep the sky within the shorter on-foot camera frustum.
export function cabinSky(scene: T.Scene) {
  const sky = new T.Group()
  const veil = new T.TextureLoader().load('art/veil.webp')
  veil.colorSpace = T.SRGBColorSpace
  veil.wrapS = T.MirroredRepeatWrapping
  veil.repeat.x = 2
  const stars = new T.Mesh(
    new T.SphereGeometry(166, 96, 64),
    new T.MeshBasicMaterial({ map: veil, side: T.BackSide, fog: false }),
  )
  const planet = oceanWorld(),
    moon = gasGiant()
  planet.scale.setScalar(0.132)
  planet.position.set(65, -47, -66)
  planet.rotation.set(0.3, 0.55, -0.37, 'ZXY')
  moon.position.set(-110, 19, -63)
  moon.scale.setScalar(0.15)
  sky.add(stars, planet, moon)
  sky.traverse((node) => node.layers.enable(2))
  scene.add(sky)
  return sky
}

export function orbitalSky(scene: T.Scene, onReady: () => void) {
  const veil = new T.TextureLoader().load('art/veil.webp', onReady)
  veil.colorSpace = T.SRGBColorSpace
  const sky = new T.Mesh(
    new T.PlaneGeometry(16 / 9, 1),
    new T.MeshBasicMaterial({ map: veil, fog: false }),
  )
  const planet = oceanWorld(onReady),
    moon = gasGiant()
  const sun = sunrise()
  const backdrop = new T.Group()
  backdrop.add(sky, planet, moon, sun)
  scene.add(backdrop)
  return (flight: Escape, camera: T.PerspectiveCamera) => {
    const travel = Math.min(1, flight.distance / 1200)
    const span = Math.tan((camera.fov * Math.PI) / 360)
    sky.position.set(0, -62, -1560)
    sky.scale.setScalar(Math.max(2220, span * 3450 * Math.max(1, (camera.aspect * 9) / 16)))
    sun.position.set(654 + travel * 28, 22 + 10 * travel, -930)
    planet.position.set(395 - 140 * travel, -475 - 56 * travel, -672 + 150 * travel)
    planet.rotation.set(0.3, 0.55 + 0.23 * travel + 0.001 * flight.time, -0.37, 'ZXY')
    moon.position.set(Math.min(604, camera.aspect * 435) - 95 * travel, 238 + 65 * travel, -1190)
    if (veil.image && planet.material.uniforms.paint.value.image) return backdrop
  }
}
