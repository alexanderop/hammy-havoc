import * as T from 'three'
import { randomSequence } from './surface'

const limit = 12
const lobes = 8
const duration = 0.96

// Render the hot core and its cooling smoke in one pass. Each moving billow
// samples the same small noise tile at different scales and speeds.
function plume() {
  const rand = randomSequence(1281)
  const values = Uint8Array.from({ length: 128 * 128 }, () => rand() * 256)
  const noise = new T.DataTexture(values, 128, 128, T.RedFormat)
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.magFilter = T.LinearFilter
  noise.minFilter = T.LinearMipmapLinearFilter
  noise.generateMipmaps = true
  noise.needsUpdate = true
  const geometry = new T.PlaneGeometry()
  const state = new T.InstancedBufferAttribute(new Float32Array(limit * lobes * 4), 4)
  geometry.setAttribute('state', state)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { noiseMap: { value: noise } },
    vertexShader: `
      attribute vec4 state;
      varying vec4 pulse;
      varying vec2 coord;
      void main(){
        coord = uv * 2. - 1.;
        vec4 eye = modelViewMatrix * instanceMatrix[3];
        float fade = smoothstep(.7, 3.9, -eye.z);
        pulse = vec4(state.xyz, state.w * fade);
        eye.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y) * sqrt(fade);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform sampler2D noiseMap;
      varying vec4 pulse;
      varying vec2 coord;
      float turbulence(vec2 p){
        return texture2D(noiseMap, p / 128.).r - .5;
      }
      void main(){
        float t = pulse.x;
        float violet = pulse.y;
        vec2 p = coord * 3. + pulse.z;
        p.y -= 2.6*t;
        float eddy = turbulence(p);
        p += eddy * .78;
        float detail = eddy * .55 + turbulence(2.4*p + t*3.) * .35
                     + turbulence(5.7*p - t*3.) * .26 + turbulence(13.*p) * .16;
        float r = length(coord);
        float edge = r + .62 * detail;
        float density = (1. - smoothstep(.35,.8,edge)) * (1.-smoothstep(.76,1.,r));
        float heat = 1.33 - t * 3.42 - .66*r - detail * .92;
        vec3 smoke = mix(vec3(.021,.016,.026),vec3(.18,.16,.17),
                         clamp(.35 + .34*coord.y + detail,0.,1.));
        vec3 ember = mix(vec3(1.38,.062,.002),vec3(.39,.026,1.8),violet);
        vec3 flame = mix(vec3(3.2,1.05,.049),vec3(1.42,.39,3.8),violet);
        vec3 peak = mix(vec3(6.,4.7,2.4),vec3(3.4,4.7,6.),violet);
        vec3 rgb = mix(smoke,ember,smoothstep(.04,.31,heat));
        rgb = mix(rgb,flame,smoothstep(.3,.57,heat));
        rgb = mix(rgb,peak,smoothstep(.57,.84,heat));
        gl_FragColor = vec4(rgb,density * pulse.w);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.InstancedMesh(geometry, material, limit * lobes)
  mesh.count = 0
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  return { mesh, state, noise }
}

export class GrenadeBlast {
  private readonly plume = plume()
  private readonly pose = new T.Object3D()
  private readonly bursts = Array.from({ length: limit }, () => ({
    origin: new T.Vector3(),
    age: duration,
    seed: 0,
    violet: false,
    detailed: false,
  }))
  private next = 0
  readonly motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  constructor(scene: T.Scene) {
    scene.add(this.plume.mesh)
  }
  emit(origin: T.Vector3, violet: boolean, detailed: boolean) {
    const burst = this.bursts[this.next++ % limit]
    burst.origin.copy(origin)
    burst.age = 0
    burst.seed = Math.random() * 6.28
    burst.violet = violet
    burst.detailed = detailed
  }
  update(dt: number) {
    const { mesh, state } = this.plume
    mesh.count = 0
    for (const burst of this.bursts) {
      if (burst.age >= duration) continue
      const { origin, violet, seed, detailed } = burst
      const t = (burst.age += dt)
      const spread = 1 - Math.exp(-t * 15)
      const opacity = 1 - T.MathUtils.smoothstep(t, 0.14, detailed ? duration : 0.38)
      if (!opacity) continue
      for (let i = 0; i < (detailed ? lobes : 1); i++) {
        const angle = seed + i * 2.4
        const reach = i ? spread * (0.78 + 0.41 * Math.cos(i * 3.6)) : 0
        const rise = i ? 0.64 + 0.63 * Math.sin(i * 4.7) : 0.45
        const size = (i ? 2.35 : 4.45) * (0.28 + spread * 0.72 + t * 0.68)
        this.pose.position.set(
          origin.x + reach * Math.cos(angle),
          origin.y + rise * spread + t * 1.36,
          origin.z + reach * Math.sin(angle),
        )
        this.pose.scale.set(size, size * (i ? 1 + 0.26 * rise : 0.92), 1)
        this.pose.updateMatrix()
        state.setXYZW(
          mesh.count,
          t * (i ? 1.18 : 1),
          violet ? 1 : 0,
          angle * 8,
          opacity * (i ? 0.68 : 0.94),
        )
        mesh.setMatrixAt(mesh.count++, this.pose.matrix)
      }
    }
    if (mesh.count) mesh.instanceMatrix.needsUpdate = state.needsUpdate = true
  }
  dispose() {
    // The scene owns the batch, geometry and material.
    this.plume.noise.dispose()
  }
}
