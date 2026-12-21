import * as T from 'three'
import { randomSequence } from '../../surface'

export const seaLevel = -27

// The panorama keeps its natural proportions: a full turn across, 120 degrees
// up. Fold the two ends into each other so the join stays invisible.
export function stormSky(scene: T.Scene, lightning: { value: number }) {
  const texture = new T.TextureLoader().load('art/stormhold-sky.webp')
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = T.RepeatWrapping
  texture.generateMipmaps = false
  texture.minFilter = T.LinearFilter
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { panorama: { value: texture }, lightning },
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D panorama;
      uniform float lightning;
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float u=fract(atan(d.z,d.x)*.1591549+.75);
        float v=clamp(asin(d.y)*.4774648+.29,.004,.996);
        vec3 c=texture2D(panorama,vec2(u,v)).rgb;
        float fold=.5*smoothstep(.07,0.,min(u,1.-u));
        c=mix(c,texture2D(panorama,vec2(1.-u,v)).rgb,fold);
        c=mix(c,vec3(.012,.02,.034),smoothstep(.8,1.,v));
        // The sun core drives the bloom. Lightning lifts the cloud bellies.
        float glow=max(0.,c.r-c.b);
        c*=1.18+glow*glow*2.4;
        c+=c*lightning*vec3(2.1,2.6,3.4)*smoothstep(.22,.6,v);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })
  const dome = new T.Mesh(new T.SphereGeometry(320, 48, 32), material)
  dome.renderOrder = -10
  dome.layers.enable(1)
  dome.frustumCulled = false
  scene.add(dome)
  return { dome, texture, ground: '#1c232c' }
}

export function stormSea(scene: T.Scene, clock: { value: number }, sun: T.Vector3) {
  const geometry = new T.PlaneGeometry(560, 560)
  geometry.rotateX(-Math.PI / 2)
  const sea = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { clock, sun: { value: sun } },
      vertexShader: `
        varying vec3 at;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          at=p.xyz;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader: `
        uniform float clock;
        uniform vec3 sun;
        varying vec3 at;
        float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        float noise(vec2 p){
          vec2 i=floor(p),f=fract(p); f*=f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
        }
        float swell(vec2 p){
          float a=noise(p*.075+vec2(clock*.16,clock*.05));
          float b=1.-abs(noise(p*.21+vec2(-clock*.3,clock*.24))*2.-1.);
          float c=1.-abs(noise(p*.62+vec2(clock*.5,-clock*.33))*2.-1.);
          return a*2.6+b*.95+c*.3;
        }
        void main(){
          vec2 p=at.xz;
          float away=length(at-cameraPosition);
          float h=swell(p),e=.35+away*.006;
          vec3 N=normalize(vec3(h-swell(p+vec2(e,0.)),e*1.9,h-swell(p+vec2(0.,e))));
          vec3 V=normalize(cameraPosition-at);
          float fresnel=pow(1.-max(0.,dot(N,V)),4.);
          float west=.5+.5*dot(normalize(V.xz),-normalize(sun.xz));
          vec3 sky=mix(vec3(.05,.085,.13),vec3(.62,.25,.07),west*west*west);
          vec3 c=mix(vec3(.006,.022,.034),vec3(.02,.075,.09),smoothstep(1.6,3.3,h));
          c=mix(c,sky,.1+.75*fresnel);
          c+=vec3(1.5,.62,.2)*pow(max(0.,dot(reflect(-V,N),sun)),60.)*.8;
          // Breakers climb the cliff foot and slide back.
          float shore=max(abs(p.x)-31.,abs(p.y)-54.);
          float surge=noise(p*.35+clock*.2)*3.5+1.6*sin(clock*.7+p.x*.13+p.y*.1);
          float foam=smoothstep(7.5,.5,shore+surge)+smoothstep(3.1,3.65,h)*.7;
          c=mix(c,vec3(.42,.5,.55),clamp(foam,0.,1.)*smoothstep(.32,.75,noise(p*1.4+clock*.35)));
          gl_FragColor=vec4(c,1.-smoothstep(95.,230.,away));
          #include <colorspace_fragment>
        }`,
    }),
  )
  sea.position.y = seaLevel
  sea.renderOrder = -9
  scene.add(sea)
}

export function bolts(scene: T.Scene) {
  const rand = randomSequence(8123)
  const material = new T.MeshBasicMaterial({
    color: new T.Color(3.4, 4, 5),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
  })
  // Away from the sunset, where the cloud base is darkest.
  const paths = [0.35, -0.55, 1.15].map((angle) => {
    const position: number[] = []
    const side = new T.Vector3(-Math.sin(angle), 0, Math.cos(angle))
    const branch = (from: T.Vector3, to: T.Vector3, width: number, depth: number) => {
      const steps = 16
      let last = from
      for (let i = 1; i <= steps; i++) {
        const next = from.clone().lerp(to, i / steps)
        if (i < steps) {
          next.addScaledVector(side, (rand() - 0.5) * 13 * (depth ? 0.6 : 1))
          next.y += (rand() - 0.5) * 4
        }
        const half = side.clone().multiplyScalar(width * (1 - (0.6 * i) / steps))
        const a = last.clone().sub(half),
          b = last.clone().add(half),
          c = next.clone().add(half),
          d = next.clone().sub(half)
        for (const v of [a, b, c, a, c, d]) position.push(v.x, v.y, v.z)
        if (depth < 2 && rand() < 0.2)
          branch(
            next,
            next
              .clone()
              .addScaledVector(side, (rand() - 0.5) * 70)
              .add(new T.Vector3(0, -18 - rand() * 26, 0)),
            width * 0.45,
            depth + 1,
          )
        last = next
      }
    }
    const foot = new T.Vector3(Math.cos(angle) * 190, seaLevel, Math.sin(angle) * 190)
    branch(foot.clone().add(new T.Vector3(0, 165, 0)), foot, 0.5, 0)
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    const mesh = new T.Mesh(geometry, material)
    mesh.visible = false
    mesh.layers.enable(1)
    scene.add(mesh)
    return mesh
  })
  return (index: number, strength: number) => {
    material.opacity = Math.min(1, strength * 1.3)
    for (const [i, mesh] of paths.entries()) mesh.visible = strength > 0.02 && i === index
  }
}
