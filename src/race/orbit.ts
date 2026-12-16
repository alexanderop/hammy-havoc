import * as T from 'three'
import { paint, randomSequence, texture } from '../surface'

// Bake an equirectangular star field once. Periodic noise avoids a longitude
// seam and leaves the fragment budget free for the road and vehicle finishes.
function starfield() {
  const c = paint(3072, 1536)
  const { width: w, height: h } = c.canvas
  const rng = randomSequence(407)
  const noise = Float32Array.from({ length: 65_536 }, rng)
  function sample(x: number, y: number, n: number) {
    x *= n
    y *= n
    const ix = Math.floor(x),
      iy = Math.floor(y)
    let u = x - ix,
      v = y - iy
    u *= u * (3 - 2 * u)
    v *= v * (3 - 2 * v)
    const a = ix & (n - 1),
      b = (ix + 1) & (n - 1),
      top = (iy & 255) * 256,
      bot = ((iy + 1) & 255) * 256
    return (
      (noise[top + a] * (1 - u) + noise[top + b] * u) * (1 - v) +
      (noise[bot + a] * (1 - u) + noise[bot + b] * u) * v
    )
  }
  const pixels = c.createImageData(w, h)
  for (let y = 0; y < h; y++) {
    const v = y / h
    for (let x = 0; x < w; x++) {
      const u = x / w,
        k = (y * w + x) * 4
      const warp = sample(u, v, 8) * 0.12 + sample(u, v, 16) * 0.05
      const f =
        sample(u, v + warp, 8) * 0.48 +
        sample(u, v + warp, 16) * 0.26 +
        sample(u, v, 32) * 0.14 +
        sample(u, v, 64) * 0.07 +
        sample(u, v, 128) * 0.05
      const t = v - 0.42 + 0.125 * Math.sin(u * 19 - 0.6) + 0.23 * (f - 0.5)
      const haze = Math.exp(-19 * Math.abs(t)) * (0.2 + 2.6 * f * f)
      const dust = Math.exp(-76 * Math.abs(t + 0.03)) * (0.35 + sample(u, v, 128)) * f
      const cyan = 0.5 + 0.5 * Math.cos(u * 31.416 + f * 6)
      const near = Math.exp(-9 * Math.abs(v - 0.55))
      pixels.data[k] = 6 + near * 25 + haze * (105 - 90 * cyan) + dust * 67
      pixels.data[k + 1] = 7 + near * 9 + haze * (21 + 65 * cyan) + dust * 50
      pixels.data[k + 2] = 25 + near * 55 + haze * 117 + dust * 81
      pixels.data[k + 3] = 255
    }
  }
  c.putImageData(pixels, 0, 0)
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 12_300; i++) {
    const x = rng() * w,
      y = rng() * h,
      r = 0.24 + 1.6 * rng() ** 8
    c.fillStyle = ['#a2bbff', '#fee0ad', '#b4fff9', '#fff'][i % 4]
    c.globalAlpha = 0.24 + 0.76 * rng()
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
    if (r > 1.41) {
      const glow = c.createRadialGradient(x, y, 0, x, y, 10 * r)
      glow.addColorStop(0, '#a4dfff91')
      glow.addColorStop(0.3, '#779aff30')
      glow.addColorStop(1, '#7355ff00')
      c.fillStyle = glow
      c.fillRect(x - 19, y - 19, 38, 38)
      if (i % 4 === 0) {
        c.fillStyle = '#cdf6ff9e'
        c.fillRect(x - 6, y - 0.5, 12, 1)
        c.fillRect(x - 0.5, y - 7, 1, 14)
      }
    }
  }
  return texture(c)
}

function planet(radius: number, hot: boolean) {
  const globe = new T.Mesh(
    new T.SphereGeometry(radius, 96, 64),
    new T.ShaderMaterial({
      uniforms: { warm: { value: hot } },
      vertexShader: `
    varying vec3 n;
    varying vec3 eye;
    void main(){
      n=normal;
      vec4 world=modelMatrix*vec4(position,1.);
      eye=cameraPosition-world.xyz;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
      fragmentShader: `
    varying vec3 n;
    varying vec3 eye;
    uniform bool warm;
    float hash(vec2 p){return fract(sin(dot(mod(p,289.),vec2(12.9898,78.233)))*43758.54);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec3 a=normalize(n);
      vec3 v=normalize(eye);
      float rim=1.-abs(dot(a,v));
      float lat=a.y+.24*a.x;
      vec2 uv=vec2(a.x+a.z*.7,lat);
      float w=noise(uv*8.)*.038+noise(uv*29.)*.01;
      float band=noise(vec2(1.,(lat+w)*12.))*.52+noise(vec2(1.,(lat+w)*46.))*.32+noise(vec2(1.,(lat+w)*127.))*.16;
      float light=smoothstep(-.4,.74,dot(a,normalize(vec3(-.84,.6,.32))));
      vec3 tint=warm?mix(vec3(.63,.042,.09),vec3(1.6,.89,.24),band):mix(vec3(.01,.08,.51),vec3(.11,.88,1.3),band);
      vec3 rgb=mix(vec3(.028,.009,.084),tint,light);
      rgb+=pow(rim,2.6)*(warm?vec3(1.,.29,.17):vec3(.12,.77,1.3))*(.21+light);
      rgb+=pow(rim,8.)*vec3(.72,.79,1.);
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  const halo = new T.Mesh(
    new T.SphereGeometry(radius * 1.14, 80, 56),
    new T.ShaderMaterial({
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { tint: { value: new T.Color(hot ? '#ff8b67' : '#5cbcff') } },
      vertexShader: `varying vec3 n; varying vec3 v;
    void main(){n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 n; varying vec3 v;uniform vec3 tint;
    void main(){float d=abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(tint,pow(d*2.08,5.)*.9);
    #include <colorspace_fragment>
    }`,
    }),
  )
  globe.add(halo)
  if (hot) {
    const belts = new T.Group()
    belts.rotation.set(1.34, -0.36, -0.2, 'YXZ')
    globe.add(belts)
    for (const [a, b, opacity] of [
      [1.23, 1.3, 0.28],
      [1.32, 1.61, 0.72],
      [1.64, 1.67, 0.95],
      [1.7, 1.89, 0.39],
      [1.94, 1.95, 0.8],
    ]) {
      const belt = new T.Mesh(
        new T.RingGeometry(radius * a, radius * b, 180),
        new T.MeshBasicMaterial({
          color: '#ffbb8e',
          opacity,
          transparent: true,
          side: T.DoubleSide,
          depthWrite: false,
          fog: false,
        }),
      )
      belts.add(belt)
    }
  }
  return globe
}
export function orbit(scene: T.Scene) {
  const sky = new T.Mesh(
    new T.SphereGeometry(3000, 72, 48),
    new T.MeshBasicMaterial({ map: starfield(), side: T.BackSide, fog: false, depthWrite: false }),
  )
  sky.renderOrder = -5
  const sun = planet(242, true),
    ocean = planet(490, false)
  sun.position.set(-334, 186, -870)
  ocean.position.set(550, -410, 920)
  scene.add(sky, sun, ocean)
  const rocks = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ roughness: 0.94, flatShading: true }),
    540,
  )
  const dummy = new T.Object3D(),
    rng = randomSequence(72)
  for (let i = 0; i < rocks.count; i++) {
    const a = rng() * Math.PI * 2,
      r = 490 + rng() * 255
    dummy.position.set(
      Math.sin(a) * r,
      -86 + Math.sin(3 * a) * 94 + rng() * 93,
      100 + Math.cos(a) * r,
    )
    dummy.rotation.set(6 * rng(), 6 * rng(), 6 * rng())
    const size = 1 + rng() ** 5 * 31
    dummy.scale.set(size * (0.6 + rng()), size, size * (0.6 + rng()))
    dummy.updateMatrix()
    rocks.setMatrixAt(i, dummy.matrix)
    rocks.setColorAt(i, new T.Color(['#66578a', '#534276', '#635282', '#b1779b'][i % 4]))
  }
  scene.add(rocks)
  return sky
}
